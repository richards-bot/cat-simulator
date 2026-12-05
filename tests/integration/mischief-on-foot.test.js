import { describe, expect, it } from 'vitest';

import { MISCHIEF, PLAYER, SCRATCH, ZOOMIES } from '../../src/game/config.js';
import { createGame } from '../../src/game/game-state.js';
import { actionContext } from '../../src/ui/feedback.js';
import { yawTowards } from '../helpers/bot.js';
import { jumpOnto, pressAction, wait, walkRoute } from '../helpers/game-bot.js';

// Mischief played the way a player has to: from the starting position, with control input only.
const ofType = (events, type) => events.filter((event) => event.type === type);

describe.each([1, 3, 7])('mischief on foot (seed %i)', (seed) => {
  it('jumps on the coffee table in front of the start, eats the sausage, then bats the TV remote off', () => {
    const game = createGame({ seed, rivalDelay: 9999 });
    const remote = game.mischief.items.find((item) => item.id === 'remote');
    // Round to the end of the table and jump on along its length.
    walkRoute(game, [{ x: -4.0, z: -0.2 }, { x: -3.8, z: 0.6 }], { tolerance: 0.06 });
    wait(game, 0.4);
    jumpOnto(game, { x: -3.55, y: 0.42, z: game.player.z });
    wait(game, 0.5);
    // The sausage is right there and comes first; then, without another step, the same button
    // knocks the remote off the end of the table.
    expect(actionContext(game).kind).toBe('eat');
    expect(ofType(pressAction(game, game.player.yaw, 0.6), 'eat')).toHaveLength(1);
    expect(game.player.y).toBeCloseTo(remote.y, 2);
    expect(actionContext(game)).toEqual({ kind: 'knock', target: 'TV remote' });
    const before = game.score.total;
    const events = pressAction(game, yawTowards(game.player, remote));
    expect(ofType(events, 'itemKnocked')).toHaveLength(1);
    expect(game.score.total).toBe(before + MISCHIEF.points);
    expect(remote.down).toBe(true);
    expect(actionContext(game).kind).toBe('pounce');
  });

  it('walks to the cat tree, rakes the post three times and gets the zoomies', () => {
    const game = createGame({ seed, rivalDelay: 9999 });
    const post = game.mischief.posts.find((entry) => entry.id === 'cat-tree');
    walkRoute(game, [{ x: -4.6, z: -3.2 }, { x: -4.6, z: -3.85 }]);
    expect(actionContext(game)).toMatchObject({ kind: 'scratch', target: 'cat-tree post' });
    const before = game.score.total;
    const events = [];
    for (let i = 0; i < SCRATCH.strokes; i += 1) events.push(...pressAction(game, yawTowards(game.player, post)));
    expect(ofType(events, 'scratch')).toHaveLength(SCRATCH.strokes);
    expect(ofType(events, 'zoomies')).toHaveLength(1);
    expect(ofType(events, 'pounce')).toHaveLength(0);
    expect(game.score.total).toBe(before + SCRATCH.points);

    // Zooming: the same walk input now covers ground faster than a sprint can.
    const from = { x: game.player.x, z: game.player.z };
    wait(game, 0.3, { yaw: yawTowards(game.player, { x: -1, z: -3 }) });
    wait(game, 1, { yaw: yawTowards(game.player, { x: -1, z: -3 }), moveZ: 1, sprint: true });
    const covered = Math.hypot(game.player.x - from.x, game.player.z - from.z);
    expect(covered).toBeGreaterThan(PLAYER.sprintSpeed * 1.05);
    expect(Math.hypot(game.player.vx, game.player.vz)).toBeCloseTo(PLAYER.sprintSpeed * ZOOMIES.speedScale, 1);
    expect(ofType(wait(game, ZOOMIES.duration), 'zoomiesEnd')).toHaveLength(1);
  });
});
