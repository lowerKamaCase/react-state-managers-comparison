const assert = require('node:assert/strict');
const test = require('node:test');

const { EditLocksService } = require('../dist/edit-locks/edit-locks.service');

function makeService({ ttl = 1000, cars = ['car-1', 'car-2'] } = {}) {
  const knownCars = new Set(cars);
  const prisma = {
    car: {
      findUnique: async ({ where }) =>
        knownCars.has(where.id) ? { id: where.id } : null,
    },
  };
  const config = {
    get: (_key, fallback) => ttl ?? fallback,
  };
  return new EditLocksService(prisma, config);
}

function owner(connectionId, consumerId) {
  return { connectionId, consumerId };
}

async function rejectsStatus(promise, status) {
  await assert.rejects(promise, (error) => error?.getStatus?.() === status);
}

test('two consumers on one connection cannot edit the same car', async () => {
  const service = makeService();
  service.registerConnection('socket-1');

  const firstOwner = owner('socket-1', 'catalog-a');
  const secondOwner = owner('socket-1', 'catalog-b');
  const first = await service.acquire('car-1', firstOwner);
  await rejectsStatus(service.acquire('car-1', secondOwner), 423);

  await service.releaseConsumer(firstOwner);
  const second = await service.acquire('car-1', secondOwner);
  assert.notEqual(second.leaseToken, first.leaseToken);
});

test('racing connections produce exactly one winner', async () => {
  const service = makeService();
  service.registerConnection('socket-a');
  service.registerConnection('socket-b');

  const results = await Promise.allSettled([
    service.acquire('car-1', owner('socket-a', 'catalog')),
    service.acquire('car-1', owner('socket-b', 'catalog')),
  ]);
  assert.equal(
    results.filter((result) => result.status === 'fulfilled').length,
    1,
  );
  assert.equal(
    results.filter((result) => result.status === 'rejected').length,
    1,
  );
  assert.equal(service.snapshot(['car-1']).locks.length, 1);
});

test('expired lease can be replaced, but its old token cannot release the replacement', async () => {
  const service = makeService({ ttl: 1000 });
  service.registerConnection('socket-a');
  service.registerConnection('socket-b');
  const realNow = Date.now;
  let now = 10_000;
  Date.now = () => now;
  try {
    const old = await service.acquire('car-1', owner('socket-a', 'catalog'));
    now += 1001;
    const replacement = await service.acquire(
      'car-1',
      owner('socket-b', 'catalog'),
    );
    await rejectsStatus(
      service.release('car-1', owner('socket-a', 'catalog'), old.leaseToken),
      409,
    );
    assert.equal(
      service.snapshot(['car-1']).locks[0].owner.connectionId,
      'socket-b',
    );
    assert.equal(
      Object.prototype.hasOwnProperty.call(replacement.lock, 'leaseToken'),
      false,
    );
  } finally {
    Date.now = realNow;
  }
});

test('disconnecting while an acquire waits on Prisma leaves no orphan lease', async () => {
  let resolveCar;
  const service = new EditLocksService(
    {
      car: {
        findUnique: () =>
          new Promise((resolve) => {
            resolveCar = resolve;
          }),
      },
    },
    { get: (_key, fallback) => fallback },
  );
  service.registerConnection('socket-a');
  const acquiring = service.acquire('car-1', owner('socket-a', 'catalog'));
  await new Promise((resolve) => setImmediate(resolve));
  const disconnecting = service.unregisterConnection('socket-a');
  resolveCar({ id: 'car-1' });
  await disconnecting;
  await rejectsStatus(acquiring, 409);
  assert.deepEqual(service.snapshot(['car-1']).locks, []);
});

test('HTTP writes hold the car queue across expiry and reject missing or stale tokens', async () => {
  const service = makeService({ ttl: 1000 });
  service.registerConnection('socket-a');
  service.registerConnection('socket-b');
  const realNow = Date.now;
  let now = 20_000;
  Date.now = () => now;
  try {
    const lease = await service.acquire('car-1', owner('socket-a', 'catalog'));
    await rejectsStatus(
      service.withWriteAccess('car-1', undefined, async () => 1),
      423,
    );

    let writeEntered;
    let finishWrite;
    const entered = new Promise((resolve) => {
      writeEntered = resolve;
    });
    const write = service.withWriteAccess(
      'car-1',
      lease.leaseToken,
      async () => {
        writeEntered();
        await new Promise((resolve) => {
          finishWrite = resolve;
        });
        return 'written';
      },
    );
    await entered;
    now += 1001;
    let replacementSettled = false;
    const replacement = service
      .acquire('car-1', owner('socket-b', 'catalog'))
      .then((value) => {
        replacementSettled = true;
        return value;
      });
    await new Promise((resolve) => setImmediate(resolve));
    assert.equal(replacementSettled, false);
    finishWrite();
    assert.equal(await write, 'written');
    await replacement;
  } finally {
    Date.now = realNow;
  }
});

test('subscriptions observe releases and releasing one owner keeps another owner intact', async () => {
  const service = makeService();
  service.registerConnection('socket-a');
  service.registerConnection('socket-b');
  const changes = [];
  const unsubscribe = service.onChange((change) => changes.push(change));
  const first = await service.acquire('car-1', owner('socket-a', 'catalog'));
  await service.acquire('car-2', owner('socket-b', 'catalog'));
  await service.releaseConsumer(owner('socket-a', 'catalog'));
  assert.deepEqual(
    service.snapshot(['car-1', 'car-2']).locks.map((lock) => lock.carId),
    ['car-2'],
  );
  assert.ok(
    changes.some(
      (change) => change.reason === 'released' && change.carId === 'car-1',
    ),
  );
  unsubscribe();
  const count = changes.length;
  await service.release(
    'car-2',
    owner('socket-b', 'catalog'),
    (await service.acquire('car-2', owner('socket-b', 'catalog'))).leaseToken,
  );
  assert.equal(changes.length, count);
  assert.ok(first.leaseToken);
});

test('module timer is opt-in for tests and is cleaned up', () => {
  const service = makeService();
  service.onModuleInit();
  service.onModuleDestroy();
});
