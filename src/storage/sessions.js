import * as SQLite from 'expo-sqlite';
import { sessionEditError } from '../domain/sessionEdit.js';
import { isTimestamp, timerState } from '../domain/sleep.js';

let opening;
async function db() {
  if (!opening) opening = (async () => {
    const conn = await SQLite.openDatabaseAsync('nightjar.db');
    await conn.execAsync(
      'PRAGMA journal_mode = WAL; CREATE TABLE IF NOT EXISTS sessions (id INTEGER PRIMARY KEY, start INTEGER NOT NULL, end INTEGER CHECK(end >= start)); CREATE UNIQUE INDEX IF NOT EXISTS one_active ON sessions((1)) WHERE end IS NULL;'
    );
    return conn;
  })().catch(e => {
    opening = undefined;
    throw e;
  });
  return opening;
}

export async function list() {
  return (await db()).getAllAsync('SELECT * FROM sessions ORDER BY start DESC');
}

async function withSessions(write) {
  await (await db()).withExclusiveTransactionAsync(async tx => {
    const sessions = await tx.getAllAsync('SELECT id, start, end FROM sessions');
    await write(tx, sessions);
  });
}

export async function start(at) {
  await withSessions(async (tx, sessions) => {
    if (!isTimestamp(at) || at > Date.now() || timerState(sessions, at).action !== 'start') {
      throw new Error('Check your session dates and device time before starting.');
    }
    await tx.runAsync('INSERT INTO sessions(start) VALUES (?)', at);
  });
}

export async function stop(id, at) {
  await withSessions(async (tx, sessions) => {
    const { active, action } = timerState(sessions, at);
    if (!isTimestamp(at) || at > Date.now() || action !== 'stop' || active.id !== id) {
      throw new Error('Unable to finish session. Check your session dates and device time.');
    }
    const result = await tx.runAsync(
      'UPDATE sessions SET end=? WHERE id=? AND end IS NULL AND start<?',
      at, id, at
    );
    if (result.changes !== 1) throw new Error('This session is no longer active.');
  });
}

export async function remove(id) {
  await (await db()).runAsync(
    'DELETE FROM sessions WHERE id=? AND end IS NOT NULL',
    id
  );
}

export async function edit(id, start, end) {
  await withSessions(async (tx, sessions) => {
    const error = sessionEditError(start, end, sessions, id);
    if (error) throw new Error(error);

    const result = await tx.runAsync(
      'UPDATE sessions SET start=?,end=? WHERE id=? AND end IS NOT NULL',
      start, end, id
    );
    if (result.changes !== 1) throw new Error('This session is no longer available to edit.');
  });
}
