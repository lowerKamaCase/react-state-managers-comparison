import assert from 'node:assert/strict';
import test from 'node:test';

const api = 'http://127.0.0.1:3101/api';
const frontend = 'http://127.0.0.1:3100';
async function request(url, options = {}) {
  return fetch(url, { signal: AbortSignal.timeout(60000), ...options });
}
function body(method, value) {
  return {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(value),
  };
}

test(
  'local catalog API, proxy and server-rendered page',
  { timeout: 180000 },
  async (t) => {
    const marker = `Smoke-${Date.now()}`;
    let carId;
    try {
      await t.test(
        'proxy creates a car and supports filtered pagination',
        async () => {
          const response = await request(
            `${frontend}/api/backend/cars`,
            body('POST', {
              brand: marker,
              model: 'Temporary',
              year: 2024,
              price: 10000,
              mileage: 100,
              color: 'White',
              bodyType: 'SEDAN',
            }),
          );
          assert.equal(response.status, 201);
          const car = await response.json();
          carId = car.id;
          assert.equal(typeof carId, 'string');
          const listResponse = await request(
            `${api}/cars?search=${marker}&page=1&pageSize=20`,
          );
          assert.equal(listResponse.status, 200);
          const list = await listResponse.json();
          assert.equal(list.meta.total, 1);
          assert.equal(list.data[0].id, carId);
          assert.deepEqual(list.data[0].preparation, { done: 0, total: 0 });
        },
      );
      assert.ok(carId, 'Car creation must succeed before testing mutations');

      await t.test(
        'updates a car and preparation progress through the proxy',
        async () => {
          const update = await request(
            `${frontend}/api/backend/cars/${carId}`,
            body('PATCH', { price: 12000 }),
          );
          assert.equal(update.status, 200);
          assert.equal((await update.json()).price, 12000);
          const tasksUrl = `${frontend}/api/backend/cars/${carId}/preparation-tasks`;
          const created = await request(
            tasksUrl,
            body('POST', { title: 'Smoke check' }),
          );
          assert.equal(created.status, 201);
          const task = await created.json();
          assert.equal(task.carId, carId);
          assert.equal(task.status, 'OPEN');
          const changed = await request(
            `${tasksUrl}/${task.id}`,
            body('PATCH', { status: 'DONE' }),
          );
          assert.equal(changed.status, 200);
          const list = await (
            await request(`${api}/cars?search=${marker}`)
          ).json();
          assert.deepEqual(list.data[0].preparation, { done: 1, total: 1 });
          assert.equal(
            (await (await request(tasksUrl)).json())[0].status,
            'DONE',
          );
          assert.equal(
            (
              await request(
                `${tasksUrl}/${task.id}`,
                body('PATCH', { status: 'INVALID' }),
              )
            ).status,
            400,
          );
        },
      );

      await t.test(
        'SSR includes the initial car snapshot and proxy passes errors',
        async () => {
          const response = await request(`${frontend}/baseline`);
          assert.equal(response.status, 200);
          const html = await response.text();
          assert.match(html, /<!DOCTYPE html>/i);
          assert.ok(
            html.includes(marker),
            'Server response should carry the newest car in its initial snapshot',
          );
          assert.equal(
            (await request(`${frontend}/api/backend/cars`, body('POST', {})))
              .status,
            400,
          );
          assert.equal(
            (await request(`${frontend}/api/backend/not-an-api-resource`))
              .status,
            404,
          );
        },
      );
    } finally {
      if (carId) {
        const removed = await request(`${frontend}/api/backend/cars/${carId}`, {
          method: 'DELETE',
        });
        assert.equal(removed.status, 204);
        assert.equal((await request(`${api}/cars/${carId}`)).status, 404);
      }
    }
  },
);
