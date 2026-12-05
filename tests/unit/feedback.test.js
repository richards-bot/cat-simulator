import { describe, expect, it } from 'vitest';

import { createGame, updateGame } from '../../src/game/game-state.js';
import { PUZZLE_IDS } from '../../src/game/puzzles/index.js';
import {
  actionContext,
  describeEvent,
  describeProgress,
  describeSummary,
  formatTime,
  nearestScent,
  promptText,
  questHint,
  relativeBearing,
} from '../../src/ui/feedback.js';

const award = (points, multiplier = 1) => ({ points, multiplier, combo: 1 });
const food = { id: 'fish', name: 'Fish', emoji: '🐟', points: 30 };

describe('event feedback', () => {
  it('shows points, food and combo multiplier for a meal', () => {
    expect(describeEvent({ type: 'eat', food, award: award(45, 1.5) })).toMatchObject({
      popup: '+45 🐟 Fish ×1.5',
      tone: 'good',
      sound: 'eat',
    });
    expect(describeEvent({ type: 'eat', food, award: award(30) }).popup).toBe('+30 🐟 Fish');
  });

  it('distinguishes an ambush from a normal catch', () => {
    expect(describeEvent({ type: 'catch', aerial: true, award: award(35) }).popup).toContain('Ambush!');
    expect(describeEvent({ type: 'catch', aerial: false, award: award(25) }).popup).toContain('Gotcha!');
  });

  it('gives the two rival branches different feedback', () => {
    const friend = describeEvent({ type: 'befriended', award: award(40) });
    const fight = describeEvent({ type: 'fightStart' });
    expect(friend.toast).toContain('friend');
    expect(friend.sound).toBe('purr');
    expect(fight.toast).toContain('Fight');
    expect(fight.sound).toBe('hiss');
  });

  it('flags hits on the player as bad news', () => {
    expect(describeEvent({ type: 'playerHit', lost: 15 })).toMatchObject({ popup: '−15 Ouch!', tone: 'bad', flash: true });
    expect(describeEvent({ type: 'playerHit', lost: 0 }).popup).toBe('Ouch!');
  });

  it('counts down the rival health on each swipe', () => {
    expect(describeEvent({ type: 'rivalHit', hp: 2, award: award(20) }).popup).toBe('+20 💥 Swipe! 2 to go');
    expect(describeEvent({ type: 'rivalHit', hp: 0, award: award(20) }).popup).toBe('+20 💥 Swipe!');
  });

  it('names the stolen food when a fight is lost', () => {
    expect(describeEvent({ type: 'fightLost', food }).toast).toContain('fish');
    expect(describeEvent({ type: 'fightLost', food: null }).toast).toContain('bored');
  });

  it('only thuds on heavy landings and ignores unknown events', () => {
    expect(describeEvent({ type: 'land', impact: 5 }).sound).toBe('land');
    expect(describeEvent({ type: 'land', impact: 2 })).toEqual({});
    expect(describeEvent({ type: 'mystery' })).toEqual({});
  });

  it('has feedback for every other event the game emits', () => {
    const events = [
      { type: 'jump' },
      { type: 'pounce' },
      { type: 'mouseAlert' },
      { type: 'rivalEnter' },
      { type: 'rivalChoice' },
      { type: 'rivalHiss' },
      { type: 'rivalLunge' },
      { type: 'rivalGone' },
      { type: 'boostEnd' },
      { type: 'goalReached' },
      { type: 'tick' },
      { type: 'fightWon', award: award(100) },
      { type: 'friendCatch', award: award(10) },
    ];
    for (const event of events) expect(Object.keys(describeEvent(event)).length, event.type).toBeGreaterThan(0);
  });
});

describe('formatting', () => {
  it('formats the clock as m:ss, rounding up', () => {
    expect(formatTime(210)).toBe('3:30');
    expect(formatTime(59.2)).toBe('1:00');
    expect(formatTime(9.01)).toBe('0:10');
    expect(formatTime(-1)).toBe('0:00');
  });

  it('summarises each rival outcome differently', () => {
    const base = { score: 320, target: 300, goalReached: true, rank: { emoji: '😼', title: 'Top Cat' }, friendCatches: 1, hitsTaken: 0 };
    const lines = ['friend', 'fightWon', 'fightLost', 'fighting', 'none'].map(
      (rivalOutcome) => describeSummary({ ...base, rivalOutcome }).rival,
    );
    expect(new Set(lines).size).toBe(5);
    expect(lines[0]).toContain('1 mouse');
    expect(lines[1]).toContain('without a scratch');
    expect(describeSummary({ ...base, rivalOutcome: 'friend', friendCatches: 3 }).rival).toContain('3 mice');
    expect(describeSummary({ ...base, rivalOutcome: 'fightWon', hitsTaken: 1 }).rival).toContain('1 scratch');
    expect(describeSummary({ ...base, rivalOutcome: 'fightWon', hitsTaken: 2 }).rival).toContain('2 scratches');
  });

  it('reports the goal result and rank', () => {
    const rank = { emoji: '🐱', title: 'House Cat' };
    const won = describeSummary({ score: 300, target: 300, goalReached: true, rank, rivalOutcome: 'none' });
    const lost = describeSummary({ score: 180, target: 300, goalReached: false, rank, rivalOutcome: 'none' });
    expect(won.verdict).toContain('reached');
    expect(lost.verdict).toContain('120 points short');
    expect(lost.rank).toBe('🐱 House Cat');
    expect(won.heading).not.toBe(lost.heading);
  });
});

describe('tracking', () => {
  const player = { x: 0, y: 0, z: 0, yaw: 0 };

  it('measures bearings relative to the view direction', () => {
    expect(relativeBearing(player, { x: 0, z: -5 })).toBeCloseTo(0);
    expect(relativeBearing(player, { x: 5, z: 0 })).toBeCloseTo(Math.PI / 2);
    expect(relativeBearing(player, { x: -5, z: 0 })).toBeCloseTo(-Math.PI / 2);
    expect(Math.abs(relativeBearing(player, { x: 0, z: 5 }))).toBeCloseTo(Math.PI);
    expect(relativeBearing({ ...player, yaw: Math.PI }, { x: 0, z: 5 })).toBeCloseTo(0);
  });

  it('finds the nearest uneaten food and whether it is above or below', () => {
    const foods = [
      { id: 'a', x: 1, y: 0, z: 0, eaten: true },
      { id: 'b', x: 2, y: 0.9, z: 0, eaten: false },
      { id: 'c', x: 0, y: 0, z: -6, eaten: false },
    ];
    const scent = nearestScent({ player, foods });
    expect(scent.food.id).toBe('b');
    expect(scent.level).toBe('up');
    expect(nearestScent({ player: { ...player, y: 1.8 }, foods }).level).toBe('down');
    expect(nearestScent({ player: { ...player, x: 0, z: -5 }, foods }).level).toBe('level');
    expect(nearestScent({ player, foods: [foods[0]] })).toBeNull();
  });
});

describe('expansion feedback', () => {
  const points = (n) => ({ points: n, multiplier: 1, combo: 1 });
  const spot = { id: 'sink', name: 'kitchen sink', emoji: '🚰' };

  it('rewards new territory once and keeps quiet on later visits', () => {
    const first = describeEvent({ type: 'zoneEnter', zone: 'upper', first: true, award: points(15) });
    expect(first.popup).toBe('+15 🧭 New territory!');
    expect(first.toast).toContain('upstairs flat');
    const again = describeEvent({ type: 'zoneEnter', zone: 'upper', first: false, award: null });
    expect(again.popup).toBeUndefined();
    expect(again.toast).toBeUndefined();
    expect(describeEvent({ type: 'zoneEnter', zone: 'yard', first: false, award: null }).sound).toBe('birds');
    expect(describeEvent({ type: 'flapPass', flap: 'home', direction: 'out' }).sound).toBe('flap');
  });

  it('tells a scoring nap from a repeat and from an ordinary doze', () => {
    expect(describeEvent({ type: 'spotFound', spot, award: points(5) }).popup).toBe('+5 🚰 Found: kitchen sink');
    const scored = describeEvent({ type: 'napDone', spot, repeat: false, award: points(40), count: 2, total: 13 });
    expect(scored.popup).toBe('+40 💤 Napped: kitchen sink');
    expect(scored.toast).toContain('2 of 13');
    const repeat = describeEvent({ type: 'napDone', spot, repeat: true, award: null });
    expect(repeat.popup).toBeUndefined();
    expect(repeat.toast).toContain('already napped in the kitchen sink');
    expect(describeEvent({ type: 'napDone', spot: null, repeat: false, award: null }).toast).toContain('nothing special');
    expect(describeEvent({ type: 'napInterrupted' }).tone).toBe('bad');
    expect(describeEvent({ type: 'napStart' }).sound).toBe('snooze');
    expect(describeEvent({ type: 'allNapped', award: points(100) }).popup).toContain('+100');
  });

  it('gives every puzzle step its own clear message', () => {
    const next = { where: 'out in the yard' };
    const caught = describeEvent({ type: 'dotCaught', step: 2, total: 5, award: points(10), next });
    expect(caught.popup).toBe('+10 🔴 Got it! 2/5');
    expect(caught.toast).toContain('out in the yard');
    expect(describeEvent({ type: 'dotCaught', step: 5, total: 5, award: points(10), next: null }).toast).toBeUndefined();

    const mugs = [
      { color: 'red', emoji: '🔴' },
      { color: 'blue', emoji: '🔵' },
    ];
    expect(describeEvent({ type: 'noteRead', order: mugs }).toast).toContain('🔴 red → 🔵 blue');
    const mug = { emoji: '☕', color: 'red' };
    expect(describeEvent({ type: 'mugKnocked', mug, progress: 1, total: 3, award: points(10) }).popup).toBe('+10 ☕ Crash! 1/3');
    expect(describeEvent({ type: 'mugKnocked', mug, progress: 1, total: 3, award: null }).popup).toBe('☕ Crash! 1/3');
    expect(describeEvent({ type: 'mugWrong', noteRead: true }).toast).toContain('order on the note');
    expect(describeEvent({ type: 'mugWrong', noteRead: false }).toast).toContain('Is there a note');

    expect(describeEvent({ type: 'melodyNote', pad: { index: 2 } }).sound).toBe('note2');
    expect(describeEvent({ type: 'melodyReady' }).toast).toContain('Your turn');
    expect(describeEvent({ type: 'melodyWrong' }).tone).toBe('bad');
    expect(describeEvent({ type: 'yarnReset' }).toast).toContain('yarn');

    for (const id of PUZZLE_IDS) {
      const solved = describeEvent({ type: 'puzzleSolved', id, award: points(90), count: 1, total: 4 });
      expect(solved.popup).toMatch(/^\+90 🧩 .+ solved! 1\/4$/);
      expect(solved.toast).toBeTruthy();
    }
    expect(describeEvent({ type: 'allPuzzles', award: points(100) }).popup).toContain('Every puzzle solved');
  });
});

describe('action prompt', () => {
  const place = (game, x, y, z) => Object.assign(game.player, { x, y, z, vx: 0, vy: 0, vz: 0, onGround: true });

  it('offers to pounce by default, with no prompt text', () => {
    const game = createGame({ seed: 3 });
    place(game, 0, 0, 3.5);
    const context = actionContext(game);
    expect(context.kind).toBe('pounce');
    expect(promptText(context, false)).toBe('');
  });

  it('offers to eat food in reach, worded for keys or for touch', () => {
    const game = createGame({ seed: 3 });
    const food = game.foods[0];
    place(game, food.x, food.y, food.z + 0.3);
    game.player.yaw = 0;
    const context = actionContext(game);
    expect(context).toEqual({ kind: 'eat', target: food.name.toLowerCase() });
    expect(promptText(context, false)).toBe(`Press E to eat the ${food.name.toLowerCase()}`);
    expect(promptText(context, true)).toContain('Tap 🍽️');
  });

  it('offers a nap in an unusual spot until it has been slept in, then counts the nap down', () => {
    const game = createGame({ seed: 3 });
    const spot = game.naps.spots.find((s) => s.id === 'doormat');
    place(game, spot.x, spot.y, spot.z);
    const context = actionContext(game);
    expect(context).toEqual({ kind: 'nap', target: spot.name });
    expect(promptText(context, false)).toBe(`Press Q to nap in the ${spot.name}`);
    expect(promptText(context, true)).toBe(`Tap 💤 to nap in the ${spot.name}`);

    updateGame(game, { moveX: 0, moveZ: 0, yaw: 0, pitch: 0, nap: true }, 1 / 60);
    const napping = actionContext(game);
    expect(napping.kind).toBe('napping');
    expect(promptText(napping, false)).toMatch(/^💤 Napping… \d$/);

    for (let i = 0; i < 60 * 4; i += 1) updateGame(game, { moveX: 0, moveZ: 0, yaw: 0, pitch: 0 }, 1 / 60);
    expect(spot.napped).toBe(true);
    expect(actionContext(game).kind).toBe('pounce');
  });

  it('offers to bat a mug the cat is standing next to', () => {
    const game = createGame({ seed: 3 });
    const mug = game.puzzles.mugs.mugs[0];
    place(game, mug.x, mug.y, mug.z - 0.1);
    const context = actionContext(game);
    expect(context).toEqual({ kind: 'bat', target: `${mug.color} mug` });
    expect(promptText(context, true)).toContain('Tap 🐾 to bat');
    expect(promptText(context, false)).toContain('Press E to bat');
  });
});

describe('mischief feedback', () => {
  const place = (game, x, y, z) => Object.assign(game.player, { x, y, z, vx: 0, vy: 0, vz: 0, onGround: true });
  const points = (value) => ({ points: value, multiplier: 1 });

  it('offers to knock a thing off, worded for keys or for touch, and labels the button', () => {
    const game = createGame({ seed: 3 });
    const pepper = game.mischief.items.find((item) => item.id === 'pepper');
    for (const food of game.foods) food.eaten = true;
    place(game, pepper.x, pepper.y, pepper.z);
    const context = actionContext(game);
    expect(context).toEqual({ kind: 'knock', target: 'pepper mill' });
    expect(promptText(context, false)).toBe('Press E to knock the pepper mill off');
    expect(promptText(context, true)).toBe('Tap 🐾 to knock the pepper mill off');
  });

  it('offers to scratch a post and shows how far along the cat is', () => {
    const game = createGame({ seed: 3 });
    const tree = game.mischief.posts[0];
    place(game, tree.x + 0.4, tree.y, tree.z);
    expect(promptText(actionContext(game), false)).toBe('Press E to scratch the cat-tree post · 0/3');
    tree.strokes = 2;
    expect(promptText(actionContext(game), true)).toBe('Tap 🐾 to scratch the cat-tree post · 2/3');
  });

  it('celebrates each crash, counts them, and explains the idea on the first', () => {
    const item = { name: 'TV remote', emoji: '📺' };
    const first = describeEvent({ type: 'itemKnocked', item, award: points(10), count: 1, total: 9 });
    expect(first.popup).toBe('+10 📺 Knocked off: TV remote 1/9');
    expect(first.toast).toContain('8 more things are sitting too near an edge');
    expect(first.sound).toBe('smash');
    const second = describeEvent({ type: 'itemKnocked', item, award: points(10), count: 2, total: 9 });
    expect(second.toast).not.toContain('more things');
    expect(second.toast.length).toBeGreaterThan(5);
    expect(describeEvent({ type: 'allKnocked', award: points(40) }).popup).toBe('+40 😼 Nothing left on a ledge!');
  });

  it('counts the rakes and announces the zoomies, paid or not', () => {
    expect(describeEvent({ type: 'scratch', strokes: 1, total: 3 }).popup).toBe('🐾 Scratch! 1/3');
    expect(describeEvent({ type: 'scratch', strokes: 3, total: 3 }).popup).toBeUndefined();
    expect(describeEvent({ type: 'scratch', strokes: 3, total: 3 }).sound).toBe('scratch');
    const post = { name: 'fence post' };
    const paid = describeEvent({ type: 'zoomies', post, award: points(15), seconds: 10 });
    expect(paid.popup).toBe('+15 💨 Zoomies!');
    expect(paid.toast).toContain('fence post');
    expect(paid.toast).toContain('10 seconds');
    expect(describeEvent({ type: 'zoomies', post, award: null, seconds: 10 }).popup).toBe('💨 Zoomies!');
    expect(describeEvent({ type: 'zoomiesEnd' }).toast).toContain('zoomies have passed');
  });
});

describe('quest line and pause notebook', () => {
  const place = (game, x, y, z) => Object.assign(game.player, { x, y, z });

  it('points at the red dot from anywhere, saying which storey it is on', () => {
    const game = createGame({ seed: 3 });
    const { dot } = game.puzzles;
    const hint = questHint(game);
    expect(hint.target).toBe(dot);
    expect(hint.text).toMatch(/^🔴 Red dot · \d+ m$/);
    place(game, -20, 3, 4);
    expect(questHint(game).text).toContain('downstairs');
    dot.y = 3;
    place(game, 0, 0, 0);
    expect(questHint(game).text).toContain('upstairs');
    // With the dot caught the line moves on to mischief, and only falls silent when that is done too.
    dot.solved = true;
    const next = questHint(game);
    expect(next.text).toMatch(/^🏺 Knock off the TV remote · \d+ m$/);
    expect(next.target).toBe(game.mischief.items[0]);
    place(game, -15, 3, -1.6);
    expect(questHint(game).text).toMatch(/^🏺 Knock off the snow globe · \d m$/);
    place(game, -15, 0, -1.6);
    expect(questHint(game).text).toMatch(/^🏺 Knock off the snow globe · \d m ⬆ upstairs$/);
    place(game, 0, 0, 0);
    game.mischief.items.find((item) => item.id === 'remote').down = true;
    expect(questHint(game).text).not.toContain('TV remote');
    for (const item of game.mischief.items) item.down = true;
    expect(questHint(game)).toBeNull();
  });

  it('names the puzzle the cat is standing at', () => {
    const game = createGame({ seed: 3 });
    const { mugs, melody, yarn } = game.puzzles;
    place(game, mugs.mugs[1].x, 3, mugs.mugs[1].z + 0.6);
    expect(questHint(game).text).toContain('note on the fridge');
    mugs.noteRead = true;
    expect(questHint(game).text).toMatch(/^☕ Knock off (\S+ \w+ → ){2}\S+ \w+ · 0\/3$/);

    place(game, melody.x, melody.y, melody.z);
    expect(questHint(game).text).toBe('🎹 Watch the mat…');
    melody.phase = 'input';
    melody.progress = 1;
    expect(questHint(game).text).toBe('🎹 Copy the tune ●○○○');

    place(game, yarn.x + 0.5, yarn.y, yarn.z);
    expect(questHint(game)).toEqual({ text: '🧶 Roll the yarn into the basket', target: yarn });
  });

  it('lists what is left on the pause screen and drops lines as things get done', () => {
    const game = createGame({ seed: 3 });
    const fresh = describeProgress(game);
    expect(fresh.heading).toBe('🧩 0/4 puzzles · 💤 0/13 naps');
    expect(fresh.lines).toHaveLength(8);
    expect(fresh.lines[4]).toContain('13 nap spots still to find');
    expect(fresh.lines[6]).toContain('(0/9 knocked off)');
    expect(fresh.lines[6]).toContain('📺 TV remote (coffee table)');
    expect(fresh.lines[7]).toContain('cat-tree post (your living room)');

    const { dot, mugs, melody, yarn } = game.puzzles;
    dot.solved = true;
    melody.solved = true;
    yarn.solved = true;
    mugs.noteRead = true;
    game.naps.spots.forEach((spot, i) => {
      spot.found = i > 0;
      spot.napped = i > 1;
    });
    for (const item of game.mischief.items) item.down = item.id !== 'globe';
    game.mischief.knocked = 8;
    for (const post of game.mischief.posts) post.paid = post.id !== 'fence';
    const later = describeProgress(game);
    expect(later.lines).toHaveLength(6);
    expect(later.lines[4]).toContain('(8/9 knocked off): 🔮 snow globe (upstairs coffee table).');
    expect(later.lines[5]).toContain('fence post (north end of the yard).');
    for (const item of game.mischief.items) item.down = true;
    for (const post of game.mischief.posts) post.paid = true;
    expect(describeProgress(game).lines).toHaveLength(4);
    expect(later.lines[0]).toContain('in the order');
    expect(later.lines[1]).toBe(`💤 Found but not slept in: ${game.naps.spots[1].name}.`);
    expect(later.lines[2]).toContain('1 nap spot still to find');
  });
});
