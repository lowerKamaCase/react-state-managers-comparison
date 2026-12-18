const assert = require('node:assert/strict');
const { spawn } = require('node:child_process');
const { randomUUID } = require('node:crypto');
const { createServer } = require('node:net');
const path = require('node:path');
const test = require('node:test');
const { WebSocket } = require('ws');

const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
async function unusedPort() {
  const server = createServer();
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const port = server.address().port;
  await new Promise((resolve) => server.close(resolve));
  return port;
}

async function connect(url) {
  const socket = new WebSocket(url, { origin: 'http://localhost:3100' });
  const inbox = [];
  const waiters = new Set();
  socket.on('message', (raw) => {
    inbox.push(JSON.parse(raw.toString()));
    for (const check of [...waiters]) check();
  });
  socket.on('error', () => {});
  function take(predicate, timeout = 5000) {
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        waiters.delete(check);
        reject(new Error('WebSocket response timed out'));
      }, timeout);
      function check() {
        const index = inbox.findIndex(predicate);
        if (index < 0) return;
        clearTimeout(timer);
        waiters.delete(check);
        resolve(inbox.splice(index, 1)[0].data);
      }
      waiters.add(check);
      check();
    });
  }
  const ready = await take((message) => message.event === 'edit-locks.ready');
  return {
    socket,
    ready,
    take,
    clear: () => {
      inbox.length = 0;
    },
    command(action, consumerId, payload = {}) {
      const requestId = randomUUID();
      const result = take(
        (message) =>
          message.event === 'edit-locks.result' &&
          message.data.requestId === requestId,
      );
      socket.send(
        JSON.stringify({
          event: 'edit-locks.command',
          data: { requestId, action, consumerId, ...payload },
        }),
      );
      return result;
    },
  };
}

test(
  'real WebSocket edit leases across consumers and connections',
  { timeout: 45000 },
  async (t) => {
    const port = await unusedPort();
    const api = `http://127.0.0.1:${port}/api`;
    const url = `ws://127.0.0.1:${port}/api/edit-locks`;
    const child = spawn(process.execPath, ['dist/main.js'], {
      cwd: path.resolve(__dirname, '..'),
      env: {
        ...process.env,
        NODE_TEST_CONTEXT: undefined,
        PORT: String(port),
        EDIT_LOCK_TTL_MS: '1500',
      },
      stdio: ['ignore', 'pipe', 'pipe'],
      windowsHide: true,
    });
    let logs = '';
    child.stdout.on('data', (data) => {
      logs = (logs + data).slice(-6000);
    });
    child.stderr.on('data', (data) => {
      logs = (logs + data).slice(-6000);
    });
    const clients = [];
    const carIds = [];
    async function http(resource, method = 'GET', value, token) {
      return fetch(`${api}/${resource}`, {
        method,
        signal: AbortSignal.timeout(5000),
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { 'X-Edit-Lock-Token': token } : {}),
        },
        body: value === undefined ? undefined : JSON.stringify(value),
      });
    }
    try {
      let healthy = false;
      for (let attempt = 0; attempt < 60; attempt++) {
        if (child.exitCode !== null)
          throw new Error(`Test API exited: ${logs}`);
        try {
          healthy = (await http('cars?pageSize=1')).ok;
        } catch {}
        if (healthy) break;
        await delay(100);
      }
      assert.ok(
        healthy,
        `API/DB not ready. Start the local database first. ${logs}`,
      );
      for (let index = 0; index < 2; index++) {
        const response = await http('cars', 'POST', {
          brand: 'Lease integration',
          model: randomUUID(),
          year: 2024,
          price: 10000,
          mileage: 1,
          color: 'White',
          bodyType: 'SEDAN',
        });
        assert.equal(response.status, 201);
        carIds.push((await response.json()).id);
      }
      const [carId, secondCar] = carIds;
      const a = await connect(url);
      clients.push(a);
      const b = await connect(url);
      clients.push(b);
      const first = randomUUID(),
        second = randomUUID(),
        external = randomUUID();
      for (const [client, consumerId] of [
        [a, first],
        [a, second],
        [b, external],
      ]) {
        assert.equal(
          (await client.command('subscribe', consumerId, { carIds })).ok,
          true,
        );
      }
      let lease;
      await t.test(
        'same socket has distinct consumers; broadcasts include sender and never expose token',
        async () => {
          lease = await a.command('acquire', first, { carId });
          assert.equal(lease.ok, true);
          const local = await a.take(
            (message) =>
              message.event === 'edit-locks.changed' &&
              message.data.carId === carId,
          );
          const remote = await b.take(
            (message) =>
              message.event === 'edit-locks.changed' &&
              message.data.carId === carId,
          );
          assert.equal(local.lock.owner.consumerId, first);
          assert.equal(local.lock.owner.connectionId, a.ready.connectionId);
          assert.deepEqual(local, remote);
          assert.ok(!JSON.stringify(local).includes(lease.leaseToken));
          const duplicate = await a.command('acquire', first, { carId });
          assert.equal(duplicate.leaseToken, lease.leaseToken);
          assert.equal(
            (await a.command('acquire', second, { carId })).error.status,
            423,
          );
          assert.equal(
            (await b.command('acquire', external, { carId })).error.status,
            423,
          );
          const snapshot = await b.command('subscribe', external, { carIds });
          assert.equal(snapshot.locks.length, 1);
          assert.ok(!JSON.stringify(snapshot).includes(lease.leaseToken));
        },
      );
      await t.test(
        'HTTP update/delete enforce lease; only the private token authorizes writes',
        async () => {
          assert.equal(
            (await http(`cars/${carId}`, 'PATCH', { price: 20000 })).status,
            423,
          );
          assert.equal((await http(`cars/${carId}`, 'DELETE')).status, 423);
          assert.equal(
            (
              await http(
                `cars/${carId}`,
                'PATCH',
                { price: 20000 },
                randomUUID(),
              )
            ).status,
            423,
          );
          assert.equal(
            (
              await http(
                `cars/${carId}`,
                'PATCH',
                { price: 20000 },
                lease.leaseToken,
              )
            ).status,
            200,
          );
          assert.equal(
            (await (await http(`cars/${carId}`)).json()).price,
            20000,
          );
          assert.equal(
            (
              await a.command('release', second, {
                carId,
                leaseToken: lease.leaseToken,
              })
            ).ok,
            false,
          );
          assert.equal(
            (await b.command('subscribe', first, { carIds })).ok,
            true,
          );
          assert.equal(
            (
              await b.command('release', first, {
                carId,
                leaseToken: lease.leaseToken,
              })
            ).ok,
            false,
          );
          assert.equal(
            (
              await a.command('release', first, {
                carId,
                leaseToken: lease.leaseToken,
              })
            ).ok,
            true,
          );
          assert.equal(
            (
              await http(
                `cars/${carId}`,
                'PATCH',
                { price: 30000 },
                lease.leaseToken,
              )
            ).status,
            409,
          );
          assert.equal(
            (await http(`cars/${carId}`, 'PATCH', { price: 30000 })).status,
            200,
          );
        },
      );
      await t.test(
        'consumer unsubscribe frees only its own leases on a shared connection',
        async () => {
          const own = await a.command('acquire', first, { carId });
          const sibling = await a.command('acquire', second, {
            carId: secondCar,
          });
          assert.equal(own.ok, true);
          assert.equal(sibling.ok, true);
          assert.equal((await a.command('unsubscribe', first)).ok, true);
          const transferred = await b.command('acquire', external, { carId });
          assert.equal(transferred.ok, true);
          assert.equal(
            (await b.command('acquire', external, { carId: secondCar })).error
              .status,
            423,
          );
          await b.command('release', external, {
            carId,
            leaseToken: transferred.leaseToken,
          });
          b.clear();
          a.socket.terminate();
          await b.take(
            (message) =>
              message.event === 'edit-locks.changed' &&
              message.data.carId === secondCar &&
              message.data.lock === null,
          );
          const freed = await b.command('acquire', external, {
            carId: secondCar,
          });
          assert.equal(freed.ok, true);
          await b.command('release', external, {
            carId: secondCar,
            leaseToken: freed.leaseToken,
          });
        },
      );
      const c = await connect(url);
      clients.push(c);
      const newcomer = randomUUID();
      await c.command('subscribe', newcomer, { carIds });
      await t.test(
        'simultaneous acquisition has exactly one winner',
        async () => {
          const results = await Promise.all([
            b.command('acquire', external, { carId }),
            c.command('acquire', newcomer, { carId }),
          ]);
          assert.equal(results.filter((result) => result.ok).length, 1);
          const index = results.findIndex((result) => result.ok);
          const [winner, consumer] =
            index === 0 ? [b, external] : [c, newcomer];
          await winner.command('release', consumer, {
            carId,
            leaseToken: results[index].leaseToken,
          });
        },
      );
      await t.test(
        'renewal extends the lease; expired tokens cannot release a replacement',
        async () => {
          const original = await b.command('acquire', external, { carId });
          await delay(900);
          const renewed = await b.command('renew', external, {
            carId,
            leaseToken: original.leaseToken,
          });
          assert.equal(renewed.ok, true);
          assert.ok(
            Date.parse(renewed.lock.expiresAt) >
              Date.parse(original.lock.expiresAt),
          );
          await delay(850);
          assert.equal(
            (await c.command('acquire', newcomer, { carId })).error.status,
            423,
          );
          c.clear();
          await c.take(
            (message) =>
              message.event === 'edit-locks.changed' &&
              message.data.carId === carId &&
              message.data.reason === 'expired',
          );
          const replacement = await c.command('acquire', newcomer, { carId });
          assert.equal(replacement.ok, true);
          assert.notEqual(replacement.leaseToken, original.leaseToken);
          assert.equal(
            (
              await b.command('release', external, {
                carId,
                leaseToken: original.leaseToken,
              })
            ).ok,
            false,
          );
          assert.equal(
            (
              await http(
                `cars/${carId}`,
                'PATCH',
                { price: 40000 },
                original.leaseToken,
              )
            ).status,
            423,
          );
          assert.equal(
            (
              await http(
                `cars/${carId}`,
                'DELETE',
                undefined,
                replacement.leaseToken,
              )
            ).status,
            204,
          );
          const snapshot = await c.command('subscribe', newcomer, { carIds });
          assert.equal(snapshot.locks.length, 0);
        },
      );
      await t.test(
        'invalid commands and nonexistent cars do not produce locks',
        async () => {
          assert.equal(
            (await c.command('acquire', newcomer, { carId: randomUUID() }))
              .error.status,
            404,
          );
          assert.equal(
            (await c.command('acquire', 'not-a-uuid', { carId: secondCar }))
              .error.status,
            400,
          );
          assert.equal(
            (await c.command('subscribe', newcomer, { carIds, extra: true }))
              .error.status,
            400,
          );
        },
      );
    } finally {
      for (const client of clients) client.socket.terminate();
      // Disconnect release is asynchronous; retry only our test fixtures.
      for (const carId of carIds) {
        for (let attempt = 0; attempt < 20; attempt++) {
          try {
            const response = await http(`cars/${carId}`, 'DELETE');
            if (response.status === 204 || response.status === 404) break;
          } catch {
            break;
          }
          await delay(50);
        }
      }
      if (child.exitCode === null) {
        const exited = new Promise((resolve) => child.once('exit', resolve));
        child.kill();
        await exited;
      }
    }
  },
);
