import { useMemo, useSyncExternalStore } from 'react';
import type { Customer } from '../types';
import { read, write } from './storage';

/** The signed-in customer, saved in this browser so they stay signed in. */
interface Session {
  token: string;
  customer: Customer;
}

const KEY = 'account';
const CHANGED = 'account-changed';

function parse(saved: string | null): Session | null {
  try {
    return saved ? JSON.parse(saved) : null;
  } catch {
    return null;
  }
}

export const accountToken = () => parse(read(KEY))?.token;

export function saveSession(session: Session | null) {
  write(KEY, session && JSON.stringify(session));
  window.dispatchEvent(new Event(CHANGED));
}

export const signOut = () => saveSession(null);

function subscribe(onChange: () => void) {
  window.addEventListener(CHANGED, onChange);
  window.addEventListener('storage', onChange); // signed in or out in another tab
  return () => {
    window.removeEventListener(CHANGED, onChange);
    window.removeEventListener('storage', onChange);
  };
}

/** The signed-in customer, or undefined. Updates everywhere when they sign in or out. */
export function useCustomer(): Customer | undefined {
  const saved = useSyncExternalStore(subscribe, () => read(KEY));
  return useMemo(() => parse(saved)?.customer, [saved]);
}
