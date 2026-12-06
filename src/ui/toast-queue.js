// The order messages are shown in. Pure, with the clock passed in, so it is unit-tested.

const SECONDS_PER_CHARACTER = 0.045;
const BASE_LIFE = 2.8;
const MIN_LIFE = 3.6;
const MAX_LIFE = 7.5;

/** How long a message stays up: long enough to read it, however long it is. */
export function toastLife(text) {
  return Math.max(MIN_LIFE, Math.min(MAX_LIFE, BASE_LIFE + text.length * SECONDS_PER_CHARACTER));
}

/**
 * A short queue of messages, a few on screen at once. A new message never wipes out one that
 * has only just appeared: it waits until the oldest has had `minShow` seconds, then takes its place.
 *
 * `push(text, now)` and `settle(now)` both return { show: [{ id, text }], hide: [id], wake } where
 * `wake` is the time `settle` next needs calling (null if nothing is pending or on screen).
 */
export function createToastQueue({ maxVisible = 2, maxPending = 4, minShow = 1.2 } = {}) {
  let limit = maxVisible;
  let nextId = 1;
  let visible = [];
  let pending = [];

  function settle(now) {
    const show = [];
    const hide = [];
    const retire = (entry) => {
      hide.push(entry.id);
      visible = visible.filter((other) => other !== entry);
    };
    for (const entry of visible) if (entry.until <= now) retire(entry);
    while (visible.length > limit) retire(visible[0]);
    while (pending.length > 0) {
      if (visible.length >= limit) {
        const [oldest] = visible;
        if (now - oldest.shownAt < minShow) break;
        retire(oldest);
      }
      const [text, ...rest] = pending;
      pending = rest;
      const entry = { id: nextId, text, shownAt: now, until: now + toastLife(text) };
      nextId += 1;
      visible = [...visible, entry];
      show.push({ id: entry.id, text });
    }
    const times = visible.map((entry) => entry.until);
    if (pending.length > 0 && visible.length > 0) times.push(visible[0].shownAt + minShow);
    return { show, hide, wake: times.length ? Math.min(...times) : null };
  }

  return {
    push(text, now) {
      // Saying the same thing twice at once helps nobody.
      const repeated = pending.includes(text) || visible.some((entry) => entry.text === text);
      if (!repeated) pending = [...pending, text].slice(-maxPending);
      return settle(now);
    },
    settle,
    /** Fewer at once on a small screen; anything over the new limit is retired at the next settle. */
    setLimit(count) {
      limit = Math.max(1, count);
    },
    /** A message was removed from the screen from outside (it would not fit). */
    drop(id) {
      visible = visible.filter((entry) => entry.id !== id);
    },
    clear() {
      visible = [];
      pending = [];
    },
    get visible() {
      return visible.map(({ id, text }) => ({ id, text }));
    },
    get pending() {
      return [...pending];
    },
  };
}
