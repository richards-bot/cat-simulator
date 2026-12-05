import { PUZZLE } from '../config.js';
import { dotTrail, melodySpots, mugSpots, yarnSpots } from '../layout/index.js';
import { awardFlat } from '../scoring.js';
import { createDot, updateDot } from './dot.js';
import { createMelody, updateMelody } from './melody.js';
import { batMug, createMugs, updateMugs } from './mugs.js';
import { createYarn, updateYarn } from './yarn.js';

export const PUZZLE_IDS = ['dot', 'mugs', 'melody', 'yarn'];

/** The four cat puzzles. `rng` decides the mug order and the tune, so a seed fixes both. */
export function createPuzzles(rng, colliders) {
  return {
    dot: createDot(dotTrail),
    mugs: createMugs(mugSpots, rng),
    melody: createMelody(melodySpots, rng),
    yarn: createYarn(yarnSpots, colliders),
  };
}

/** Counts newly solved puzzles and adds the bonus for clearing all of them. */
function tally(g, fresh, events) {
  for (const event of fresh) {
    events.push(event);
    if (event.type !== 'puzzleSolved') continue;
    g.stats.puzzlesSolved += 1;
    event.count = g.stats.puzzlesSolved;
    event.total = PUZZLE_IDS.length;
    if (g.stats.puzzlesSolved === PUZZLE_IDS.length) {
      events.push({ type: 'allPuzzles', award: awardFlat(g.score, PUZZLE.allSolvedBonus) });
    }
  }
}

export function updatePuzzles(g, dt, events) {
  const fresh = [];
  const { dot, mugs, melody, yarn } = g.puzzles;
  updateDot(dot, g, fresh);
  updateMugs(mugs, g, fresh);
  updateMelody(melody, g, dt, fresh);
  updateYarn(yarn, g, dt, fresh);
  tally(g, fresh, events);
}

/** Lets a puzzle use the action button before it becomes a pounce. Returns true if it did. */
export function puzzleAction(g, events) {
  const fresh = [];
  const used = batMug(g.puzzles.mugs, g, fresh);
  tally(g, fresh, events);
  return used;
}
