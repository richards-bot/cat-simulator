import { RANKS, SCORE } from './config.js';

export function createScore(target = SCORE.target) {
  return { total: 0, target, combo: 0, comboTimer: 0, bestCombo: 0, goalReached: false };
}

export function comboMultiplier(combo) {
  return Math.min(SCORE.comboMaxMultiplier, 1 + SCORE.comboStep * Math.max(0, combo - 1));
}

/**
 * Awards points for a catch or a meal. Chaining awards inside the combo
 * window raises the multiplier; `boost` doubles it (Top Cat swagger).
 */
export function award(score, base, { boost = false } = {}) {
  score.combo = score.comboTimer > 0 ? score.combo + 1 : 1;
  score.comboTimer = SCORE.comboWindow;
  score.bestCombo = Math.max(score.bestCombo, score.combo);
  const multiplier = comboMultiplier(score.combo) * (boost ? SCORE.boostMultiplier : 1);
  const points = Math.round(base * multiplier);
  score.total += points;
  return { points, multiplier, combo: score.combo };
}

/** Fixed bonus that neither uses nor extends the combo. */
export function awardFlat(score, points) {
  score.total += points;
  return { points, multiplier: 1, combo: 0 };
}

/** Removes points (never below zero) and breaks the combo. Returns points lost. */
export function penalize(score, points) {
  const lost = Math.min(score.total, points);
  score.total -= lost;
  score.combo = 0;
  score.comboTimer = 0;
  return lost;
}

export function tickScore(score, dt) {
  if (score.comboTimer <= 0) return;
  score.comboTimer = Math.max(0, score.comboTimer - dt);
  if (score.comboTimer === 0) score.combo = 0;
}

/** Marks the goal as reached the first time the target is hit; returns true on that frame. */
export function checkGoal(score) {
  if (score.goalReached || score.total < score.target) return false;
  score.goalReached = true;
  return true;
}

export function rankFor(total) {
  return RANKS.find((rank) => total >= rank.min);
}
