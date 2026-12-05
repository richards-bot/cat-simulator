import { PUZZLE } from '../config.js';
import { awardFlat } from '../scoring.js';

const RULES = PUZZLE.mugs;

function shuffled(count, rng) {
  const order = [...Array(count).keys()];
  for (let i = order.length - 1; i > 0; i -= 1) {
    const j = rng.int(i + 1);
    [order[i], order[j]] = [order[j], order[i]];
  }
  return order;
}

/**
 * "Knock it off": three mugs on the worktop must go over the edge in the order written on the
 * humans' note. A wrong mug wobbles back and the others hop back up with it.
 */
export function createMugs(layout, rng) {
  return {
    id: 'mugs',
    mugs: layout.mugs.map((mug, index) => ({ ...mug, index, down: false, paid: false })),
    note: layout.note,
    order: shuffled(layout.mugs.length, rng),
    progress: 0,
    noteRead: false,
    solved: false,
  };
}

/** The colours in the order they have to fall. */
export const mugOrder = (puzzle) => puzzle.order.map((index) => puzzle.mugs[index]);

/** The standing mug within paw's reach, if any. */
export function mugInReach(puzzle, player) {
  if (puzzle.solved) return null;
  let best = null;
  let bestDistance = RULES.reach;
  for (const mug of puzzle.mugs) {
    if (mug.down || Math.abs(mug.y - player.y) > RULES.heightTolerance) continue;
    const distance = Math.hypot(mug.x - player.x, mug.z - player.z);
    if (distance < bestDistance) {
      bestDistance = distance;
      best = mug;
    }
  }
  return best;
}

/** Reading the note is just walking up to the fridge. */
export function updateMugs(puzzle, g, events) {
  if (puzzle.noteRead || puzzle.solved) return;
  const { player } = g;
  const { note } = puzzle;
  const near = Math.hypot(note.x - player.x, note.z - player.z) < RULES.noteRadius && Math.abs(player.y - note.y) < 1.2;
  if (!near) return;
  puzzle.noteRead = true;
  events.push({ type: 'noteRead', order: mugOrder(puzzle) });
}

/** Bats the mug in reach. Returns true when the action was used on a mug. */
export function batMug(puzzle, g, events) {
  const mug = mugInReach(puzzle, g.player);
  if (!mug) return false;
  if (mug.index !== puzzle.order[puzzle.progress]) {
    for (const other of puzzle.mugs) other.down = false;
    puzzle.progress = 0;
    events.push({ type: 'mugWrong', mug, noteRead: puzzle.noteRead });
    return true;
  }
  mug.down = true;
  puzzle.progress += 1;
  // Each mug pays once per round, so knocking the first one off again after a mistake earns nothing.
  const award = mug.paid ? null : awardFlat(g.score, RULES.knockPoints);
  mug.paid = true;
  events.push({ type: 'mugKnocked', mug, progress: puzzle.progress, total: puzzle.mugs.length, award });
  if (puzzle.progress === puzzle.mugs.length) {
    puzzle.solved = true;
    events.push({ type: 'puzzleSolved', id: 'mugs', award: awardFlat(g.score, RULES.donePoints) });
  }
  return true;
}
