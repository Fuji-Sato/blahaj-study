import { useSyncExternalStore } from 'react';

// Tiny store for the "Saving… / Saved ♡ / Offline" indicator.
//   mode: 'local' | 'cloud'   pending: queued writes   offline: last attempt failed on network
//   error: friendly message for a rejected write     lastSaved: timestamp of the last successful flush
let state = { mode: 'local', pending: 0, offline: false, error: null, lastSaved: 0 };
const subs = new Set();

export const syncStatus = {
  get: () => state,
  set(patch) {
    state = { ...state, ...patch };
    subs.forEach((fn) => fn());
  },
  subscribe(fn) {
    subs.add(fn);
    return () => subs.delete(fn);
  },
};

export const useSyncStatus = () => useSyncExternalStore(syncStatus.subscribe, syncStatus.get);
