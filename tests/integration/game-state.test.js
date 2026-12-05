import { describe, expect, it } from 'vitest';

import { MOUSE, PLAYER, RIVAL, SCORE } from '../../src/game/config.js';
import { chooseRival, createGame, findEdibleFood, summarize, updateGame } from '../../src/game/game-state.js';

const DT = 1 / 60;
const idle = { moveX: 0, moveZ: 0, yaw: Math.PI, pitch: 0, sprint: false, jump: false, action: false };

function run(game, seconds, inputFor = idle) {
  const events = [];
  const frames = Math.round(seconds / DT);
  for (let i = 0; i < frames; i += 1) {
    const input = typeof inputFor === 'function' ? inputFor(i) : inputFor;
    events.push(...updateGame(game, { ...idle, ...input }, DT));
  }
  return events;
}

const tap = (extra = {}) => (frame) => ({ ...extra, action: frame === 0 });
const ofType = (events, type) => events.filter((e) => e.type === type);
const newGame = (options = {}) => createGame({ seed: 5, rivalDelay: 9999, ...options });

function place(game, x, y, z) {
  Object.assign(game.player, { x, y, z, vx: 0, vy: 0, vz: 0 });
}

/** Parks the rival next to the player, mid-encounter, ready for a decision. */
function startEncounter(game) {
  place(game, -4.5, 0, 0);
  game.rival.delay = 0;
  run(game, 6);
  expect(game.mode).toBe('choice');
}

describe('a new game', () => {
  it('starts in the living room with food, mice and a full clock', () => {
    const game = newGame();
    expect(game.mode).toBe('playing');
    expect(game.foods).toHaveLength(16);
    expect(game.mice).toHaveLength(MOUSE.count + MOUSE.upperCount);
    expect(game.mice.filter((m) => m.level === 'home')).toHaveLength(MOUSE.count);
    expect(game.score.total).toBe(0);
    expect(game.rival.state).toBe('outside');
    expect(game.player.x).toBe(PLAYER.start.x);
  });

  it('is reproducible for a given seed', () => {
    const a = newGame();
    const b = newGame();
    run(a, 5);
    run(b, 5);
    expect(a.mice.map((m) => [m.x, m.z])).toEqual(b.mice.map((m) => [m.x, m.z]));
  });
});

describe('moving', () => {
  it('moves forward along the view direction and strafes sideways', () => {
    const game = newGame();
    run(game, 0.5, { moveZ: 1, yaw: Math.PI });
    expect(game.player.z).toBeGreaterThan(PLAYER.start.z + 0.8);
    expect(game.player.x).toBeCloseTo(PLAYER.start.x, 5);
    const z = game.player.z;
    place(game, -3, 0, -1.6);
    run(game, 0.5, { moveX: 1, yaw: 0 });
    expect(game.player.x).toBeGreaterThan(-3 + 0.8);
    expect(z).toBeGreaterThan(-1);
  });

  it('never exceeds full speed on diagonals', () => {
    const game = newGame();
    run(game, 1, { moveX: 1, moveZ: 1, yaw: 0 });
    expect(Math.hypot(game.player.vx, game.player.vz)).toBeLessThanOrEqual(PLAYER.walkSpeed + 1e-6);
  });

  it('jumps', () => {
    const game = newGame();
    const events = run(game, 0.3, (frame) => ({ jump: frame === 0 }));
    expect(ofType(events, 'jump')).toHaveLength(1);
    expect(game.player.y).toBeGreaterThan(0.5);
  });
});

describe('eating', () => {
  it('eats food within reach, scores it and slows briefly', () => {
    const game = newGame();
    place(game, 1.7, 0, -0.2);
    expect(findEdibleFood(game).id).toBe('kibble');
    const events = run(game, 0.1, tap());
    const [eat] = ofType(events, 'eat');
    expect(eat.food.id).toBe('kibble');
    expect(eat.award.points).toBe(10);
    expect(game.score.total).toBe(10);
    expect(game.stats.foodsEaten).toBe(1);
    expect(game.player.eatTimer).toBeGreaterThan(0);
    expect(findEdibleFood(game)).toBeNull();
  });

  it('cannot eat food on a surface far above', () => {
    const game = newGame();
    place(game, -5.9, 0, -4.4);
    expect(findEdibleFood(game)).toBeNull();
    place(game, -5.9, 1.8, -4.8);
    expect(findEdibleFood(game).id).toBe('tuna');
  });

  it('chains meals into a combo', () => {
    const game = newGame();
    place(game, 1.7, 0, -0.2);
    run(game, 0.6, tap());
    place(game, 1.6, 0, 4.0);
    const events = run(game, 0.1, tap());
    expect(ofType(events, 'eat')[0].award).toMatchObject({ points: 13, combo: 2, multiplier: 1.25 });
  });
});

describe('hunting', () => {
  function mouseAhead(game, gap = 0.9) {
    const mouse = game.mice[0];
    place(game, -2, 0, -2);
    Object.assign(mouse, { x: -2, z: -2 + gap, state: 'wander', path: null, pause: 99 });
    return mouse;
  }

  it('pounces forward when there is nothing to eat', () => {
    const game = newGame();
    place(game, -2, 0, -2);
    game.mice = [];
    const events = run(game, 0.4, tap());
    expect(ofType(events, 'pounce')).toHaveLength(1);
    expect(game.player.z).toBeGreaterThan(-2 + 0.8);
  });

  it('respects the pounce cooldown', () => {
    const game = newGame();
    game.mice = [];
    const events = run(game, 0.5, { action: true });
    expect(ofType(events, 'pounce')).toHaveLength(1);
  });

  it('catches a mouse by pouncing on it', () => {
    const game = newGame();
    const mouse = mouseAhead(game);
    const events = run(game, 0.5, tap());
    const [caught] = ofType(events, 'catch');
    expect(caught.mouse).toBe(mouse);
    expect(caught.aerial).toBe(false);
    expect(game.score.total).toBe(MOUSE.points);
    expect(game.stats.miceCaught).toBe(1);
    expect(game.mice).not.toContain(mouse);
  });

  it('does not catch a mouse just by walking into it', () => {
    const game = newGame();
    mouseAhead(game, 0.3);
    run(game, 0.2, { moveZ: 1 });
    expect(game.stats.miceCaught).toBe(0);
  });

  it('gives an ambush bonus for pouncing down from furniture', () => {
    const game = newGame();
    const mouse = game.mice[0];
    place(game, 4, 0.75, -1.6);
    game.foods = [];
    Object.assign(mouse, { x: 4, z: -0.6, state: 'wander', path: null, pause: 99 });
    const events = run(game, 0.8, tap());
    const [caught] = ofType(events, 'catch');
    expect(caught.aerial).toBe(true);
    expect(caught.award.points).toBe(MOUSE.points + MOUSE.aerialBonus);
  });

  it('sends a replacement mouse out of a hole after a while', () => {
    const game = newGame();
    mouseAhead(game);
    run(game, 0.5, tap());
    expect(game.mice).toHaveLength(MOUSE.count + MOUSE.upperCount - 1);
    place(game, 6, 1.9, -4.6);
    const events = run(game, MOUSE.respawnMax + 0.5);
    expect(ofType(events, 'mouseSpawn')).toHaveLength(1);
    expect(game.mice.filter((m) => m.level === 'home')).toHaveLength(MOUSE.count);
  });
});

describe('objective and round end', () => {
  it('announces the goal once when the target score is reached', () => {
    const game = newGame();
    game.score.total = SCORE.target - 5;
    place(game, 1.7, 0, -0.2);
    const events = run(game, 1, tap());
    expect(ofType(events, 'goalReached')).toHaveLength(1);
    expect(game.score.goalReached).toBe(true);
  });

  it('counts down the last seconds and ends the round with a summary', () => {
    const game = newGame({ duration: 3 });
    const events = run(game, 3.2);
    expect(ofType(events, 'tick').map((e) => e.seconds)).toEqual([2, 1]);
    const [over] = ofType(events, 'gameOver');
    expect(over.summary).toMatchObject({ score: 0, goalReached: false, foodsTotal: 16, rivalOutcome: 'none' });
    expect(over.summary.rank.title).toBe('Sleepy Kitten');
    expect(game.mode).toBe('over');
    expect(run(game, 1, { moveZ: 1 })).toHaveLength(0);
  });
});

describe('the cat-flap encounter', () => {
  it('pauses the game for an explicit choice when the rival arrives', () => {
    const game = newGame({ rivalDelay: 1 });
    place(game, -4.5, 0, 0);
    const events = run(game, 8);
    expect(ofType(events, 'rivalEnter')).toHaveLength(1);
    expect(ofType(events, 'rivalChoice')).toHaveLength(1);
    expect(game.mode).toBe('choice');
    const remaining = game.remaining;
    run(game, 2, { moveZ: 1 });
    expect(game.remaining).toBe(remaining);
    expect(chooseRival(game, 'befriend')).toHaveLength(1);
    expect(chooseRival(game, 'fight')).toHaveLength(0);
  });

  it('ignores a choice when no encounter is pending', () => {
    const game = newGame();
    expect(chooseRival(game, 'fight')).toEqual([]);
    expect(game.rival.state).toBe('outside');
  });

  describe('befriending', () => {
    it('awards a bonus and gains a hunting partner', () => {
      const game = newGame();
      startEncounter(game);
      const [event] = chooseRival(game, 'befriend');
      expect(event).toMatchObject({ type: 'befriended', award: { points: RIVAL.befriendPoints } });
      expect(game.mode).toBe('playing');
      expect(game.rival.state).toBe('friend');
      expect(game.score.total).toBe(RIVAL.befriendPoints);

      place(game, 6, 1.9, -4.6);
      const events = run(game, 25);
      const catches = ofType(events, 'friendCatch');
      expect(catches.length).toBeGreaterThanOrEqual(1);
      expect(game.stats.friendCatches).toBe(catches.length);
      expect(game.score.total).toBe(RIVAL.befriendPoints + catches.length * RIVAL.friendCatchPoints);
      expect(summarize(game).rivalOutcome).toBe('friend');
      expect(ofType(events, 'playerHit')).toHaveLength(0);
    });
  });

  describe('fighting', () => {
    function beginFight(game) {
      startEncounter(game);
      expect(chooseRival(game, 'fight')).toEqual([{ type: 'fightStart' }]);
      expect(game.rival.state).toBe('fight');
    }

    function pounceOnRival(game) {
      const r = game.rival;
      r.phase = 'recover';
      r.phaseTimer = 0;
      place(game, r.x, 0, r.z - 0.6);
      game.player.pounceCooldown = 0;
      game.player.invuln = 5;
      return run(game, 0.3, tap({ yaw: Math.PI }));
    }

    it('costs points and a knock-back when the rival lands a hit', () => {
      const game = newGame();
      game.score.total = 50;
      beginFight(game);
      game.mice = [];
      const events = run(game, 8);
      const hits = ofType(events, 'playerHit');
      expect(hits.length).toBeGreaterThanOrEqual(1);
      expect(hits[0].lost).toBe(RIVAL.hitPenalty);
      expect(game.stats.hitsTaken).toBe(hits.length);
      expect(game.score.total).toBe(50 - hits.length * RIVAL.hitPenalty);
    });

    it('is won with three pounces: bonus, boost and the rival leaves by the flap', () => {
      const game = newGame();
      beginFight(game);
      game.mice = [];
      const first = pounceOnRival(game);
      expect(ofType(first, 'rivalHit')[0]).toMatchObject({ hp: 2, award: { points: RIVAL.hitPoints } });
      game.rival.phase = 'recover';
      pounceOnRival(game);
      const last = pounceOnRival(game);
      expect(ofType(last, 'fightWon')[0].award.points).toBe(RIVAL.winPoints);
      expect(game.score.total).toBe(3 * RIVAL.hitPoints + RIVAL.winPoints);
      expect(game.boost).toBeGreaterThan(RIVAL.boostDuration - 1);
      expect(summarize(game).rivalOutcome).toBe('fightWon');

      place(game, 5, 0, 3);
      const after = run(game, 8);
      expect(ofType(after, 'rivalGone')).toHaveLength(1);
      expect(game.rival.state).toBe('gone');
    });

    it('doubles catch and food points while the victory boost lasts, then ends', () => {
      const game = newGame();
      game.boost = 1;
      place(game, 1.7, 0, -0.2);
      const events = run(game, 1.2, tap());
      expect(ofType(events, 'eat')[0].award.points).toBe(20);
      expect(ofType(events, 'boostEnd')).toHaveLength(1);
      expect(game.boost).toBe(0);
    });

    it('is lost on timeout: the rival steals the best remaining food', () => {
      const game = newGame();
      beginFight(game);
      game.mice = [];
      place(game, 6.6, 1.75, -4.4);
      const events = run(game, RIVAL.fightTimeout + 1);
      const [lost] = ofType(events, 'fightLost');
      expect(lost.food.id).toBe('tuna');
      expect(game.foods.find((f) => f.id === 'tuna')).toMatchObject({ eaten: true, stolen: true });
      expect(game.stats.foodsEaten).toBeLessThanOrEqual(1);
      expect(summarize(game).rivalOutcome).toBe('fightLost');
      expect(game.boost).toBe(0);
    });
  });
});
