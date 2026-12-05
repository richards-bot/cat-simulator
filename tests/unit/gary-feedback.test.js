import { describe, expect, it } from 'vitest';

import { createGame, summarize, updateGame } from '../../src/game/game-state.js';
import { actionContext, describeEvent, describeProgress, describeSummary, promptText, questHint } from '../../src/ui/feedback.js';

const flat = (points) => ({ points, multiplier: 1, combo: 0 });
const sock = { id: 'sock', name: 'odd sock', emoji: '🧦', points: 15, thanks: 'Gary rests his chin on the sock.' };
const place = (game, x, y, z) => Object.assign(game.player, { x, y, z, onGround: true });
const press = (game) => updateGame(game, { moveX: 0, moveZ: 0, yaw: 0, pitch: 0, action: true }, 1 / 60);
const rank = { emoji: '🐱', title: 'House Cat' };

describe('Gary feedback', () => {
  it('introduces Gary as someone to nudge and bring presents to, not to fight', () => {
    const { toast } = describeEvent({ type: 'garyMet' });
    expect(toast).toContain('Gary');
    expect(toast).toMatch(/present/);
    expect(toast).toMatch(/nudge/);
    expect(toast).not.toMatch(/fight!/i);
  });

  it('shows points for the first flop only, and a different quip each time', () => {
    const first = describeEvent({ type: 'garyFlop', count: 1, award: flat(10) });
    expect(first).toMatchObject({ popup: '+10 🙃 Flop! Belly up', tone: 'friend', sound: 'purr' });
    const later = [2, 3, 4].map((count) => describeEvent({ type: 'garyFlop', count, award: null }));
    for (const feedback of later) expect(feedback.popup).toBe('🙃 Flop!');
    expect(new Set([first, ...later].map((f) => f.toast)).size).toBe(4);
    expect(describeEvent({ type: 'garyFlop', count: 40, award: null }).toast).toBeTruthy();
    expect(first.flash).toBeUndefined();
  });

  it('says what was picked up and who it is for', () => {
    const feedback = describeEvent({ type: 'giftPicked', gift: sock });
    expect(feedback.popup).toBe('🧦 Picked up: odd sock');
    expect(feedback.toast).toContain('Gary');
  });

  it('shows the points, the running count and Gary’s opinion when a gift is delivered', () => {
    const feedback = describeEvent({ type: 'giftGiven', gift: sock, award: flat(15), count: 2, total: 5 });
    expect(feedback).toMatchObject({ popup: '+15 🧦 Gift for Gary! 2/5', tone: 'friend', sound: 'purr' });
    expect(feedback.toast).toContain(sock.thanks);
    expect(describeEvent({ type: 'allGifts', award: flat(50) }).popup).toContain('+50');
  });

  it('owns up to a dropped gift', () => {
    expect(describeEvent({ type: 'giftDropped', gift: sock })).toMatchObject({ tone: 'bad', toast: expect.stringContaining('odd sock') });
  });
});

describe('Gary prompts', () => {
  it('walks the action control through pick up, give and nudge, for keys and for touch', () => {
    const game = createGame({ seed: 3 });
    const { gary } = game;
    const gift = gary.gifts.find((g) => g.id === 'duck');

    place(game, gift.x, gift.y, gift.z);
    const pickup = actionContext(game);
    expect(pickup).toEqual({ kind: 'pickup', target: 'rubber duck' });
    expect(promptText(pickup, false)).toBe('Press E to pick up the rubber duck');
    expect(promptText(pickup, true)).toBe('Tap 🎁 to pick up the rubber duck');
    press(game);

    expect(actionContext(game).kind).toBe('pounce');
    place(game, gary.x + 0.5, gary.y, gary.z);
    const give = actionContext(game);
    expect(give).toEqual({ kind: 'give', target: 'rubber duck' });
    expect(promptText(give, false)).toBe('Press E to give Gary the rubber duck');
    expect(promptText(give, true)).toBe('Tap 🎁 to give Gary the rubber duck');
    press(game);

    const nudge = actionContext(game);
    expect(nudge).toEqual({ kind: 'nudge', target: 'Gary' });
    expect(promptText(nudge, false)).toBe('Press E to give Gary a gentle nudge');
    expect(promptText(nudge, true)).toBe('Tap 🐾 to give Gary a gentle nudge');
    press(game);
    expect(actionContext(game).kind).toBe('pounce');
  });

  it('points the quest arrow at Gary while a gift is being carried', () => {
    const game = createGame({ seed: 3 });
    const { gary } = game;
    const gift = gary.gifts.find((g) => g.id === 'feather');
    place(game, gift.x, gift.y, gift.z);
    expect(questHint(game).text).toContain('Red dot');
    press(game);
    const hint = questHint(game);
    expect(hint.target).toBe(gary);
    expect(hint.text).toMatch(/^🎁 Take the pigeon feather to Gary · \d+ m ⬆ upstairs$/);

    place(game, gary.x + 0.5, gary.y, gary.z);
    expect(questHint(game).text).toMatch(/^🎁 Take the pigeon feather to Gary · 1 m$/);
    press(game);
    expect(questHint(game).text).toBe('🎁 Gary has 1/5 presents');
    place(game, 0, 0, 0);
    expect(questHint(game).text).toContain('Red dot');
  });

  it('keeps a line about Gary in the pause notebook until he has everything', () => {
    const game = createGame({ seed: 3 });
    const line = () => describeProgress(game).lines.find((text) => text.startsWith('🎁'));
    expect(line()).toContain('0/5');
    expect(line()).toContain('upstairs bathroom floor');
    for (const gift of game.gary.gifts.slice(0, 4)) gift.state = 'given';
    game.gary.given = 4;
    expect(line()).toContain('4/5');
    expect(line()).not.toContain('upstairs bathroom floor');
    expect(line()).toContain('far end of your kitchen');
    game.gary.gifts[4].state = 'given';
    game.gary.given = 5;
    expect(line()).toBeUndefined();
  });

  it('sums Gary up on the end screen', () => {
    const base = { ...summarize(createGame({ seed: 3 })), rank, rivalOutcome: 'none' };
    const gary = (extra) => describeSummary({ ...base, ...extra }).gary;
    expect(gary({})).toContain('slept through');
    expect(gary({ garyFlops: 1 })).toContain('rolled Gary over once');
    expect(gary({ giftsGiven: 2, garyFlops: 3 })).toContain('2 of 5 presents');
    expect(gary({ giftsGiven: 1 })).toContain('1 of 5 presents');
    expect(gary({ giftsGiven: 5 })).toContain('all 5 presents');
  });
});
