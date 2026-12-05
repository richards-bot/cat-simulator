import { describe, expect, it } from 'vitest';

import { describeEvent, describeSummary, formatTime, nearestScent, relativeBearing } from '../../src/ui/feedback.js';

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
