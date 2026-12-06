import { LITTER } from './config.js';
import { awardFlat } from './scoring.js';

/**
 * The call of nature. Every snack eaten goes in the tummy; with enough in there the cat can do
 * its business at a litter spot: hold still for a moment (going), then kick litter over it
 * (burying) or stroll off and leave it. Either way it gets the post-litter zoomies.
 *
 * Nothing here can be farmed: points come only from snacks actually eaten, each spot's first-use
 * bonus pays once, and an unburied spot is out of use until it has aired.
 */
export function createLitter(spots) {
  return {
    spots: spots.map((spot) => ({ ...spot, used: false, whiff: 0, mounds: 0 })),
    tummy: 0,
    phase: 'idle',
    spot: null,
    timer: 0,
    elapsed: 0,
    kicks: 0,
    digCooldown: 0,
    hintCooldown: 0,
  };
}

// Somewhere that is not airing: sending a cat with a full tummy to a spot it cannot use helps nobody.
const freshSpot = (litter, except) => litter.spots.find((spot) => spot !== except && spot.whiff <= 0);

/** A snack has gone down. Announces the moment there is enough aboard to do something about. */
export function digest(g, events) {
  g.litter.tummy += 1;
  if (g.litter.tummy === LITTER.need) events.push({ type: 'natureCalls', spot: freshSpot(g.litter) ?? g.litter.spots[0] });
}

const isOnSpot = (player, spot, margin = 0) =>
  Math.abs(spot.y - player.y) <= LITTER.heightTolerance && Math.hypot(spot.x - player.x, spot.z - player.z) <= LITTER.reach + margin;

export const isGoing = (g) => g.litter.phase === 'going';

/**
 * What the action control would do about the litter right now, or null:
 * { kind: 'going' | 'bury' | 'go' | 'dig' | 'whiffy', spot }. A full cat at an airing spot also gets
 * `elsewhere`: another spot that is fit to use, if there is one.
 */
export function litterOption(g) {
  const { litter, player } = g;
  if (litter.phase === 'going') return { kind: 'going', spot: litter.spot, seconds: Math.max(0, litter.timer) };
  if (litter.phase === 'burying') return { kind: 'bury', spot: litter.spot, kicks: litter.kicks };
  // Paws on the ground, awake, and never mid-fight: every press then has to stay a pounce.
  if (!player.onGround || g.rival.state === 'fight' || g.naps.active) return null;
  const spot = litter.spots.find((candidate) => isOnSpot(player, candidate));
  if (!spot) return null;
  if (spot.whiff > 0) return { kind: 'whiffy', spot, elsewhere: litter.tummy >= LITTER.need ? freshSpot(litter, spot) : undefined };
  if (litter.tummy >= LITTER.need) return { kind: 'go', spot };
  // An empty cat can still rearrange a tray, pointlessly. The flower planter is left in peace.
  return spot.kind === 'tray' ? { kind: 'dig', spot } : null;
}

function startZoomies(g, events) {
  const { litter } = g;
  litter.phase = 'idle';
  litter.spot = null;
  // Never stacks: a cat already zooming just keeps whichever burst has longer to run.
  g.zoomies = Math.max(g.zoomies, LITTER.zoomTime);
  events.push({ type: 'litterZoomies', seconds: LITTER.zoomTime });
}

function start(g, spot, events) {
  const { litter, player } = g;
  Object.assign(player, { vx: 0, vz: 0, dashX: 0, dashZ: 0 });
  Object.assign(litter, { phase: 'going', spot, timer: LITTER.goTime, elapsed: 0, kicks: 0 });
  events.push({ type: 'litterStart', spot });
}

function finish(g, events) {
  const { litter } = g;
  const { spot } = litter;
  const snacks = litter.tummy;
  const first = !spot.used;
  litter.tummy = 0;
  spot.used = true;
  g.stats.litterTrips += 1;
  Object.assign(litter, { phase: 'burying', timer: LITTER.buryWindow, kicks: 0 });
  const points = snacks * LITTER.pointsPerSnack + (first ? LITTER.firstUsePoints : 0);
  events.push({ type: 'litterDone', spot, snacks, first, award: awardFlat(g.score, points) });
  if (first && litter.spots.every((other) => other.used)) {
    events.push({ type: 'allLittered', award: awardFlat(g.score, LITTER.allSpotsBonus) });
  }
}

function kick(g, events) {
  const { litter } = g;
  const { spot } = litter;
  litter.kicks += 1;
  events.push({ type: 'litterKick', spot, kicks: litter.kicks, total: LITTER.buryKicks });
  if (litter.kicks < LITTER.buryKicks) return;
  spot.mounds += 1;
  g.stats.litterBuried += 1;
  events.push({ type: 'litterBuried', spot, award: awardFlat(g.score, LITTER.buryPoints) });
  startZoomies(g, events);
}

function dig(g, spot, events) {
  const { litter } = g;
  if (litter.digCooldown > 0) return;
  litter.digCooldown = LITTER.digCooldown;
  // The explanation is only worth giving now and then, however hard the button is hammered.
  const hint = litter.hintCooldown <= 0;
  if (hint) litter.hintCooldown = LITTER.hintCooldown;
  events.push({ type: 'litterDig', spot, hint, need: LITTER.need - litter.tummy });
}

/** Lets the litter use the action button before it becomes a pounce. Returns true if it did. */
export function litterAction(g, events) {
  const option = litterOption(g);
  if (!option || option.kind === 'whiffy') return false;
  if (option.kind === 'bury') kick(g, events);
  else if (option.kind === 'go') start(g, option.spot, events);
  else if (option.kind === 'dig') dig(g, option.spot, events);
  // While going, the press is simply swallowed: there is no hurrying this.
  return true;
}

/** Stage fright: the cat was put off mid-business. It keeps what it had, and scores nothing. */
export function interruptLitter(g, events) {
  const { litter } = g;
  if (litter.phase !== 'going') return;
  const { spot } = litter;
  Object.assign(litter, { phase: 'idle', spot: null });
  events.push({ type: 'litterInterrupted', spot });
}

const wantsToMove = (input) => Math.hypot(input.moveX, input.moveZ) > LITTER.cancelStick || Boolean(input.jump);

/**
 * Runs the timers. Returns true while the cat is mid-business, so the caller can hold it still.
 */
export function updateLitter(g, input, dt, events) {
  const { litter, player } = g;
  litter.digCooldown = Math.max(0, litter.digCooldown - dt);
  litter.hintCooldown = Math.max(0, litter.hintCooldown - dt);
  for (const spot of litter.spots) spot.whiff = Math.max(0, spot.whiff - dt);
  // Once the fight with Biscuit is on, the button is for pouncing: whatever was going on here is over.
  const fighting = g.rival.state === 'fight';

  if (litter.phase === 'going') {
    litter.elapsed += dt;
    const settled = litter.elapsed > LITTER.settleTime;
    if ((settled && wantsToMove(input)) || fighting || !player.onGround || !isOnSpot(player, litter.spot, LITTER.leaveMargin)) {
      interruptLitter(g, events);
      return false;
    }
    litter.timer -= dt;
    if (litter.timer <= 0) finish(g, events);
    return litter.phase === 'going';
  }
  if (litter.phase === 'burying') {
    litter.timer -= dt;
    if (litter.timer > 0 && !fighting && isOnSpot(player, litter.spot, LITTER.leaveMargin)) return false;
    const { spot } = litter;
    spot.whiff = LITTER.whiffTime;
    g.stats.litterLeft += 1;
    events.push({ type: 'litterLeft', spot, count: g.stats.litterLeft });
    startZoomies(g, events);
  }
  return false;
}
