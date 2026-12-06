// Deferred feedback is only useful close to the action that produced it. Keep a small
// recent backlog, preferring point changes and setbacks to ephemeral progress.
const MAX_PENDING = 4;
const isImportant = (entry) => entry.tone === 'bad' || /^[+−-]\d/.test(entry.text);
// Outcomes may need to wait for a long message card; ordinary progress may not.
const expired = (entry, now) => now - entry.created >= (isImportant(entry) ? 12 : 2.5);

export function createPopupQueue() {
  const entries = [];
  function prune(now) {
    for (let i = entries.length - 1; i >= 0; i--) {
      if (expired(entries[i], now)) entries.splice(i, 1);
    }
  }
  function add(entry, now, front = false) {
    prune(now);
    if (expired(entry, now)) return;
    if (front) entries.unshift(entry);
    else entries.push(entry);
    if (entries.length > MAX_PENDING) {
      const expendable = entries.findIndex((item) => !isImportant(item));
      entries.splice(expendable < 0 ? 0 : expendable, 1);
    }
  }
  return {
    get size() { return entries.length; },
    push(text, tone, now) { add({ text, tone, created: now }, now); },
    restore(entry, now) { add(entry, now, true); },
    shift(now) { prune(now); return entries.shift(); },
    clear() { entries.length = 0; },
  };
}
