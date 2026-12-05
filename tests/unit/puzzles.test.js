import { describe, expect, it } from 'vitest';

import { EXPLORE, PUZZLE, UPPER } from '../../src/game/config.js';
import { createGame, summarize, updateGame } from '../../src/game/game-state.js';
import { buildColliders, dotTrail, yarnSpots } from '../../src/game/layout/index.js';
import { padUnder } from '../../src/game/puzzles/melody.js';
import { mugInReach, mugOrder } from '../../src/game/puzzles/mugs.js';
import { createYarn, updateYarn } from '../../src/game/puzzles/yarn.js';
import { createRng } from '../../src/game/rng.js';
import { createScore } from '../../src/game/scoring.js';

const DT = 1 / 60;
const U = UPPER.y;
const idle = { moveX: 0, moveZ: 0, yaw: 0, pitch: 0, sprint: false, jump: false, action: false, nap: false };
const ofType = (events, type) => events.filter((e) => e.type === type);

function run(game, seconds, inputFor = idle) {
  const events = [];
  for (let i = 0; i < Math.round(seconds / DT); i += 1) {
    const input = typeof inputFor === 'function' ? inputFor(i) : inputFor;
    events.push(...updateGame(game, { ...idle, ...input }, DT));
  }
  return events;
}

const tap = (frame) => ({ action: frame === 0 });

function newGame(seed = 8) {
  const game = createGame({ seed, rivalDelay: 9999 });
  game.mice = [];
  return game;
}

function place(game, x, y, z) {
  Object.assign(game.player, { x, y, z, vx: 0, vy: 0, vz: 0, dashX: 0, dashZ: 0, onGround: true, pounceCooldown: 0, pounceTimer: 0 });
}

describe('red dot', () => {
  /** Stands just east of the dot, facing it (yaw π/2 looks west), and pounces. */
  function pounceOnDot(game) {
    const { dot } = game.puzzles;
    place(game, dot.x + 0.35, dot.y, dot.z);
    return run(game, 0.6, (frame) => ({ yaw: Math.PI / 2, action: frame === 0 }));
  }

  it('starts in sight of the cat and is not caught by walking over it', () => {
    const game = newGame();
    const { dot } = game.puzzles;
    expect(dot).toMatchObject({ x: dotTrail[0].x, z: dotTrail[0].z, index: 0, solved: false });
    place(game, dot.x, 0, dot.z + 0.5);
    run(game, 0.6, { moveZ: 1 });
    expect(dot.index).toBe(0);
    expect(game.score.total).toBe(0);
  });

  it('skips to the next place on its trail when pounced on', () => {
    const game = newGame();
    const [caught] = ofType(pounceOnDot(game), 'dotCaught');
    expect(caught).toMatchObject({ step: 1, total: dotTrail.length, award: { points: PUZZLE.dot.stepPoints } });
    expect(caught.next).toMatchObject({ x: dotTrail[1].x, z: dotTrail[1].z });
    expect(game.puzzles.dot).toMatchObject({ index: 1, x: dotTrail[1].x, z: dotTrail[1].z });
  });

  it('cannot be caught from a different height', () => {
    const game = newGame();
    const { dot } = game.puzzles;
    Object.assign(dot, dotTrail[4], { index: 4 });
    place(game, dot.x + 0.35, 0, dot.z);
    run(game, 0.6, (frame) => ({ yaw: Math.PI / 2, action: frame === 0 }));
    expect(dot.index).toBe(4);
  });

  it('leads out through the flap and up the stairs, and is solved at the end of the trail', () => {
    const game = newGame();
    const events = [];
    for (let i = 0; i < dotTrail.length; i += 1) events.push(...pounceOnDot(game));
    expect(ofType(events, 'dotCaught').map((e) => e.step)).toEqual([1, 2, 3, 4, 5]);
    const [solved] = ofType(events, 'puzzleSolved');
    expect(solved).toMatchObject({ id: 'dot', count: 1, total: 4, award: { points: PUZZLE.dot.donePoints } });
    expect(game.puzzles.dot.solved).toBe(true);
    expect(game.stats.puzzlesSolved).toBe(1);

    // Nothing left to farm.
    const total = game.score.total;
    expect(ofType(pounceOnDot(game), 'dotCaught')).toHaveLength(0);
    expect(game.score.total).toBe(total);
  });
});

describe('knock it off (mugs)', () => {
  function standBy(game, mug) {
    place(game, mug.x, mug.y, mug.z);
    game.player.pounceCooldown = 0;
  }
  const bat = (game, mug) => {
    standBy(game, mug);
    return run(game, 0.1, tap);
  };

  it('picks an order from the seed and writes it on the note', () => {
    const a = mugOrder(newGame(8).puzzles.mugs).map((m) => m.color);
    const b = mugOrder(newGame(8).puzzles.mugs).map((m) => m.color);
    expect(a).toEqual(b);
    expect([...a].sort()).toEqual(['blue', 'red', 'yellow']);
    const orders = new Set([...Array(30).keys()].map((seed) => mugOrder(newGame(seed).puzzles.mugs).map((m) => m.color).join()));
    expect(orders.size).toBeGreaterThan(2);
  });

  it('shows the note when the cat walks up to the fridge, once', () => {
    const game = newGame();
    const { note } = game.puzzles.mugs;
    place(game, note.x + 0.4, U, note.z - 0.3);
    const events = run(game, 0.5);
    const [read] = ofType(events, 'noteRead');
    expect(read.order.map((m) => m.color)).toEqual(mugOrder(game.puzzles.mugs).map((m) => m.color));
    expect(ofType(run(game, 0.5), 'noteRead')).toHaveLength(0);
  });

  it('cannot be reached from the floor', () => {
    const game = newGame();
    const [mug] = game.puzzles.mugs.mugs;
    place(game, mug.x + 0.45, U, mug.z);
    expect(mugInReach(game.puzzles.mugs, game.player)).toBeNull();
    const events = run(game, 0.1, tap);
    expect(ofType(events, 'pounce')).toHaveLength(1);
    expect(ofType(events, 'mugKnocked')).toHaveLength(0);
  });

  it('is solved by batting the mugs off in the order on the note', () => {
    const game = newGame();
    const order = mugOrder(game.puzzles.mugs);
    const events = order.flatMap((mug) => bat(game, mug));
    expect(ofType(events, 'mugKnocked').map((e) => e.mug.color)).toEqual(order.map((m) => m.color));
    expect(ofType(events, 'pounce')).toHaveLength(0);
    expect(ofType(events, 'puzzleSolved')[0]).toMatchObject({ id: 'mugs', award: { points: PUZZLE.mugs.donePoints } });
    expect(game.score.total).toBe(3 * PUZZLE.mugs.knockPoints + PUZZLE.mugs.donePoints + EXPLORE.zonePoints);
    expect(game.puzzles.mugs.mugs.every((m) => m.down)).toBe(true);
  });

  it('puts every mug back when the wrong one is hit', () => {
    const game = newGame();
    const order = mugOrder(game.puzzles.mugs);
    bat(game, order[0]);
    const events = bat(game, order[2]);
    expect(ofType(events, 'mugWrong')).toHaveLength(1);
    expect(game.puzzles.mugs.progress).toBe(0);
    expect(game.puzzles.mugs.mugs.every((m) => !m.down)).toBe(true);
    expect(game.puzzles.mugs.solved).toBe(false);
  });

  it('cannot be farmed: each mug pays once however many attempts it takes', () => {
    const game = newGame();
    const order = mugOrder(game.puzzles.mugs);
    for (let attempt = 0; attempt < 4; attempt += 1) {
      bat(game, order[0]);
      bat(game, order[2]);
    }
    expect(game.score.total).toBe(PUZZLE.mugs.knockPoints + EXPLORE.zonePoints);
    order.forEach((mug) => bat(game, mug));
    expect(game.puzzles.mugs.solved).toBe(true);
    const done = game.score.total;
    expect(done).toBe(3 * PUZZLE.mugs.knockPoints + PUZZLE.mugs.donePoints + EXPLORE.zonePoints);
    order.forEach((mug) => bat(game, mug));
    expect(game.score.total).toBe(done);
  });
});

describe('meow-sic (dance mat)', () => {
  function approach(game) {
    const { melody } = game.puzzles;
    place(game, melody.x, U, melody.z + 1.5);
    return melody;
  }
  /** Lets the demo play out and returns the notes it showed. */
  function watchDemo(game) {
    const events = run(game, PUZZLE.melody.leadIn + PUZZLE.melody.noteGap * (PUZZLE.melody.length + 1) + 0.2);
    return ofType(events, 'melodyNote').filter((e) => e.demo).map((e) => e.pad.index);
  }
  function stepOn(game, index) {
    const { melody } = game.puzzles;
    // Off the mat first, so the next pad is always a fresh step.
    place(game, melody.x, U, melody.z);
    run(game, 0.05);
    const pad = melody.pads[index];
    place(game, pad.x, U, pad.z);
    return run(game, 0.05);
  }

  it('plays its tune when the cat comes near, then waits for a copy', () => {
    const game = newGame();
    const melody = approach(game);
    expect(watchDemo(game)).toEqual(melody.sequence);
    expect(melody.phase).toBe('input');
    expect(melody.sequence).toHaveLength(PUZZLE.melody.length);
    for (let i = 1; i < melody.sequence.length; i += 1) expect(melody.sequence[i]).not.toBe(melody.sequence[i - 1]);
  });

  it('ignores paws on the mat while the tune is still playing', () => {
    const game = newGame();
    const melody = approach(game);
    run(game, PUZZLE.melody.leadIn + 0.1);
    const events = stepOn(game, melody.sequence[1]);
    expect(ofType(events, 'melodyWrong')).toHaveLength(0);
    expect(melody.progress).toBe(0);
  });

  it('is solved by stepping on the pads in the same order', () => {
    const game = newGame();
    const melody = approach(game);
    watchDemo(game);
    const events = melody.sequence.flatMap((index) => stepOn(game, index));
    const played = ofType(events, 'melodyNote').filter((e) => !e.demo);
    expect(played.map((e) => e.progress)).toEqual([1, 2, 3, 4]);
    expect(ofType(events, 'puzzleSolved')[0]).toMatchObject({ id: 'melody', award: { points: PUZZLE.melody.donePoints } });
    expect(melody.solved).toBe(true);
    expect(game.score.total).toBeGreaterThanOrEqual(PUZZLE.melody.donePoints);
  });

  it('plays the tune again after a wrong step', () => {
    const game = newGame();
    const melody = approach(game);
    watchDemo(game);
    stepOn(game, melody.sequence[0]);
    const wrong = (melody.sequence[1] + 1) % melody.pads.length === melody.sequence[1] ? 0 : (melody.sequence[1] + 1) % melody.pads.length;
    const events = stepOn(game, wrong);
    expect(ofType(events, 'melodyWrong')).toHaveLength(1);
    expect(melody.phase).toBe('demo');
    expect(melody.progress).toBe(0);
    place(game, melody.x, U, melody.z + 1.2);
    const replay = run(game, PUZZLE.melody.retryDelay + PUZZLE.melody.noteGap * (PUZZLE.melody.length + 1) + 0.2);
    expect(ofType(replay, 'melodyNote').filter((e) => e.demo).map((e) => e.pad.index)).toEqual(melody.sequence);
    expect(melody.solved).toBe(false);
  });

  it('only counts pads the cat is standing on', () => {
    const game = newGame();
    const { melody } = game.puzzles;
    const [pad] = melody.pads;
    expect(padUnder(melody, { x: pad.x, y: U, z: pad.z, onGround: true })).toBe(0);
    expect(padUnder(melody, { x: pad.x, y: U + 0.6, z: pad.z, onGround: false })).toBeNull();
    expect(padUnder(melody, { x: melody.x, y: U, z: melody.z, onGround: true })).toBeNull();
  });
});

describe('yarn', () => {
  const colliders = buildColliders();
  const world = (player) => ({ player, score: createScore(), stats: { puzzlesSolved: 0 } });
  const still = (x, z) => ({ x, y: U, z, vx: 0, vz: 0, dashX: 0, dashZ: 0, yaw: 0 });

  function inObstacle(yarn) {
    return yarn.obstacles.some((c) => yarn.x > c.x0 && yarn.x < c.x1 && yarn.z > c.z0 && yarn.z < c.z1);
  }

  it('rolls away from a cat that walks into it, then slows to a stop', () => {
    const yarn = createYarn(yarnSpots, colliders);
    const cat = { ...still(yarn.x + 0.2, yarn.z), vx: -2.8 };
    updateYarn(yarn, world(cat), DT, []);
    expect(yarn.vx).toBeLessThan(-2.8);
    const far = still(-13, -3);
    for (let i = 0; i < 6 / DT; i += 1) updateYarn(yarn, world(far), DT, []);
    expect(yarn.x).toBeLessThan(yarnSpots.home.x - 1);
    expect(yarn.vx).toBe(0);
    expect(yarn.vz).toBe(0);
  });

  it('is kicked harder by a pounce than by a walk', () => {
    const walked = createYarn(yarnSpots, colliders);
    const pounced = createYarn(yarnSpots, colliders);
    updateYarn(walked, world({ ...still(walked.x + 0.2, walked.z), vx: -2.8 }), DT, []);
    updateYarn(pounced, world({ ...still(pounced.x + 0.2, pounced.z), dashX: -6.5 }), DT, []);
    expect(Math.abs(pounced.vx)).toBeGreaterThan(Math.abs(walked.vx) + 1);
    expect(Math.hypot(pounced.vx, pounced.vz)).toBeLessThanOrEqual(PUZZLE.yarn.maxSpeed + 1e-9);
  });

  it('is not moved by a cat on the furniture above it', () => {
    const yarn = createYarn(yarnSpots, colliders);
    updateYarn(yarn, world({ ...still(yarn.x, yarn.z), y: U + 0.5, vx: 3 }), DT, []);
    expect(yarn.vx).toBe(0);
  });

  it('stays in the living room and out of the furniture however it is kicked', () => {
    const rng = createRng(21);
    const yarn = createYarn(yarnSpots, colliders);
    const { bounds } = yarnSpots;
    const far = still(-13, -3);
    for (let kick = 0; kick < 60; kick += 1) {
      const angle = rng.range(0, Math.PI * 2);
      yarn.vx = Math.cos(angle) * PUZZLE.yarn.maxSpeed;
      yarn.vz = Math.sin(angle) * PUZZLE.yarn.maxSpeed;
      for (let i = 0; i < 1.5 / DT && !yarn.solved; i += 1) {
        updateYarn(yarn, world(far), DT, []);
        expect(yarn.x).toBeGreaterThanOrEqual(bounds.x0 + PUZZLE.yarn.radius - 1e-9);
        expect(yarn.x).toBeLessThanOrEqual(bounds.x1 - PUZZLE.yarn.radius + 1e-9);
        expect(yarn.z).toBeGreaterThanOrEqual(bounds.z0 + PUZZLE.yarn.radius - 1e-9);
        expect(yarn.z).toBeLessThanOrEqual(bounds.z1 - PUZZLE.yarn.radius + 1e-9);
        expect(inObstacle(yarn)).toBe(false);
      }
      if (yarn.solved) break;
    }
  });

  it('rolls back out after resting against a wall, so it can never be lost', () => {
    const yarn = createYarn(yarnSpots, colliders);
    Object.assign(yarn, { x: yarnSpots.bounds.x1 - 0.1, z: -5 });
    const events = [];
    const far = still(-15, -6);
    for (let i = 0; i < (PUZZLE.yarn.stuckTime + 0.5) / DT; i += 1) updateYarn(yarn, world(far), DT, events);
    expect(ofType(events, 'yarnReset')).toHaveLength(1);
    expect(yarn).toMatchObject({ x: yarnSpots.home.x, z: yarnSpots.home.z });
  });

  it('stays put in the open, where the cat can get behind it', () => {
    const yarn = createYarn(yarnSpots, colliders);
    Object.assign(yarn, { x: -13.2, z: -5.6 });
    const events = [];
    for (let i = 0; i < 6 / DT; i += 1) updateYarn(yarn, world(still(-16, -6.8)), DT, events);
    expect(events).toHaveLength(0);
    expect(yarn).toMatchObject({ x: -13.2, z: -5.6 });
  });

  it('is solved when the ball reaches the basket', () => {
    const game = newGame();
    const { yarn } = game.puzzles;
    Object.assign(yarn, { x: yarn.basket.x + 0.6, z: yarn.basket.z - 0.6, vx: -2, vz: 2 });
    place(game, -13, U, -3);
    const events = run(game, 1.5);
    expect(ofType(events, 'puzzleSolved')[0]).toMatchObject({ id: 'yarn', award: { points: PUZZLE.yarn.donePoints } });
    expect(yarn).toMatchObject({ x: yarn.basket.x, z: yarn.basket.z, solved: true, vx: 0, vz: 0 });
    const total = game.score.total;
    run(game, 1);
    expect(game.score.total).toBe(total);
  });

  it('can be herded from its start to the basket by a cat that only walks', () => {
    const game = newGame();
    const { yarn } = game.puzzles;
    place(game, yarn.x + 0.5, U, yarn.z - 0.5);
    let solved = false;
    for (let i = 0; i < 90 / DT && !solved; i += 1) {
      const { player } = game;
      // Get behind the ball (on the far side from the basket), then walk through it.
      const toBasketX = yarn.basket.x - yarn.x;
      const toBasketZ = yarn.basket.z - yarn.z;
      const length = Math.hypot(toBasketX, toBasketZ) || 1;
      const behind = { x: yarn.x - (toBasketX / length) * 0.35, z: yarn.z - (toBasketZ / length) * 0.35 };
      const lined = Math.hypot(player.x - behind.x, player.z - behind.z) < 0.12;
      const target = lined || Math.hypot(player.x - yarn.x, player.z - yarn.z) < 0.3 ? yarn.basket : behind;
      const yaw = Math.atan2(-(target.x - player.x), -(target.z - player.z));
      const events = updateGame(game, { ...idle, yaw, moveZ: Math.hypot(yarn.vx, yarn.vz) > 0.6 ? 0 : 1 }, DT);
      solved = events.some((e) => e.type === 'puzzleSolved' && e.id === 'yarn');
    }
    expect(solved).toBe(true);
  });
});

describe('solving everything', () => {
  it('pays a one-off bonus for all four puzzles and reports them in the summary', () => {
    const game = newGame();
    const events = [];
    // Dot.
    for (let i = 0; i < dotTrail.length; i += 1) {
      const { dot } = game.puzzles;
      place(game, dot.x + 0.35, dot.y, dot.z);
      events.push(...run(game, 0.6, (frame) => ({ yaw: Math.PI / 2, action: frame === 0 })));
    }
    // Mugs.
    for (const mug of mugOrder(game.puzzles.mugs)) {
      place(game, mug.x, mug.y, mug.z);
      events.push(...run(game, 0.1, tap));
    }
    // Dance mat.
    const { melody } = game.puzzles;
    place(game, melody.x, U, melody.z);
    events.push(...run(game, PUZZLE.melody.leadIn + PUZZLE.melody.noteGap * (PUZZLE.melody.length + 1) + 0.2));
    for (const index of melody.sequence) {
      place(game, melody.x, U, melody.z);
      events.push(...run(game, 0.05));
      place(game, melody.pads[index].x, U, melody.pads[index].z);
      events.push(...run(game, 0.05));
    }
    // Yarn.
    Object.assign(game.puzzles.yarn, { x: game.puzzles.yarn.basket.x + 0.1, z: game.puzzles.yarn.basket.z });
    events.push(...run(game, 0.1));

    expect(ofType(events, 'puzzleSolved').map((e) => e.id).sort()).toEqual(['dot', 'melody', 'mugs', 'yarn']);
    expect(ofType(events, 'allPuzzles')).toHaveLength(1);
    expect(ofType(events, 'allPuzzles')[0].award.points).toBe(PUZZLE.allSolvedBonus);
    expect(summarize(game)).toMatchObject({ puzzlesSolved: 4, puzzlesTotal: 4 });
    expect(ofType(run(game, 2), 'allPuzzles')).toHaveLength(0);
  });
});
