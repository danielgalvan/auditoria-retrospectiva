import { useSyncExternalStore } from "react";

const values = new Map();
const listeners = new Set();

function notify() {
  listeners.forEach((listener) => listener());
}

export const applicationState = {
  get(key) {
    return values.has(key) ? values.get(key) : null;
  },
  set(key, value) {
    const nextValue = String(value);
    if (values.get(key) === nextValue) return;
    values.set(key, nextValue);
    notify();
  },
  setMany(entries) {
    let changed = false;
    Object.entries(entries).forEach(([key, value]) => {
      const nextValue = String(value);
      if (values.get(key) === nextValue) return;
      values.set(key, nextValue);
      changed = true;
    });
    if (changed) notify();
  },
  delete(key) {
    if (values.delete(key)) notify();
  },
  clear() {
    if (values.size === 0) return;
    values.clear();
    notify();
  },
};

export function subscribeApplicationState(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useApplicationStateValue(key, fallback = null) {
  const value = useSyncExternalStore(
    subscribeApplicationState,
    () => applicationState.get(key),
    () => null,
  );
  return value === null ? fallback : value;
}
