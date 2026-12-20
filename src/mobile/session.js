import { useSyncExternalStore } from 'react';

// Who is signed in to the phone apps. Kept in memory only, so every visit starts at the sign-in screen
// and nobody lands on an app's home page straight from a link (product owner, 2026-12-17).
let current = null;
const listeners = new Set();

export function setMobileSession(session) {
  current = session;
  listeners.forEach((f) => f());
}

export function useMobileSession() {
  return useSyncExternalStore((f) => { listeners.add(f); return () => listeners.delete(f); }, () => current);
}
