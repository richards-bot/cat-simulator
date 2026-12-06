// First-play coaching: one short tip at a time, each cleared by doing the thing it describes.
const TURN_NEEDED = 0.6;
const WALK_NEEDED = 1.5;
const ACTION_EVENTS = new Set(['pounce', 'eat', 'itemKnocked', 'scratch', 'mugKnocked', 'mugWrong', 'giftPicked', 'giftGiven', 'garyFlop', 'litterStart', 'litterDig']);

export const LESSONS = Object.freeze([
  {
    id: 'look',
    touch: '👀 Drag the view with one thumb to look around',
    keys: '👀 Move the mouse to look around (or use ← →)',
    done: (seen) => seen.turned >= TURN_NEEDED,
  },
  {
    id: 'move',
    touch: '🐾 Drag the stick to walk — push it all the way to run',
    keys: '🐾 W A S D to walk — hold Shift to run',
    done: (seen) => seen.walked >= WALK_NEEDED,
  },
  {
    id: 'jump',
    touch: '⤴ Tap Jump to leap onto furniture — the best things are up high',
    keys: '⤴ Space jumps onto furniture — the best things are up high',
    done: (seen) => seen.jumps >= 1,
  },
  {
    id: 'act',
    touch: '🐾 The paw button pounces — and eats, bats or scratches whatever is in reach',
    keys: '🐾 E or click pounces — and eats, bats or scratches whatever is in reach',
    done: (seen) => seen.actions >= 1,
  },
]);

/**
 * Tracks what the player has shown they can do. `observe` is fed the player and each step's
 * events; `tip(touch)` is the line to show ('' once every lesson is learnt or coaching is off).
 */
export function createCoach({ enabled = true } = {}) {
  const seen = { turned: 0, walked: 0, jumps: 0, actions: 0 };
  let lastYaw = null;
  let index = enabled ? 0 : LESSONS.length;

  return {
    observe(player, events, dt) {
      if (index >= LESSONS.length) return;
      if (lastYaw !== null) seen.turned += Math.abs(player.yaw - lastYaw);
      lastYaw = player.yaw;
      if (player.onGround) seen.walked += Math.hypot(player.vx, player.vz) * dt;
      for (const event of events) {
        if (event.type === 'jump') seen.jumps += 1;
        else if (ACTION_EVENTS.has(event.type)) seen.actions += 1;
      }
      // Anything already learnt out of order is skipped rather than taught again.
      while (index < LESSONS.length && LESSONS[index].done(seen)) index += 1;
    },
    tip(touch) {
      const lesson = LESSONS[index];
      if (!lesson) return '';
      return touch ? lesson.touch : lesson.keys;
    },
    get finished() {
      return index >= LESSONS.length;
    },
  };
}
