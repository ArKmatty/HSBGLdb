const KEY = 'recentSearches';
const MAX = 5;
const EVENT = 'recent-searches';
const NONE: string[] = [];

let cache = { raw: '', names: NONE };

/** Stable reference while the stored value is unchanged, as useSyncExternalStore requires. */
export function readRecent(): string[] {
  try {
    const raw = localStorage.getItem(KEY) ?? '';
    if (raw !== cache.raw) {
      const parsed: unknown = raw ? JSON.parse(raw) : [];
      cache = { raw, names: Array.isArray(parsed) ? parsed.filter((n): n is string => typeof n === 'string').slice(0, MAX) : NONE };
    }
    return cache.names;
  } catch {
    return NONE;
  }
}

function write(names: string[]) {
  try {
    localStorage.setItem(KEY, JSON.stringify(names));
    window.dispatchEvent(new Event(EVENT));
  } catch (error) {
    console.error('[RecentSearches] Failed to save:', error);
  }
}

export const addRecent = (name: string) =>
  write([name, ...readRecent().filter(n => n.toLowerCase() !== name.toLowerCase())].slice(0, MAX));

export const removeRecent = (name: string) => write(readRecent().filter(n => n !== name));

export function subscribeRecent(onChange: () => void) {
  window.addEventListener(EVENT, onChange);
  window.addEventListener('storage', onChange);
  return () => {
    window.removeEventListener(EVENT, onChange);
    window.removeEventListener('storage', onChange);
  };
}

export const noRecent = () => NONE;
