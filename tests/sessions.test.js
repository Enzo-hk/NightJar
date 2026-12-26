const { test } = require('node:test');
const assert = require('node:assert/strict');
const { DatabaseSync } = require('node:sqlite');
const { createSessionStore } = require('../src/storage/sessions');

// Run the production SQL against SQLite without loading the Expo native bridge.
function fixture(t) {
  const db = new DatabaseSync(':memory:');
  t.after(() => db.close());
  const reads = [];
  const connection = {
    execAsync: sql => db.exec(sql),
    runAsync: (sql, ...args) => db.prepare(sql).run(...args),
    getAllAsync(sql, ...args) {
      const rows = db.prepare(sql).all(...args);
      reads.push(rows.length);
      return rows;
    },
    async withExclusiveTransactionAsync(write) {
      db.exec('BEGIN');
      try {
        await write(connection);
        db.exec('COMMIT');
      } catch (error) {
        db.exec('ROLLBACK');
        throw error;
      }
    }
  };
  return { db, reads, store: createSessionStore(() => connection) };
}

test('existing history survives initialization and start/stop skip unrelated rows', async t => {
  const { db, reads, store } = fixture(t);
  db.exec('CREATE TABLE sessions (id INTEGER PRIMARY KEY, start INTEGER NOT NULL, end INTEGER CHECK(end >= start))');
  db.exec('INSERT INTO sessions VALUES (1, 10, 20), (2, 20, 30)');
  await store.start(30);
  await store.stop(3, 40);
  assert.deepEqual(reads, [0, 1]);
  assert.deepEqual((await store.list()).map(r => r.end), [40, 30, 20]);
});

test('failed writes leave the active row intact and only completed rows can be removed', async t => {
  const { store } = fixture(t);
  await store.start(10);
  await assert.rejects(store.start(20), /before starting/);
  await assert.rejects(store.stop(1, 10), /finish/);
  await assert.rejects(store.stop(2, 20), /finish/);
  await assert.rejects(store.edit(1, 1, 5), /no longer/);
  await store.remove(1);
  assert.equal((await store.list())[0].end, null);
  await store.stop(1, 20);
  await store.remove(1);
  assert.deepEqual(await store.list(), []);
});

test('start, stop and edit enforce overlaps inside the transaction, including clock rollback', async t => {
  const { db, store } = fixture(t);
  await store.start(10);
  await store.stop(1, 20);
  await assert.rejects(store.start(19), /before starting/);
  await store.start(30);
  db.exec('INSERT INTO sessions(start, end) VALUES (40, 50)');
  await assert.rejects(store.stop(2, 41), /finish/);
  await assert.rejects(store.edit(1, 20, 31), /active/);
  await store.edit(1, 20, 30);
  await store.stop(2, 40);
  await assert.rejects(store.edit(1, 39, 45), /another/);
  assert.deepEqual((await store.list()).map(r => [r.start, r.end]), [[40, 50], [30, 40], [20, 30]]);
});
