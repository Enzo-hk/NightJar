const { sessionEditError } = require('../domain/sessionEdit');
const { isTimestamp, timerState } = require('../domain/sleep');

async function initialize(open) {
  const db = await open('nightjar.db');
  await db.execAsync(`
    PRAGMA journal_mode = WAL;
    CREATE TABLE IF NOT EXISTS sessions (
      id INTEGER PRIMARY KEY, start INTEGER NOT NULL, end INTEGER CHECK(end >= start)
    );
    CREATE UNIQUE INDEX IF NOT EXISTS one_active ON sessions((1)) WHERE end IS NULL;
    CREATE INDEX IF NOT EXISTS sessions_by_end ON sessions(end, start);
    CREATE INDEX IF NOT EXISTS sessions_by_start ON sessions(start DESC);
  `);
  return db;
}

function createSessionStore(open = require('expo-sqlite').openDatabaseAsync) {
  let opening;
  function db() {
    return opening ??= initialize(open).catch(error => {
      opening = undefined;
      throw error;
    });
  }

  async function list() {
    return (await db()).getAllAsync('SELECT * FROM sessions ORDER BY start DESC');
  }

  async function withCandidates(start, end, write) {
    return (await db()).withExclusiveTransactionAsync(async tx => {
      // Always include the active row. For stop, read its start in this transaction.
      const rows = await tx.getAllAsync(`
        SELECT id, start, end FROM sessions
        WHERE end IS NULL OR (
          end > COALESCE(?, (SELECT start FROM sessions WHERE end IS NULL)) AND start < ?
        )
      `, start, end);
      await write(tx, rows);
    });
  }

  function start(at) {
    return withCandidates(at, Number.MAX_SAFE_INTEGER, async (tx, rows) => {
      if (!isTimestamp(at) || at > Date.now() || timerState(rows, at).action !== 'start') {
        throw new Error('Check your session dates and device time before starting.');
      }
      await tx.runAsync('INSERT INTO sessions(start) VALUES (?)', at);
    });
  }

  function stop(id, at) {
    return withCandidates(null, at, async (tx, rows) => {
      const { active, action } = timerState(rows, at);
      if (!isTimestamp(at) || at > Date.now() || action !== 'stop' || active.id !== id) {
        throw new Error('Unable to finish session. Check your session dates and device time.');
      }
      const result = await tx.runAsync(
        'UPDATE sessions SET end=? WHERE id=? AND end IS NULL AND start<?', at, id, at
      );
      if (result.changes !== 1) throw new Error('This session is no longer active.');
    });
  }

  function edit(id, start, end) {
    return withCandidates(start, end, async (tx, rows) => {
      const error = sessionEditError(start, end, rows, id);
      if (error) throw new Error(error);
      const result = await tx.runAsync(
        'UPDATE sessions SET start=?,end=? WHERE id=? AND end IS NOT NULL', start, end, id
      );
      if (result.changes !== 1) throw new Error('This session is no longer available to edit.');
    });
  }

  async function remove(id) {
    await (await db()).runAsync('DELETE FROM sessions WHERE id=? AND end IS NOT NULL', id);
  }

  return { list, start, stop, edit, remove };
}

module.exports = { createSessionStore };
