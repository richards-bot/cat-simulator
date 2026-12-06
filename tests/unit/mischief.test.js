import { describe, expect, it } from 'vitest';

import { MISCHIEF, PLAYER, SCRATCH, ZOOMIES } from '../../src/game/config.js';
import { createGame, summarize, updateGame } from '../../src/game/game-state.js';
import { buildColliders, dotTrail, giftSpots, knockSpots, mugSpots, scratchSpots } from '../../src/game/layout/index.js';
import { mischiefOption } from '../../src/game/mischief.js';
import { IDLE, pressAction, wait } from '../helpers/game-bot.js';

const colliders = buildColliders();
const newGame = () => createGame({ seed: 3, rivalDelay: 9999 });
/** A game with no mice about, for tests that are about posts rather than prey. */
const quietGame = () => {
  const game = newGame();
  game.mice = [];
  return game;
};
const place = (game, x, y, z) => Object.assign(game.player, { x, y, z, vx: 0, vy: 0, vz: 0, dashX: 0, dashZ: 0, onGround: true });
const beside = (game, thing) => place(game, thing.x, thing.y, thing.z);
const ofType = (events, type) => events.filter((event) => event.type === type);

describe('knocking things off', () => {
  it('bats the thing in reach off its ledge for points, once', () => {
    const game = newGame();
    for (const food of game.foods) food.eaten = true;
    const remote = game.mischief.items.find((item) => item.id === 'pepper');
    beside(game, remote);
    expect(mischiefOption(game)).toEqual({ kind: 'knock', item: remote });

    const events = pressAction(game);
    const [knocked] = ofType(events, 'itemKnocked');
    expect(knocked).toMatchObject({ item: remote, count: 1, total: knockSpots.length });
    expect(knocked.award.points).toBe(MISCHIEF.points);
    expect(remote.down).toBe(true);
    expect(game.score.total).toBe(MISCHIEF.points);
    expect(ofType(events, 'pounce')).toHaveLength(0);

    // It is on the floor now: the same press is an ordinary pounce again and pays nothing more.
    place(game, remote.x - 0.3, remote.y, remote.z);
    game.player.pounceCooldown = 0;
    expect(mischiefOption(game)).toBeNull();
    expect(ofType(pressAction(game), 'pounce')).toHaveLength(1);
    expect(game.score.total).toBe(MISCHIEF.points);
    expect(summarize(game)).toMatchObject({ knockedOff: 1, knockTotal: knockSpots.length });
  });

  it('needs the cat standing on the same surface, and close', () => {
    const game = newGame();
    const remote = game.mischief.items.find((item) => item.id === 'remote');
    place(game, remote.x, 0, remote.z + 0.5);
    expect(mischiefOption(game)).toBeNull();
    // Passing its height in mid-jump is not standing beside it.
    place(game, remote.x - 0.2, remote.y + 0.1, remote.z);
    game.player.onGround = false;
    expect(mischiefOption(game)).toBeNull();
    place(game, remote.x - MISCHIEF.reach - 0.05, remote.y, remote.z);
    expect(mischiefOption(game)).toBeNull();
    place(game, remote.x - MISCHIEF.reach + 0.05, remote.y, remote.z);
    expect(mischiefOption(game)?.item).toBe(remote);
  });

  it('picks the nearer of two things in reach', () => {
    const game = newGame();
    const [first, second] = game.mischief.items;
    Object.assign(second, { x: first.x + 0.5, y: first.y, z: first.z });
    place(game, first.x + 0.4, first.y, first.z);
    expect(mischiefOption(game).item).toBe(second);
  });

  it('pays a bonus when the last one goes over', () => {
    const game = newGame();
    const all = [];
    for (const food of game.foods) food.eaten = true;
    for (const item of game.mischief.items) {
      beside(game, item);
      all.push(...pressAction(game));
    }
    expect(ofType(all, 'itemKnocked')).toHaveLength(knockSpots.length);
    const [bonus] = ofType(all, 'allKnocked');
    expect(bonus.award.points).toBe(MISCHIEF.allKnockedBonus);
    // Nothing but the knocks and the bonus scored (hopping between zones pays for exploring, separately).
    const explored = ofType(all, 'zoneEnter').reduce((sum, event) => sum + (event.award?.points ?? 0), 0);
    expect(game.score.total - explored).toBe(knockSpots.length * MISCHIEF.points + MISCHIEF.allKnockedBonus);
  });

  it('lets food in reach be eaten first', () => {
    const game = newGame();
    const remote = game.mischief.items.find((item) => item.id === 'remote');
    const sausage = game.foods.find((food) => food.id === 'sausage');
    place(game, (remote.x + sausage.x) / 2, remote.y, (remote.z + sausage.z) / 2);
    expect(ofType(pressAction(game, game.player.yaw, 0.6), 'eat')).toHaveLength(1);
    expect(remote.down).toBe(false);
    expect(ofType(pressAction(game), 'itemKnocked')).toHaveLength(1);
  });
});

describe('where the knockable things are', () => {
  it.each(knockSpots)('the $name stands on something a cat can stand on, clear of the red dot, the gifts and the mugs', (spot) => {
    const under = colliders.filter((c) => spot.x > c.x0 && spot.x < c.x1 && spot.z > c.z0 && spot.z < c.z1 && Math.abs(c.y1 - spot.y) < 0.011);
    expect(under.length, 'a surface under it').toBeGreaterThan(0);
    // Somewhere within reach on that surface the cat can really stand: put it there and let physics settle.
    const standable = [0, 1, 2, 3, 4, 5, 6, 7].some((i) => {
      const game = newGame();
      const angle = (i * Math.PI) / 4;
      place(game, spot.x + Math.cos(angle) * 0.3, spot.y, spot.z + Math.sin(angle) * 0.3);
      const before = { x: game.player.x, z: game.player.z };
      wait(game, 0.2);
      const { x, y, z } = game.player;
      return Math.hypot(x - before.x, z - before.z) < 0.01 && Math.abs(y - spot.y) < 0.011 && mischiefOption(game)?.item.id === spot.id;
    });
    expect(standable, 'room to stand beside it').toBe(true);
    // The way it falls is off the edge: nothing solid at its height a short way along.
    const over = { x: spot.x + spot.dirX * 0.45, z: spot.z + spot.dirZ * 0.45 };
    const lands = colliders.some((c) => over.x > c.x0 && over.x < c.x1 && over.z > c.z0 && over.z < c.z1 && c.y1 > spot.floorY + 0.05 && c.y0 < spot.y + 0.1);
    expect(lands, 'open air beyond the edge').toBe(false);
    expect(spot.y - spot.floorY).toBeGreaterThan(0.3);
    expect(Math.hypot(spot.dirX, spot.dirZ)).toBe(1);

    // Never where the action button could mean something else too: further from every other
    // action target than the two reaches added together (0.7 + 0.75).
    const others = [...dotTrail, ...giftSpots, ...mugSpots.mugs];
    for (const other of others) {
      const sameHeight = Math.abs(other.y - spot.y) <= MISCHIEF.heightTolerance + 0.5;
      if (sameHeight) expect(Math.hypot(other.x - spot.x, other.z - spot.z), `distance to ${other.id ?? other.where ?? other.color}`).toBeGreaterThan(1.45);
    }
  });

  it('has unique ids and a hint for each', () => {
    expect(new Set(knockSpots.map((spot) => spot.id)).size).toBe(knockSpots.length);
    for (const spot of knockSpots) expect(spot.hint.length).toBeGreaterThan(3);
  });
});

describe('scratching and the zoomies', () => {
  const post = (game, id = 'cat-tree') => game.mischief.posts.find((entry) => entry.id === id);
  const stand = (game, target) => place(game, target.x + 0.4, target.y, target.z);

  it('takes three rakes to finish a post, which pays once and starts the zoomies', () => {
    const game = quietGame();
    const tree = post(game);
    stand(game, tree);
    expect(mischiefOption(game)).toEqual({ kind: 'scratch', post: tree });
    const first = pressAction(game);
    expect(ofType(first, 'scratch')[0]).toMatchObject({ strokes: 1, total: SCRATCH.strokes });
    expect(ofType(first, 'pounce')).toHaveLength(0);
    expect(game.zoomies).toBe(0);
    pressAction(game);
    const last = pressAction(game);
    const [zoomies] = ofType(last, 'zoomies');
    expect(zoomies.award.points).toBe(SCRATCH.points);
    expect(zoomies.seconds).toBe(ZOOMIES.duration);
    expect(game.zoomies).toBeGreaterThan(ZOOMIES.duration - 0.5);
    expect(game.score.total).toBe(SCRATCH.points);
    expect(summarize(game).zoomies).toBe(1);
  });

  it('rests a finished post, so the action is a pounce again until it has recovered, and never pays twice', () => {
    const game = quietGame();
    const tree = post(game);
    stand(game, tree);
    for (let i = 0; i < SCRATCH.strokes; i += 1) pressAction(game);
    expect(mischiefOption(game)).toBeNull();
    const ended = wait(game, ZOOMIES.duration + 0.2);
    expect(ofType(ended, 'zoomiesEnd')).toHaveLength(1);
    expect(game.zoomies).toBe(0);
    // Zoomies are over but the post is still resting.
    expect(tree.cooldown).toBeGreaterThan(0);
    expect(mischiefOption(game)).toBeNull();
    wait(game, SCRATCH.cooldown - ZOOMIES.duration);
    stand(game, tree);
    expect(mischiefOption(game)?.post).toBe(tree);
    let again = [];
    for (let i = 0; i < SCRATCH.strokes; i += 1) again = pressAction(game);
    expect(ofType(again, 'zoomies')[0].award).toBeNull();
    expect(game.score.total).toBe(SCRATCH.points);
  });

  it('makes the cat faster for as long as the zoomies last', () => {
    const topSpeed = (game) => {
      place(game, 0, 0, 3.5);
      wait(game, 1, { moveZ: 1, sprint: true, yaw: Math.PI / 2 });
      return Math.hypot(game.player.vx, game.player.vz);
    };
    const calm = quietGame();
    expect(topSpeed(calm)).toBeCloseTo(PLAYER.sprintSpeed, 1);
    const wild = quietGame();
    wild.zoomies = ZOOMIES.duration;
    expect(topSpeed(wild)).toBeCloseTo(PLAYER.sprintSpeed * ZOOMIES.speedScale, 1);
  });

  it('does not offer a post to a cat in mid-air, on another storey, or already zooming', () => {
    const game = quietGame();
    const tree = post(game);
    stand(game, tree);
    game.player.onGround = false;
    expect(mischiefOption(game)).toBeNull();
    game.player.onGround = true;
    game.player.y = tree.y + 1;
    expect(mischiefOption(game)).toBeNull();
    stand(game, tree);
    game.zoomies = 3;
    expect(mischiefOption(game)).toBeNull();
  });

  it('leaves the action as a pounce during a fight, so a swipe at Biscuit beside the cat tree still lands', () => {
    const game = createGame({ seed: 3, rivalDelay: 0 });
    const tree = post(game);
    stand(game, tree);
    game.mice = [];
    game.rival.state = 'fight';
    expect(mischiefOption(game)).toBeNull();
    // The same goes for anything on a ledge: on the table beside the pepper mill, E still pounces.
    const pepper = game.mischief.items.find((item) => item.id === 'pepper');
    for (const food of game.foods) food.eaten = true;
    place(game, pepper.x, pepper.y, pepper.z);
    expect(mischiefOption(game)).toBeNull();
    stand(game, tree);
    const events = pressAction(game);
    expect(ofType(events, 'pounce')).toHaveLength(1);
    expect(ofType(events, 'scratch')).toHaveLength(0);
    expect(tree.strokes).toBe(0);
  });

  it('leaves the action as a pounce while a mouse is close enough to chase, and offers the post again once it has gone', () => {
    const game = newGame();
    const tree = post(game);
    stand(game, tree);
    const [mouse] = game.mice;
    game.mice = [mouse];
    Object.assign(mouse, { x: tree.x + 0.9, y: 0, z: tree.z + 0.8 });
    expect(mischiefOption(game)).toBeNull();
    Object.assign(mouse, { x: tree.x + SCRATCH.huntRadius + 0.6, z: tree.z });
    expect(mischiefOption(game)?.post).toBe(tree);
    // A mouse on the other storey is no distraction.
    Object.assign(mouse, { x: tree.x + 0.5, y: 3, z: tree.z });
    expect(mischiefOption(game)?.post).toBe(tree);
  });

  it.each(scratchSpots)('the $name can be walked up to: open floor within reach', (spot) => {
    const game = quietGame();
    const reachable = [0, 1, 2, 3, 4, 5, 6, 7].some((i) => {
      const angle = (i * Math.PI) / 4;
      place(game, spot.x + Math.cos(angle) * 0.4, spot.y, spot.z + Math.sin(angle) * 0.4);
      const before = { x: game.player.x, z: game.player.z };
      updateGame(game, { ...IDLE }, 1 / 60);
      const stayed = Math.hypot(game.player.x - before.x, game.player.z - before.z) < 0.01 && Math.abs(game.player.y - spot.y) < 0.06;
      return stayed && mischiefOption(game)?.post.id === spot.id;
    });
    expect(reachable).toBe(true);
  });
});
