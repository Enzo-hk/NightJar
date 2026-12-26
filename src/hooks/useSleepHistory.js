import { useState, useEffect, useRef, useMemo } from 'react';
import { AppState, Alert } from 'react-native';
const { nextHistoryChange } = require('../domain/sleep');
const { timerState } = require('../domain/sessionRules');
const { createSessionStore } = require('../storage/sessions');

const store = createSessionStore();

// Owns the loaded history snapshot, its wall-clock invalidation, and mutation
// serialization. Navigation and screens consume this state without accessing SQL.
export default function useSleepHistory() {
  const [rows, setRows] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  const [now, setNow] = useState(Date.now);
  const lock = useRef(false);

  const { active, action } = useMemo(() => timerState(rows ?? [], now), [rows, now]);

  useEffect(() => {
    if (!rows) return;
    const next = nextHistoryChange(rows, now);
    const timer = setTimeout(() => setNow(Date.now()), Math.max(1, next - Date.now()));
    return () => clearTimeout(timer);
  }, [rows, now]);

  async function refresh() {
    setRows(await store.list());
    setNow(Date.now());
    setError(false);
  }

  function load() {
    return refresh().catch(() => setError(true));
  }

  useEffect(() => {
    load();
    const sub = AppState.addEventListener('change', state => {
      if (state === 'active' && !lock.current) load();
    });
    return () => sub.remove();
  }, []);

  async function mutate(fn) {
    if (lock.current) return false;
    lock.current = true;
    setBusy(true);
    try {
      await fn();
      await refresh();
      return true;
    } catch (e) {
      Alert.alert('Unable to save', String(e.message));
      await load();
      return false;
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }

  return {
    rows, busy, error, now, active, action, load,
    toggle: () => mutate(() => active ? store.stop(active.id, Date.now()) : store.start(Date.now())),
    remove: id => mutate(() => store.remove(id)),
    edit: (...args) => mutate(() => store.edit(...args))
  };
}
