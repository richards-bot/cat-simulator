import { PUZZLE } from '../config.js';
import { awardFlat } from '../scoring.js';

const RULES = PUZZLE.dot;

/** The red dot: a laser pointer left on. Pounce on it and it skips to the next place on its trail. */
export function createDot(trail) {
  return { id: 'dot', trail, index: 0, solved: false, ...trail[0] };
}

export function updateDot(dot, g, events) {
  const p = g.player;
  if (dot.solved || p.pounceTimer <= 0) return;
  const reached =
    Math.hypot(dot.x - p.x, dot.z - p.z) < RULES.radius && Math.abs(dot.y - p.y) < RULES.heightTolerance;
  if (!reached) return;
  const caughtAt = { x: dot.x, y: dot.y, z: dot.z };
  dot.index += 1;
  const award = awardFlat(g.score, RULES.stepPoints);
  if (dot.index >= dot.trail.length) {
    dot.solved = true;
    events.push({ type: 'dotCaught', ...caughtAt, step: dot.index, total: dot.trail.length, award, next: null });
    events.push({ type: 'puzzleSolved', id: 'dot', award: awardFlat(g.score, RULES.donePoints) });
    return;
  }
  Object.assign(dot, dot.trail[dot.index]);
  events.push({ type: 'dotCaught', ...caughtAt, step: dot.index, total: dot.trail.length, award, next: dot.trail[dot.index] });
}
