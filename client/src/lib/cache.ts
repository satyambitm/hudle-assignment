import { read, write } from './storage';

/**
 * Remembers API answers in localStorage so pages can show something straight away while the
 * latest version loads. Only for public venue data: slots must always be fresh, and bookings
 * contain personal details that shouldn't be left in the browser.
 */
const STORAGE_KEY = 'cache-v1'; // change the number if the shape of the cached data changes
const MAX_AGE_MS = 10 * 60 * 1000;
const MAX_ENTRIES = 30;

type Entries = Record<string, { savedAt: number; data: unknown }>;

/** Everything saved that hasn't expired. */
function load(): Entries {
  try {
    const entries = JSON.parse(read(STORAGE_KEY) ?? '{}') as Entries;
    return Object.fromEntries(
      Object.entries(entries).filter(([, { savedAt }]) => Date.now() - savedAt < MAX_AGE_MS),
    );
  } catch {
    return {}; // damaged data counts as an empty cache
  }
}

const save = (entries: Entries) => write(STORAGE_KEY, JSON.stringify(entries));

export const cache = {
  get: <T>(key: string) => load()[key]?.data as T | undefined,

  set(key: string, data: unknown) {
    const { [key]: _replaced, ...others } = load();
    const newestFirst = Object.entries(others).sort(([, a], [, b]) => b.savedAt - a.savedAt);
    save({ ...Object.fromEntries(newestFirst.slice(0, MAX_ENTRIES - 1)), [key]: { savedAt: Date.now(), data } });
  },

  remove(key: string) {
    const { [key]: _removed, ...others } = load();
    save(others);
  },

  clear: () => write(STORAGE_KEY, null),
};

/** The same filters always give the same key, so pages share cached lists. */
export const venuesKey = ({ sport = '', city = '', sort = '' } = {}) => `venues:${sport}:${city}:${sort}`;
