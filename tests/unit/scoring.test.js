import { describe, expect, it } from 'vitest';

import { SCORE } from '../../src/game/config.js';
import {
  award,
  awardFlat,
  checkGoal,
  comboMultiplier,
  createScore,
  penalize,
  rankFor,
  tickScore,
} from '../../src/game/scoring.js';

describe('scoring', () => {
  it('awards base points for a first catch', () => {
    const score = createScore();
    expect(award(score, 25)).toEqual({ points: 25, multiplier: 1, combo: 1 });
    expect(score.total).toBe(25);
  });

  it('raises the multiplier for chained awards and caps it', () => {
    const score = createScore();
    const gains = [1, 2, 3, 4, 5, 6, 7].map(() => award(score, 20).points);
    expect(gains).toEqual([20, 25, 30, 35, 40, 40, 40]);
    expect(score.bestCombo).toBe(7);
    expect(comboMultiplier(99)).toBe(SCORE.comboMaxMultiplier);
  });

  it('resets the combo once the window lapses', () => {
    const score = createScore();
    award(score, 10);
    tickScore(score, SCORE.comboWindow + 0.1);
    expect(score.combo).toBe(0);
    expect(award(score, 10).multiplier).toBe(1);
  });

  it('keeps the combo alive inside the window', () => {
    const score = createScore();
    award(score, 10);
    tickScore(score, SCORE.comboWindow - 0.5);
    expect(award(score, 10).combo).toBe(2);
  });

  it('doubles awards while boosted', () => {
    const score = createScore();
    expect(award(score, 25, { boost: true }).points).toBe(50);
  });

  it('flat bonuses ignore and preserve the combo', () => {
    const score = createScore();
    award(score, 10);
    expect(awardFlat(score, 40).points).toBe(40);
    expect(score.combo).toBe(1);
    expect(score.total).toBe(50);
  });

  it('penalties never push the score below zero and break the combo', () => {
    const score = createScore();
    award(score, 10);
    expect(penalize(score, 15)).toBe(10);
    expect(score.total).toBe(0);
    expect(score.combo).toBe(0);
  });

  it('reports the goal exactly once', () => {
    const score = createScore(50);
    award(score, 30);
    expect(checkGoal(score)).toBe(false);
    award(score, 30);
    expect(checkGoal(score)).toBe(true);
    expect(checkGoal(score)).toBe(false);
    expect(score.goalReached).toBe(true);
  });

  it('maps totals to ranks', () => {
    expect(rankFor(0).title).toBe('Sleepy Kitten');
    expect(rankFor(299).title).toBe('Sleepy Kitten');
    expect(rankFor(300).title).toBe('House Cat');
    expect(rankFor(600).title).toBe('Top Cat');
    expect(rankFor(1000).title).toBe('Legendary Mouser');
  });
});
