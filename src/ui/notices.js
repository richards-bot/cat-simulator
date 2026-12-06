import { placeRail, reticleZone } from './notice-layout.js';
import { createToastQueue } from './toast-queue.js';
import { createPopupQueue } from './popup-queue.js';

// Everything the rail has to keep clear of: the HUD above, the prompt, and the thumbs' controls below.
const OBSTACLES = ['.score-panel', '.hud-chips', '#timer-panel', '.hud-buttons', '#scent', '#quest', '#rival-tracker', '#coach', '#fight-hud', '#prompt', '#joystick-base', '#btn-action', '#btn-jump', '#btn-nap'];
// Their sizes change as chips and trackers come and go; the rail is re-placed whenever they do.
const WATCHED = ['.score-panel', '.hud-chips', '.hud-stack'];
const COMPACT_QUERY = '(max-height: 460px)';
const LIMITS = { roomy: { toasts: 2, popups: 3 }, compact: { toasts: 1, popups: 2 } };
// A rail shorter than this holds one message card at a time, plus the score lines.
const ROOMY_HEIGHT = 220;

const byId = (id) => document.getElementById(id);
const seconds = () => performance.now() / 1000;
const rectOf = (node) => {
  const { left, top, right, bottom } = node.getBoundingClientRect();
  return { left, top, right, bottom };
};

/**
 * The notification rail: warnings, messages and score pop-ups stacked down the left edge, in
 * whatever room the HUD and the touch controls leave. Messages queue rather than pile up.
 */
export function createNotices() {
  const rail = byId('notice-rail');
  const scorePanel = document.querySelector('.score-panel');
  const obstacles = OBSTACLES.map((selector) => document.querySelector(selector));
  const compact = window.matchMedia(COMPACT_QUERY);
  const popups = byId('popups');
  const lanes = {
    alert: { host: byId('alerts'), queue: createToastQueue({ maxVisible: 1, maxPending: 1, minShow: 0 }), nodes: new Map(), timer: 0, className: 'toast toast-urgent' },
    toast: { host: byId('toasts'), queue: createToastQueue(), nodes: new Map(), timer: 0, className: 'toast' },
  };
  let placing = false;
  let railHeight = 0;
  // A score line that cannot fit alongside a message waits for space instead of disappearing
  // in the same frame it was created. Its animation starts afresh when it gets its turn.
  const pendingPopups = createPopupQueue();
  const popupEntries = new WeakMap();
  let draining = false;

  const limits = () => (compact.matches || railHeight < ROOMY_HEIGHT ? LIMITS.compact : LIMITS.roomy);

  // Gone at once, with no fade: a card on its way out would still be taking up room in the rail.
  function retire(lane, id) {
    lane.nodes.get(id)?.remove();
    lane.nodes.delete(id);
  }

  /** The rail never scrolls: excess messages make way, then score lines wait for room. */
  function fit() {
    // A placement still waiting for its frame is done now: fitting to a stale slot would throw
    // away messages there is room for (or keep ones there is not).
    if (placing) place();
    const { nodes, queue } = lanes.toast;
    while (rail.scrollHeight > rail.clientHeight + 1) {
      if (nodes.size > 1) {
        const [oldest] = nodes.keys();
        queue.drop(oldest);
        retire(lanes.toast, oldest);
      } else if (popups.childElementCount > 0) {
        const node = popups.lastElementChild;
        pendingPopups.restore(popupEntries.get(node), seconds());
        node.remove();
      } else break;
    }
  }

  function apply(lane, { show, hide, wake }) {
    for (const id of hide) retire(lane, id);
    for (const { id, text } of show) {
      const node = document.createElement('div');
      node.className = lane.className;
      node.textContent = text;
      lane.nodes.set(id, node);
      lane.host.append(node);
    }
    window.clearTimeout(lane.timer);
    if (wake !== null) lane.timer = window.setTimeout(() => apply(lane, lane.queue.settle(seconds())), Math.max(0, wake - seconds()) * 1000 + 10);
    if (show.length) fit();
    if (hide.length) drainPopups();
  }

  function drainPopups() {
    if (draining || placing) return;
    draining = true;
    while (pendingPopups.size && popups.childElementCount < limits().popups) {
      const entry = pendingPopups.shift(seconds());
      if (!entry) break;
      const { text, tone } = entry;
      const popup = document.createElement('div');
      popupEntries.set(popup, entry);
      popup.className = `popup popup-${tone}`;
      popup.dataset.tone = tone;
      popup.textContent = text;
      popup.addEventListener('animationend', () => {
        popup.remove();
        drainPopups();
      });
      popups.append(popup);
      if (rail.scrollHeight > rail.clientHeight + 1) {
        popup.remove();
        pendingPopups.restore(entry, seconds());
        break;
      }
    }
    draining = false;
  }

  function place() {
    placing = false;
    const viewport = { width: window.innerWidth, height: window.innerHeight };
    const panel = rectOf(scorePanel);
    // The HUD is not on screen (title page): there is nothing to place against yet.
    if (panel.right <= panel.left) return;
    const style = getComputedStyle(rail);
    const box = placeRail({
      viewport,
      safe: { left: Number.parseFloat(style.scrollPaddingLeft) || 0, bottom: Number.parseFloat(style.scrollPaddingBottom) || 0 },
      obstacles: [...obstacles.map(rectOf), reticleZone(viewport)],
      // Held sideways, the only clear column is the one under the score panel.
      anchor: compact.matches ? panel : null,
    });
    rail.style.left = `${box.left}px`;
    rail.style.top = `${box.top}px`;
    rail.style.width = `${box.width}px`;
    rail.style.maxHeight = `${box.height}px`;
    railHeight = box.height;
    lanes.toast.queue.setLimit(limits().toasts);
    apply(lanes.toast, lanes.toast.queue.settle(seconds()));
    fit();
    drainPopups();
  }

  /** Re-places the rail before the next frame is drawn; any number of calls cost one measurement. */
  function layout() {
    if (placing) return;
    placing = true;
    window.requestAnimationFrame(() => {
      if (placing) place();
    });
  }

  const observer = new ResizeObserver(layout);
  for (const selector of WATCHED) observer.observe(document.querySelector(selector));
  window.addEventListener('resize', layout);
  window.addEventListener('orientationchange', layout);
  compact.addEventListener('change', layout);
  // The stick floats to wherever the thumb lands, so its base is only known once it is down.
  const zone = byId('joystick-zone');
  for (const type of ['pointerdown', 'pointerup', 'pointercancel']) zone.addEventListener(type, layout);

  return {
    layout,
    /** A message card. Urgent ones are warnings: shown at once, at the top, and announced assertively. */
    toast(text, { urgent = false } = {}) {
      const lane = urgent ? lanes.alert : lanes.toast;
      apply(lane, lane.queue.push(text, seconds()));
    },
    /** A brief score line. */
    popup(text, tone = 'good') {
      pendingPopups.push(text, tone, seconds());
      if (placing) place();
      drainPopups();
    },
    clear() {
      for (const lane of Object.values(lanes)) {
        window.clearTimeout(lane.timer);
        lane.queue.clear();
        lane.nodes.clear();
        lane.host.replaceChildren();
      }
      pendingPopups.clear();
      popups.replaceChildren();
    },
  };
}
