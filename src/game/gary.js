import { GARY } from './config.js';
import { awardFlat } from './scoring.js';

/**
 * Gary: the upstairs flat's own cat. He never moves from his rug and cannot be fought — the cat
 * can only nudge him onto his back (he rights himself) and bring him presents. Every reward is
 * one-off: the first flop, each gift once, and a bonus for the full set.
 */
export function createGary(spot, giftSpots) {
  return {
    ...spot,
    state: 'loaf',
    timer: 0,
    // 0 = loafing upright, 1 = flat on his back.
    roll: 0,
    met: false,
    flops: 0,
    given: 0,
    carrying: null,
    gifts: giftSpots.map((gift) => ({ ...gift, home: { x: gift.x, y: gift.y, z: gift.z }, state: 'waiting' })),
  };
}

const within = (player, point, reach, heightTolerance) =>
  Math.abs(player.y - point.y) <= heightTolerance && Math.hypot(player.x - point.x, player.z - point.z) <= reach;

const besideGary = (g, reach = GARY.reach) => within(g.player, g.gary, reach, GARY.heightTolerance);

function giftInReach(g) {
  let best = null;
  let bestDistance = GARY.giftReach;
  for (const gift of g.gary.gifts) {
    if (gift.state !== 'waiting' || Math.abs(gift.y - g.player.y) > GARY.giftHeightTolerance) continue;
    const distance = Math.hypot(gift.x - g.player.x, gift.z - g.player.z);
    if (distance <= bestDistance) {
      bestDistance = distance;
      best = gift;
    }
  }
  return best;
}

/**
 * What the action control would do with Gary or a gift right now, or null:
 * { kind: 'give' | 'pickup' | 'nudge', gift }.
 */
export function garyOption(g) {
  const { gary } = g;
  if (gary.carrying) return besideGary(g) ? { kind: 'give', gift: gary.carrying } : null;
  const gift = giftInReach(g);
  if (gift) return { kind: 'pickup', gift };
  return gary.state === 'loaf' && besideGary(g) ? { kind: 'nudge' } : null;
}

function flop(g, events) {
  const { gary } = g;
  gary.state = 'rolling';
  gary.timer = 0;
  gary.flops += 1;
  g.stats.garyFlops = gary.flops;
  const award = gary.flops === 1 ? awardFlat(g.score, GARY.firstFlopPoints) : null;
  events.push({ type: 'garyFlop', count: gary.flops, award });
}

function hoardPlace(gary, index) {
  const angle = gary.heading + (index - (gary.gifts.length - 1) / 2) * GARY.hoardSpread;
  return { x: gary.x + Math.sin(angle) * GARY.hoardRadius, y: gary.y, z: gary.z + Math.cos(angle) * GARY.hoardRadius };
}

function give(g, gift, events) {
  const { gary } = g;
  Object.assign(gift, hoardPlace(gary, gary.gifts.indexOf(gift)), { state: 'given' });
  gary.carrying = null;
  gary.given += 1;
  g.stats.giftsGiven = gary.given;
  events.push({ type: 'giftGiven', gift, award: awardFlat(g.score, gift.points), count: gary.given, total: gary.gifts.length });
  if (gary.given === gary.gifts.length) events.push({ type: 'allGifts', award: awardFlat(g.score, GARY.allGiftsBonus) });
}

/** Lets Gary or a gift use the action button before it becomes a pounce. Returns true if it did. */
export function garyAction(g, events) {
  const option = garyOption(g);
  if (!option) return false;
  if (option.kind === 'give') give(g, option.gift, events);
  else if (option.kind === 'pickup') {
    option.gift.state = 'carried';
    g.gary.carrying = option.gift;
    events.push({ type: 'giftPicked', gift: option.gift });
  } else flop(g, events);
  return true;
}

/** Whatever startled the cat made it drop the gift, which goes back to where it was found. */
export function dropGift(g, events) {
  const gift = g.gary.carrying;
  if (!gift) return;
  Object.assign(gift, gift.home, { state: 'waiting' });
  g.gary.carrying = null;
  events.push({ type: 'giftDropped', gift });
}

function tumble(gary, dt, events) {
  if (gary.state === 'loaf') return;
  gary.timer += dt;
  if (gary.state === 'rolling') {
    gary.roll = Math.min(1, gary.timer / GARY.rollTime);
    if (gary.roll === 1) Object.assign(gary, { state: 'belly', timer: 0 });
  } else if (gary.state === 'belly') {
    if (gary.timer >= GARY.bellyTime) Object.assign(gary, { state: 'recovering', timer: 0 });
  } else {
    gary.roll = Math.max(0, 1 - gary.timer / GARY.recoverTime);
    if (gary.roll > 0) return;
    Object.assign(gary, { state: 'loaf', timer: 0 });
    events.push({ type: 'garyUp', count: gary.flops });
  }
}

export function updateGary(g, dt, events) {
  const { gary, player } = g;
  if (!gary.met && besideGary(g, GARY.meetRadius)) {
    gary.met = true;
    events.push({ type: 'garyMet' });
  }
  if (gary.state === 'loaf' && player.pounceTimer > 0 && besideGary(g, GARY.pounceReach)) flop(g, events);
  tumble(gary, dt, events);
  if (gary.carrying) {
    // Held in the mouth: just ahead of the nose, where the player can see it.
    gary.carrying.x = player.x - Math.sin(player.yaw) * GARY.carryAhead;
    gary.carrying.y = player.y + GARY.carryHeight;
    gary.carrying.z = player.z - Math.cos(player.yaw) * GARY.carryAhead;
  }
}
