import { NAP } from './config.js';
import { awardFlat } from './scoring.js';

/**
 * Nap spots: unusual places to sleep. Each spot pays out exactly twice in a round — once for
 * finding it, once for the first nap there — so curling up in the same place again earns nothing.
 */
export function createNaps(spots) {
  return { spots: spots.map((spot) => ({ ...spot, found: false, napped: false })), active: null };
}

function isOnSpot(player, spot) {
  return (
    Math.abs(player.y - spot.y) <= NAP.heightTolerance &&
    Math.hypot(player.x - spot.x, player.z - spot.z) <= spot.r + NAP.reachMargin
  );
}

/** The nap spot the cat is settled on right now, if any. */
export function currentSpot(g) {
  const { player } = g;
  if (!player.onGround) return null;
  return g.naps.spots.find((spot) => isOnSpot(player, spot)) ?? null;
}

export const isNapping = (g) => g.naps.active !== null;

/** Wakes the cat without a reward (it moved, or something startled it). */
export function interruptNap(g, events) {
  if (!g.naps.active) return;
  g.naps.active = null;
  events.push({ type: 'napInterrupted' });
}

function finishNap(g, events) {
  const { spot } = g.naps.active;
  g.naps.active = null;
  if (!spot) {
    events.push({ type: 'napDone', spot: null, repeat: false, award: null });
    return;
  }
  if (spot.napped) {
    events.push({ type: 'napDone', spot, repeat: true, award: null });
    return;
  }
  spot.napped = true;
  g.stats.napsTaken += 1;
  events.push({ type: 'napDone', spot, repeat: false, award: awardFlat(g.score, spot.points), count: g.stats.napsTaken, total: g.naps.spots.length });
  if (g.stats.napsTaken === g.naps.spots.length) {
    events.push({ type: 'allNapped', award: awardFlat(g.score, NAP.allNappedBonus) });
  }
}

const wantsToMove = (input) =>
  Math.hypot(input.moveX, input.moveZ) > NAP.cancelStick || Boolean(input.jump) || Boolean(input.action);

/**
 * Discovers spots the cat walks into and runs the nap timer.
 * Returns true while the cat is asleep, so the caller can hold it still.
 */
export function updateNaps(g, input, dt, events) {
  const spot = currentSpot(g);
  if (spot && !spot.found) {
    spot.found = true;
    g.stats.spotsFound += 1;
    events.push({ type: 'spotFound', spot, award: awardFlat(g.score, NAP.findPoints) });
  }

  const { naps, player } = g;
  if (naps.active) {
    // The nap belongs to the place it started in: a sleeper that has been moved off it has not napped there.
    const stillThere = !naps.active.spot || isOnSpot(player, naps.active.spot);
    if (wantsToMove(input) || !player.onGround || !stillThere) {
      interruptNap(g, events);
      return false;
    }
    naps.active.timer -= dt;
    if (naps.active.timer <= 0) finishNap(g, events);
    return naps.active !== null;
  }
  if (input.nap && player.onGround && player.pounceTimer <= 0 && player.eatTimer <= 0) {
    // Curling up stops the cat dead, so a running start cannot carry it off the spot while it sleeps.
    Object.assign(player, { vx: 0, vz: 0, dashX: 0, dashZ: 0 });
    naps.active = { spot, timer: NAP.duration };
    events.push({ type: 'napStart', spot });
    return true;
  }
  return false;
}
