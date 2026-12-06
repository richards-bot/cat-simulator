import { describe, expect, it } from 'vitest';

import { LITTER, PLAYER } from '../../src/game/config.js';
import { createGame } from '../../src/game/game-state.js';
import { actionContext } from '../../src/ui/feedback.js';
import { pressAction, wait, walkRoute } from '../helpers/game-bot.js';

// The litter tray played the way a player has to: from the starting position, with control input only.
const ofType = (events, type) => events.filter((event) => event.type === type);
const THROUGH_THE_KITCHEN_DOOR = [{ x: 0.4, z: -2.6 }, { x: 1.6, z: -2.6 }];
const KIBBLE = [{ x: 1.75, z: -1.0 }];
const BACK_TO_THE_LIVING_ROOM = [{ x: 1.6, z: -2.6 }, { x: 0.4, z: -2.6 }];
const THROUGH_THE_BEDROOM_DOOR = [{ x: 0.4, z: 2.6 }, { x: 1.6, z: 2.6 }];
const MILK = [{ x: 1.6, z: 3.8 }];
const TO_THE_TRAY = [{ x: 1.6, z: 2.6 }, { x: 0.4, z: 2.6 }, { x: 0.2, z: 1.4 }, { x: -1.0, z: -1.6 }, { x: -5.4, z: -3.2 }, { x: -6.4, z: -3.6 }];

describe.each([1, 3, 7])('the litter tray on foot (seed %i)', (seed) => {
  it('eats two snacks off the floor, walks to the tray, does the business, buries it and zooms off', () => {
    const game = createGame({ seed, rivalDelay: 9999 });
    const events = [];
    const tray = game.litter.spots.find((spot) => spot.id === 'tray');

    // On the way out, the tray is there to be dug in, but there is nothing to do yet.
    events.push(...walkRoute(game, [...THROUGH_THE_KITCHEN_DOOR, ...KIBBLE]));
    expect(actionContext(game)).toEqual({ kind: 'eat', target: 'kibble' });
    events.push(...pressAction(game, game.player.yaw, PLAYER.eatDuration + 0.1));
    expect(ofType(events, 'natureCalls')).toHaveLength(0);

    events.push(...walkRoute(game, [...BACK_TO_THE_LIVING_ROOM, ...THROUGH_THE_BEDROOM_DOOR, ...MILK]));
    expect(actionContext(game)).toEqual({ kind: 'eat', target: 'milk' });
    events.push(...pressAction(game, game.player.yaw, PLAYER.eatDuration + 0.1));
    expect(ofType(events, 'eat')).toHaveLength(2);
    expect(ofType(events, 'natureCalls')).toHaveLength(1);
    expect(game.litter.tummy).toBe(2);

    walkRoute(game, TO_THE_TRAY, { tolerance: 0.1 });
    expect(Math.hypot(game.player.x - tray.x, game.player.z - tray.z)).toBeLessThan(LITTER.reach);
    expect(actionContext(game)).toEqual({ kind: 'go', target: 'litter tray' });

    const before = game.score.total;
    const went = [...pressAction(game), ...wait(game, LITTER.goTime + 0.1)];
    expect(ofType(went, 'litterStart')).toHaveLength(1);
    expect(ofType(went, 'litterDone')).toHaveLength(1);
    expect(ofType(went, 'pounce')).toHaveLength(0);
    expect(actionContext(game)).toMatchObject({ kind: 'bury', kicks: 0 });

    const buried = [];
    for (let i = 0; i < LITTER.buryKicks; i += 1) buried.push(...pressAction(game));
    expect(ofType(buried, 'litterBuried')).toHaveLength(1);
    expect(ofType(buried, 'litterZoomies')).toHaveLength(1);
    expect(game.score.total).toBe(before + 2 * LITTER.pointsPerSnack + LITTER.firstUsePoints + LITTER.buryPoints);
    expect(actionContext(game).kind).toBe('dig');

    // Poo-phoria: holding "forward" now covers ground faster than a sprint can.
    const from = { x: game.player.x, z: game.player.z };
    wait(game, 1, { yaw: -Math.PI / 2, moveZ: 1 });
    expect(Math.hypot(game.player.x - from.x, game.player.z - from.z)).toBeGreaterThan(PLAYER.walkSpeed * 1.2 * 0.8);
    expect(game.litter.phase).toBe('idle');
  });
});
