import { describe, expect, it } from 'vitest';

import { LITTER } from '../../src/game/config.js';
import { createGame, updateGame } from '../../src/game/game-state.js';
import { createCoach } from '../../src/ui/coach.js';
import { actionContext, describeEvent, describeProgress, describeSummary, promptText } from '../../src/ui/feedback.js';
import { LITTER_BUTTONS, litterContext, tummyChip } from '../../src/ui/feedback-litter.js';
import { DT } from '../helpers/bot.js';
import { IDLE, pressAction, wait } from '../helpers/game-bot.js';

const newGame = () => {
  const game = createGame({ seed: 3, rivalDelay: 9999 });
  game.mice = [];
  return game;
};
const place = (game, { x, y, z }) => Object.assign(game.player, { x, y, z, vx: 0, vy: 0, vz: 0, dashX: 0, dashZ: 0, onGround: true, pounceCooldown: 0 });
const spotOf = (game, id) => game.litter.spots.find((spot) => spot.id === id);
const award = (points) => ({ points, multiplier: 1, combo: 0 });
const tray = { id: 'tray', kind: 'tray', name: 'litter tray', hint: 'in the corner of your living room, by the bookshelf', quip: 'In the tray.' };

describe('the action prompt at a litter spot', () => {
  it('walks through dig, go, going and bury, worded for keys and for thumbs', () => {
    const game = newGame();
    place(game, spotOf(game, 'tray'));
    expect(actionContext(game)).toEqual({ kind: 'dig', target: 'litter tray' });
    expect(promptText(actionContext(game), false)).toBe('Press E to dig in the litter tray');
    expect(promptText(actionContext(game), true)).toBe('Tap 🐾 to dig in the litter tray');

    game.litter.tummy = LITTER.need;
    expect(actionContext(game)).toEqual({ kind: 'go', target: 'litter tray' });
    expect(promptText(actionContext(game), false)).toBe('Press E to do your business in the litter tray');
    expect(promptText(actionContext(game), true)).toBe('Tap 😳 to do your business in the litter tray');

    updateGame(game, { ...IDLE, action: true }, DT);
    expect(actionContext(game)).toMatchObject({ kind: 'going', target: 'litter tray' });
    const lines = new Set();
    for (let i = 0; i < 20 && actionContext(game).kind === 'going'; i += 1) {
      lines.add(promptText(actionContext(game), true));
      wait(game, LITTER.goTime / 12);
    }
    expect([...lines]).toEqual(['😳 A moment, please…', '😳 Do not look at me.', '😳 Concentrating…']);

    expect(actionContext(game)).toEqual({ kind: 'bury', target: 'litter tray', kicks: 0 });
    expect(promptText(actionContext(game), false)).toBe(`Press E to kick litter over it · 0/${LITTER.buryKicks}`);
    pressAction(game);
    expect(promptText(actionContext(game), true)).toBe(`Tap 🐾 to kick litter over it · 1/${LITTER.buryKicks}`);
  });

  it('puts the business in hand ahead of a snack, but a snack ahead of starting', () => {
    const game = newGame();
    const spot = spotOf(game, 'tray');
    const food = game.foods[0];
    Object.assign(food, { x: spot.x + 0.2, y: spot.y, z: spot.z });
    place(game, spot);
    game.litter.tummy = LITTER.need;
    expect(actionContext(game).kind).toBe('eat');
    food.eaten = true;
    pressAction(game, game.player.yaw, 0);
    food.eaten = false;
    expect(actionContext(game).kind).toBe('going');
    wait(game, LITTER.goTime + 0.1);
    expect(actionContext(game).kind).toBe('bury');
  });

  it('says a spot is airing, unless there is a nap to be had there instead', () => {
    const game = newGame();
    const litterTray = spotOf(game, 'tray');
    litterTray.whiff = 10;
    place(game, litterTray);
    expect(actionContext(game)).toEqual({ kind: 'whiffy', target: 'litter tray' });
    expect(promptText(actionContext(game), true)).toBe('😷 The litter tray needs a while to air');

    const planter = spotOf(game, 'planter');
    planter.whiff = 10;
    place(game, planter);
    expect(actionContext(game)).toEqual({ kind: 'nap', target: 'flower planter' });
    // With a full tummy the planter offers both: E for one, Q for the other.
    planter.whiff = 0;
    game.litter.tummy = LITTER.need;
    expect(actionContext(game)).toEqual({ kind: 'go', target: 'flower planter' });
  });

  it('has a touch button face for every litter action', () => {
    expect(LITTER_BUTTONS).toEqual({
      go: { label: 'Go', icon: '😳' },
      going: { label: 'Wait', icon: '😳' },
      bury: { label: 'Bury', icon: '🐾' },
      dig: { label: 'Dig', icon: '🐾' },
    });
  });
});

describe('litter event feedback', () => {
  it('tells the player where to go when nature calls', () => {
    const feedback = describeEvent({ type: 'natureCalls', spot: tray });
    expect(feedback.toast).toBe('😳 Those snacks have settled. Nature calls — try litter tray: in the corner of your living room, by the bookshelf.');
    expect(feedback.popup).toBeUndefined();
  });

  it('scores the finished business and sizes up the effort', () => {
    const modest = describeEvent({ type: 'litterDone', spot: tray, snacks: 2, first: true, award: award(18) });
    expect(modest).toMatchObject({ popup: '+18 ✨ Business concluded · new spot!', tone: 'good', sound: 'relief' });
    expect(modest.toast).toBe('✨ A modest but sincere effort. In the tray.');
    expect(describeEvent({ type: 'litterDone', spot: tray, snacks: 4, first: false, award: award(16) })).toMatchObject({
      popup: '+16 ✨ Business concluded',
      toast: '✨ A personal best. In the tray.',
    });
    expect(describeEvent({ type: 'litterDone', spot: tray, snacks: 7, first: false, award: award(28) }).toast).toContain('Legendary');
  });

  it('counts the kicks, then lets the buried bonus speak for the last one', () => {
    expect(describeEvent({ type: 'litterKick', spot: tray, kicks: 1, total: 3 })).toMatchObject({ popup: '🐾 Kick! 1/3', paws: 'swipe', sound: 'scratch' });
    expect(describeEvent({ type: 'litterKick', spot: tray, kicks: 3, total: 3 }).popup).toBeUndefined();
    expect(describeEvent({ type: 'litterBuried', spot: tray, award: award(6) }).popup).toBe('+6 🧹 Buried like a pro');
  });

  it('has a different remark each time it is left unburied, and always says the spot must air', () => {
    const toasts = [1, 2, 3].map((count) => describeEvent({ type: 'litterLeft', spot: tray, count }).toast);
    expect(new Set(toasts).size).toBe(3);
    for (const toast of toasts) expect(toast).toContain('The litter tray needs a while to air.');
    expect(describeEvent({ type: 'litterLeft', spot: tray, count: 4 }).toast).toBe(toasts[0]);
  });

  it('announces the zoomies, stage fright, the grand tour and a pointless dig', () => {
    expect(describeEvent({ type: 'litterStart', spot: tray })).toMatchObject({ popup: '😳 A moment, please…', sound: 'strain' });
    expect(describeEvent({ type: 'litterZoomies', seconds: 8 })).toMatchObject({ popup: '💨 Poo-phoria!', sound: 'zoom' });
    expect(describeEvent({ type: 'litterZoomies', seconds: 8 }).toast).toBe('💨 Light as a feather: the post-litter zoomies! Extra speed for 8 seconds.');
    expect(describeEvent({ type: 'litterInterrupted', spot: tray })).toMatchObject({ popup: '🙀 Stage fright!', tone: 'bad' });
    expect(describeEvent({ type: 'allLittered', award: award(20) }).popup).toBe('+20 🗺️ Territory thoroughly marked!');

    const hinted = describeEvent({ type: 'litterDig', spot: tray, hint: true, need: 2 });
    expect(hinted.toast).toBe('🐾 You dig a fine hole and have nothing to put in it. Eat 2 more snacks first.');
    expect(describeEvent({ type: 'litterDig', spot: tray, hint: true, need: 1 }).toast).toContain('Eat 1 more snack first.');
    const quiet = describeEvent({ type: 'litterDig', spot: tray, hint: false, need: 2 });
    expect(quiet.toast).toBeUndefined();
    expect(quiet.popup).toMatch(/^🐾 /);
  });

  it('marks only warnings that cannot wait as urgent', () => {
    for (const type of ['rivalEnter', 'fightStart', 'rivalHiss']) expect(describeEvent({ type }).urgent, type).toBe(true);
    expect(describeEvent({ type: 'natureCalls', spot: tray }).urgent).toBeUndefined();
    expect(describeEvent({ type: 'zoomiesEnd' }).urgent).toBeUndefined();
  });
});

describe('the tummy chip, pause notes and end-of-day line', () => {
  it('stays hidden until nature calls, then gets more insistent', () => {
    const game = newGame();
    expect(tummyChip(game)).toBe('');
    game.litter.tummy = LITTER.need - 1;
    expect(tummyChip(game)).toBe('');
    game.litter.tummy = LITTER.need;
    expect(tummyChip(game)).toBe('😳 Nature calls');
    game.litter.tummy = LITTER.bursting;
    expect(tummyChip(game)).toBe('😖 Bursting!');
  });

  it('lists the litter spots on the pause screen only once there is a use for them', () => {
    const game = newGame();
    const before = describeProgress(game).lines;
    expect(before.some((line) => line.includes('Nature calls'))).toBe(false);
    game.litter.tummy = LITTER.need;
    spotOf(game, 'planter').used = true;
    const { lines } = describeProgress(game);
    expect(lines).toHaveLength(before.length + 1);
    expect(lines.at(-1)).toContain('litter tray (in the corner of your living room, by the bookshelf)');
    expect(lines.at(-1)).toContain('flower planter (out in the yard) ✓');
    expect(lines.at(-1)).toContain('Gary’s litter tray (upstairs, in Gary’s bedroom)');
  });

  it('sums up the day at the tray', () => {
    const summary = (litter) => describeSummary({ rank: { emoji: '🐱', title: 'House Cat' }, rivalOutcome: 'none', giftsTotal: 5, target: 600, score: 0, ...litter }).litter;
    expect(summary({})).toBe('You held it in all day. Heroic, and slightly worrying.');
    expect(summary({ litterTrips: 1, litterBuried: 1, litterLeft: 0 })).toBe('You did your business once and buried every last one. A model citizen.');
    expect(summary({ litterTrips: 3, litterBuried: 0, litterLeft: 3 })).toContain('3 times and buried none of it');
    expect(summary({ litterTrips: 3, litterBuried: 2, litterLeft: 1 })).toBe('You did your business 3 times: 2 neatly buried, 1 left for the humans to find.');
  });

  it('counts a dig or a visit as using the action button, for the first-play coach', () => {
    const coach = createCoach();
    const player = { yaw: 0, vx: 3, vz: 0, onGround: true };
    coach.observe(player, [], 1);
    coach.observe({ ...player, yaw: 1 }, [{ type: 'jump' }], 1);
    expect(coach.finished).toBe(false);
    coach.observe({ ...player, yaw: 1 }, [{ type: 'litterDig' }], 0.1);
    expect(coach.finished).toBe(true);
  });
});

describe('an airing spot when the cat needs to go', () => {
  it.each([
    ['tray', 'planter', 'flower planter: out in the yard'],
    ['planter', 'tray', 'litter tray: in the corner of your living room, by the bookshelf'],
    ['gary', 'tray', 'litter tray: in the corner of your living room, by the bookshelf'],
  ])('directs from %s to %s', (current, destination, guidance) => {
    const game = newGame();
    game.litter.tummy = LITTER.need;
    spotOf(game, current).whiff = 10;
    place(game, spotOf(game, current));
    expect(spotOf(game, destination).whiff).toBe(0);
    const context = litterContext({ kind: 'whiffy', spot: spotOf(game, current), elsewhere: spotOf(game, destination) });
    expect(context.elsewhere).toBe(guidance);
    expect(promptText(context, true)).toBe(`😷 Still airing — try ${guidance}`);
    expect(promptText(context, false)).toBe(promptText(context, true));
  });

  it.each([
    ['tray', 'litter tray: in the corner of your living room, by the bookshelf'],
    ['planter', 'flower planter: out in the yard'],
    ['gary', 'Gary’s litter tray: upstairs, in Gary’s bedroom'],
  ])('gives a clear nature-calls location for %s', (id, guidance) => {
    expect(describeEvent({ type: 'natureCalls', spot: spotOf(newGame(), id) }).toast)
      .toBe(`😳 Those snacks have settled. Nature calls — try ${guidance}.`);
  });

  it('directs to Gary when both other spots are airing', () => {
    const game = newGame();
    game.litter.tummy = LITTER.need;
    spotOf(game, 'tray').whiff = 10;
    spotOf(game, 'planter').whiff = 10;
    place(game, spotOf(game, 'tray'));
    expect(promptText(actionContext(game), true)).toBe('😷 Still airing — try Gary’s litter tray: upstairs, in Gary’s bedroom');
  });
});
