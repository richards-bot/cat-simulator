const PREFIX = 'whiskers-at-home.';

/**
 * localStorage wrapper. Storage can be unavailable (private browsing, blocked
 * cookies, file:// in some browsers); the game then just forgets between visits.
 */
export function createStorage() {
  const memory = new Map();
  let backing = null;
  try {
    window.localStorage.setItem(`${PREFIX}probe`, '1');
    window.localStorage.removeItem(`${PREFIX}probe`);
    backing = window.localStorage;
  } catch {
    backing = null;
  }
  return {
    get(key, fallback) {
      const raw = backing ? backing.getItem(PREFIX + key) : memory.get(key);
      if (raw === null || raw === undefined) return fallback;
      try {
        return JSON.parse(raw);
      } catch {
        return fallback;
      }
    },
    set(key, value) {
      const raw = JSON.stringify(value);
      if (backing) backing.setItem(PREFIX + key, raw);
      else memory.set(key, raw);
    },
  };
}
