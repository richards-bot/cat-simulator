import { describe, expect, it } from 'vitest';

import { GARY, RIVAL } from '../../src/game/config.js';
import { chooseRival, createGame, summarize, updateGame } from '../../src/game/game-state.js';
import { garyOption } from '../../src/game/gary.js';
import {
  buildColliders,
  dotTrail,
  foodSpots,
  garySpot,
  giftSpots,
  melodySpots,
  mugSpots,
  napSpots,
  yarnSpots,
} from '../../src/game/layout/index.js';

const DT = 1 / 60;
const idle = { moveX: 0, moveZ: 0, yaw: Math.PI, pitch: 0, sprint: false, jump: false, action: false, nap: false };
const ofType = (events, type) => events.filter((e) => e.type === type);
const pressAction = (frame) => ({ action: frame === 0 });

function run(game, seconds, inputFor = idle) {
  const events = [];
  for (let i = 0; i < Math.round(seconds / DT); i += 1) {
    const input = typeof inputFor === 'function' ? inputFor(i) : inputFor;
    events.push(...updateGame(game, { ...idle, ...input }, DT));
  }
  return events;
}

function newGame() {
  const game = createGame({ seed: 4, rivalDelay: 9999 });
  game.mice = [];
  // Exploring pays too; these tests are about Gary's points only.
  game.visited = { home: true, yard: true, upper: true };
  return game;
}

function place(game, x, y, z) {
  Object.assign(game.player, { x, y, z, vx: 0, vy: 0, vz: 0, dashX: 0, dashZ: 0, onGround: true, pounceCooldown: 0, pounceTimer: 0 });
}

/** Stands the cat just in front of Gary, close enough to touch him. */
const visitGary = (game) => place(game, game.gary.x + 0.5, game.gary.y, game.gary.z);

function standOnGift(game, id) {
  const gift = game.gary.gifts.find((g) => g.id === id);
  place(game, gift.x, gift.y, gift.z);
  return gift;
}

/** Picks a gift up and carries it to Gary's side without handing it over. */
function fetch(game, id) {
  const gift = standOnGift(game, id);
  run(game, DT, pressAction);
  visitGary(game);
  run(game, DT);
  return gift;
}

const FULL_FLOP = GARY.rollTime + GARY.bellyTime + GARY.recoverTime;

describe('meeting Gary', () => {
  it('lives upstairs, starts out loafing and introduces himself once when the cat comes close', () => {
    const game = newGame();
    expect(game.gary).toMatchObject({ x: garySpot.x, y: garySpot.y, z: garySpot.z, state: 'loaf', roll: 0 });
    expect(ofType(run(game, 0.5), 'garyMet')).toHaveLength(0);

    place(game, game.gary.x + 1.5, game.gary.y, game.gary.z);
    expect(ofType(run(game, 0.2), 'garyMet')).toHaveLength(1);
    place(game, 0, 0, 0);
    run(game, 0.2);
    place(game, game.gary.x + 1.5, game.gary.y, game.gary.z);
    expect(ofType(run(game, 0.2), 'garyMet')).toHaveLength(0);
  });

  it('is not noticed from the floor below', () => {
    const game = newGame();
    place(game, game.gary.x, 0, game.gary.z);
    game.player.onGround = false;
    expect(ofType(run(game, 2 * DT), 'garyMet')).toHaveLength(0);
    expect(garyOption(game)).toBeNull();
  });
});

describe('nudging Gary over', () => {
  it('rolls him onto his back, holds him there, and lets him recover on his own', () => {
    const game = newGame();
    visitGary(game);
    expect(garyOption(game)).toEqual({ kind: 'nudge' });

    const events = run(game, DT, pressAction);
    expect(ofType(events, 'garyFlop')).toHaveLength(1);
    expect(ofType(events, 'pounce')).toHaveLength(0);
    expect(game.gary.state).toBe('rolling');

    run(game, GARY.rollTime / 2);
    expect(game.gary.roll).toBeGreaterThan(0.3);
    expect(game.gary.roll).toBeLessThan(0.7);

    run(game, GARY.rollTime / 2 + 0.1);
    expect(game.gary).toMatchObject({ state: 'belly', roll: 1 });

    run(game, GARY.bellyTime);
    expect(game.gary.state).toBe('recovering');
    expect(game.gary.roll).toBeLessThan(1);

    const rest = run(game, GARY.recoverTime + 0.1);
    expect(game.gary).toMatchObject({ state: 'loaf', roll: 0 });
    expect(ofType(rest, 'garyUp')).toHaveLength(1);
  });

  it('pays for the first flop only, however many times he is rolled', () => {
    const game = newGame();
    visitGary(game);
    const first = run(game, FULL_FLOP + 0.3, pressAction);
    expect(ofType(first, 'garyFlop')[0]).toMatchObject({ count: 1, award: { points: GARY.firstFlopPoints } });
    expect(game.score.total).toBe(GARY.firstFlopPoints);

    for (let i = 2; i <= 6; i += 1) {
      visitGary(game);
      const again = run(game, FULL_FLOP + 0.3, pressAction);
      expect(ofType(again, 'garyFlop')[0]).toMatchObject({ count: i, award: null });
    }
    expect(game.score.total).toBe(GARY.firstFlopPoints);
    expect(game.stats.garyFlops).toBe(6);
    expect(summarize(game)).toMatchObject({ garyFlops: 6 });
  });

  it('cannot be nudged again until he is back on his feet', () => {
    const game = newGame();
    visitGary(game);
    run(game, DT, pressAction);
    expect(garyOption(game)).toBeNull();
    const mashing = run(game, GARY.rollTime + 1, (frame) => ({ action: frame % 10 === 0 }));
    expect(ofType(mashing, 'garyFlop')).toHaveLength(0);
    expect(game.gary.flops).toBe(1);
  });

  it('a pounce that lands on him bowls him over just as gently', () => {
    const game = newGame();
    place(game, game.gary.x, game.gary.y, game.gary.z + 1.3);
    // Facing north, straight at him, from outside nudging range.
    const events = run(game, 1, (frame) => ({ yaw: 0, action: frame === 0 }));
    expect(ofType(events, 'pounce')).toHaveLength(1);
    expect(ofType(events, 'garyFlop')).toHaveLength(1);
    expect(game.score.total).toBe(GARY.firstFlopPoints);
  });
});

describe('Gary cannot be fought', () => {
  it('never hurts the cat, never takes damage and never costs points, however much he is pounced on', () => {
    const game = newGame();
    visitGary(game);
    game.score.total = 200;
    const events = run(game, 30, (frame) => ({ yaw: Math.PI / 2, action: frame % 20 === 0 }));

    expect(ofType(events, 'garyFlop').length).toBeGreaterThan(1);
    for (const type of ['playerHit', 'rivalHit', 'rivalHiss', 'rivalLunge', 'fightStart', 'fightWon', 'fightLost', 'rivalChoice']) {
      expect(ofType(events, type), type).toHaveLength(0);
    }
    expect(game.score.total).toBe(200 + GARY.firstFlopPoints);
    expect(game.stats.hitsTaken).toBe(0);
    expect(game.mode).toBe('playing');
    expect(game.rival.state).toBe('outside');
    expect(game.gary).not.toHaveProperty('hp');
    expect(Math.hypot(game.gary.x - garySpot.x, game.gary.z - garySpot.z)).toBe(0);
  });

  it('is left alone by the fight with Biscuit: only Biscuit takes the hits', () => {
    const game = createGame({ seed: 4, rivalDelay: 0 });
    game.mice = [];
    run(game, 0.2);
    game.rival.state = 'choice';
    game.mode = 'choice';
    chooseRival(game, 'fight');
    visitGary(game);
    const events = run(game, 3, pressAction);
    expect(ofType(events, 'garyFlop')).toHaveLength(1);
    expect(ofType(events, 'rivalHit')).toHaveLength(0);
    expect(game.rival.hp).toBe(RIVAL.fightHp);
  });
});

describe('gifts for Gary', () => {
  it('offers to pick up a gift the cat is standing by, and carries it along', () => {
    const game = newGame();
    const gift = standOnGift(game, 'feather');
    expect(garyOption(game)).toEqual({ kind: 'pickup', gift });

    const events = run(game, DT, pressAction);
    expect(ofType(events, 'giftPicked')).toEqual([{ type: 'giftPicked', gift }]);
    expect(ofType(events, 'pounce')).toHaveLength(0);
    expect(gift.state).toBe('carried');
    expect(game.gary.carrying).toBe(gift);
    expect(game.score.total).toBe(0);

    place(game, -9, 0, 2);
    run(game, 0.1);
    expect(Math.hypot(gift.x - game.player.x, gift.z - game.player.z)).toBeLessThan(0.5);
  });

  it('carries only one gift at a time: with a full mouth the action is an ordinary pounce', () => {
    const game = newGame();
    standOnGift(game, 'ribbon');
    run(game, DT, pressAction);
    const second = standOnGift(game, 'fish');
    expect(garyOption(game)).toBeNull();
    const events = run(game, DT, pressAction);
    expect(ofType(events, 'pounce')).toHaveLength(1);
    expect(second.state).toBe('waiting');
    expect(game.gary.carrying.id).toBe('ribbon');
  });

  it('scores the gift once when it is handed to Gary, and he keeps it', () => {
    const game = newGame();
    const gift = fetch(game, 'feather');
    expect(garyOption(game)).toEqual({ kind: 'give', gift });

    const events = run(game, DT, pressAction);
    expect(ofType(events, 'giftGiven')).toEqual([
      { type: 'giftGiven', gift, award: { points: gift.points, multiplier: 1, combo: 0 }, count: 1, total: giftSpots.length },
    ]);
    expect(ofType(events, 'garyFlop')).toHaveLength(0);
    expect(game.score.total).toBe(20);
    expect(gift.state).toBe('given');
    expect(game.gary.carrying).toBeNull();
    expect(game.stats.giftsGiven).toBe(1);
    // It ends up on the floor beside him, out of the cat's hands for good.
    expect(Math.hypot(gift.x - game.gary.x, gift.z - game.gary.z)).toBeLessThan(0.8);
    expect(gift.y).toBe(game.gary.y);
  });

  it('cannot be farmed: a given gift can never be picked up or scored again', () => {
    const game = newGame();
    const gift = fetch(game, 'sock');
    run(game, DT, pressAction);
    const banked = game.score.total;

    place(game, gift.x, gift.y, gift.z);
    expect(garyOption(game)?.kind).not.toBe('pickup');
    const events = run(game, 12, (frame) => ({ action: frame % 30 === 0 }));
    expect(ofType(events, 'giftPicked')).toHaveLength(0);
    expect(ofType(events, 'giftGiven')).toHaveLength(0);
    // The only thing left to earn by pestering him is the one-off first flop.
    expect(game.score.total).toBe(banked + GARY.firstFlopPoints);
    expect(game.gary.given).toBe(1);
  });

  it('pays more for gifts carried further, and a bonus once Gary has all of them', () => {
    const game = newGame();
    const events = [];
    for (const { id } of giftSpots) {
      fetch(game, id);
      events.push(...run(game, DT, pressAction));
    }
    const total = giftSpots.reduce((sum, gift) => sum + gift.points, 0);
    expect(ofType(events, 'giftGiven').map((e) => e.count)).toEqual([1, 2, 3, 4, 5]);
    expect(ofType(events, 'allGifts')).toEqual([{ type: 'allGifts', award: { points: GARY.allGiftsBonus, multiplier: 1, combo: 0 } }]);
    expect(game.score.total).toBe(total + GARY.allGiftsBonus);
    expect(summarize(game)).toMatchObject({ giftsGiven: 5, giftsTotal: 5 });

    const distance = (gift) => Math.hypot(gift.x - garySpot.x, gift.z - garySpot.z, gift.y - garySpot.y);
    const byPoints = [...giftSpots].sort((a, b) => a.points - b.points);
    const byDistance = [...giftSpots].sort((a, b) => distance(a) - distance(b));
    expect(byPoints.map((g) => g.id)).toEqual(byDistance.map((g) => g.id));

    // Gary lays his presents out without stacking them.
    const hoard = game.gary.gifts;
    for (const a of hoard) for (const b of hoard) if (a !== b) expect(Math.hypot(a.x - b.x, a.z - b.z)).toBeGreaterThan(0.15);
  });

  it('gifts do not join or extend the snack combo', () => {
    const game = newGame();
    fetch(game, 'duck');
    run(game, DT, pressAction);
    expect(game.score.combo).toBe(0);
  });

  it('a swipe from Biscuit knocks the gift out of the cat’s mouth and back to where it was found', () => {
    const game = createGame({ seed: 4, rivalDelay: 0 });
    game.mice = [];
    const gift = standOnGift(game, 'ribbon');
    run(game, DT, pressAction);
    expect(gift.state).toBe('carried');

    Object.assign(game.rival, { state: 'fight', phase: 'lunge', phaseTimer: 0, fightTimer: 30, x: game.player.x - 0.2, y: 0, z: game.player.z, lungeX: 1, lungeZ: 0 });
    const events = run(game, 0.3);
    expect(ofType(events, 'playerHit')).toHaveLength(1);
    expect(ofType(events, 'giftDropped')).toEqual([{ type: 'giftDropped', gift }]);
    expect(gift).toMatchObject({ state: 'waiting', x: 3.2, y: 0, z: 1.6 });
    expect(game.gary.carrying).toBeNull();
  });
});

describe('where Gary and his gifts are', () => {
  const colliders = buildColliders();
  const clearOf = (spot, box, margin) =>
    spot.x < box.x0 - margin || spot.x > box.x1 + margin || spot.z < box.z0 - margin || spot.z > box.z1 + margin || box.y1 <= spot.y + 0.01 || box.y0 >= spot.y + 0.3;

  it('nothing solid is in the way of Gary or any gift', () => {
    for (const spot of [garySpot, ...giftSpots]) {
      for (const box of colliders) expect(clearOf(spot, box, 0.15), `${spot.id ?? 'gary'} vs ${JSON.stringify(box)}`).toBe(true);
    }
  });

  it('they keep clear of food, nap spots and puzzle pieces, so one press never means two things', () => {
    const others = [
      ...foodSpots,
      ...napSpots,
      ...dotTrail,
      ...mugSpots.mugs,
      { ...melodySpots },
      { ...yarnSpots.home, y: yarnSpots.y },
      { ...yarnSpots.basket, y: yarnSpots.y },
    ];
    for (const spot of [garySpot, ...giftSpots]) {
      for (const other of others) {
        const sameLevel = Math.abs(other.y - spot.y) < 0.6;
        const apart = Math.hypot(other.x - spot.x, other.z - spot.z);
        expect(!sameLevel || apart > 1.2, `${spot.id ?? 'gary'} is ${apart.toFixed(2)} m from ${other.id ?? other.where ?? other.color ?? 'a puzzle'}`).toBe(true);
      }
    }
    for (const gift of giftSpots) expect(Math.hypot(gift.x - garySpot.x, gift.z - garySpot.z)).toBeGreaterThan(2);
  });

  it('there is a gift in every part of the world', () => {
    expect(giftSpots).toHaveLength(5);
    expect(new Set(giftSpots.map((g) => g.id)).size).toBe(5);
    expect(giftSpots.filter((g) => g.x > -7).length).toBeGreaterThan(0);
    expect(giftSpots.filter((g) => g.x < -7.3 && g.x > -11.5).length).toBeGreaterThan(0);
    expect(giftSpots.filter((g) => g.x < -11.5).length).toBeGreaterThan(0);
  });
});
