import { describe, expect, it } from 'vitest';

import { EXPLORE, PUZZLE, ROUND, UPPER } from '../../src/game/config.js';
import { createGame, summarize, updateGame } from '../../src/game/game-state.js';
import { DT, yawTowards } from '../helpers/bot.js';
import { HALL, IDLE, IN_THROUGH_THE_UPSTAIRS_FLAP, jumpOnto, pressAction, wait, walkRoute } from '../helpers/game-bot.js';

// Every puzzle is played here from the starting cushion with the controls alone: look, walk,
// jump and the action button, through updateGame(). Nothing in this file moves the cat, the
// yarn or a puzzle's state by hand, so a pass means a player can really get there and do it.
const U = UPPER.y;
const ofType = (events, type) => events.filter((e) => e.type === type);
const solvedIds = (events) => ofType(events, 'puzzleSolved').map((e) => e.id);

// Where a cat has to line up before a doorway, a flap or the foot of the stairs on each leg of the dot's trail.
const DOT_APPROACHES = [
  [],
  [{ x: -5.4, z: 0 }],
  [{ x: -6.3, z: 0 }, { x: -8.0, z: 0, y: 0 }],
  [{ x: -9.9, z: 4.7, y: 0 }],
  [{ x: -10.9, z: 4.7, y: 0 }],
];

function chaseTheDot(game) {
  const events = [];
  const { dot } = game.puzzles;
  for (const approach of DOT_APPROACHES) {
    const step = dot.index;
    events.push(...walkRoute(game, [...approach, { x: dot.x, z: dot.z, y: dot.y }], { tolerance: 0.3 }));
    events.push(...pressAction(game, yawTowards(game.player, dot), 0.9));
    expect(dot.solved || dot.index === step + 1, `pounced at dot ${step + 1} and missed`).toBe(true);
  }
  return events;
}

const AISLE_X = -13.0;
const WORKTOP_X = -13.78;

function knockTheMugsOff(game) {
  const puzzle = game.puzzles.mugs;
  const events = walkRoute(game, [HALL(AISLE_X), { x: AISLE_X, z: 0.8, y: U }, { x: AISLE_X, z: 1.5, y: U }]);
  // The order comes from the note the cat has just read, not from the puzzle's insides.
  const [note] = ofType(events, 'noteRead');
  expect(note, 'walked up to the fridge without reading the note').toBeDefined();

  events.push(...walkRoute(game, [{ x: AISLE_X, z: 0.8, y: U }]));
  events.push(...jumpOnto(game, { x: WORKTOP_X, y: U + 0.9, z: 0.8 }));
  for (const mug of note.order) {
    events.push(...walkRoute(game, [{ x: WORKTOP_X, z: mug.z, y: U + 0.9 }], { tolerance: 0.06 }));
    events.push(...pressAction(game, Math.PI / 2, 0.5));
  }
  expect(ofType(events, 'mugWrong')).toHaveLength(0);
  expect(ofType(events, 'mugKnocked').map((e) => e.mug.color)).toEqual(note.order.map((mug) => mug.color));
  expect(puzzle.solved).toBe(true);
  return events;
}

function playTheDanceMat(game) {
  const mat = game.puzzles.melody;
  const centre = { x: mat.x, z: mat.z, y: U };
  const events = walkRoute(game, [{ x: -20.6, z: -1.6, y: U }, centre]);
  // Watch the whole tune from the gap in the middle of the mat, and copy what was shown.
  for (let frame = 0; frame < 30 / DT && !ofType(events, 'melodyReady').length; frame += 1) events.push(...wait(game, DT));
  const shown = ofType(events, 'melodyNote').filter((e) => e.demo).map((e) => e.pad);
  expect(shown).toHaveLength(PUZZLE.melody.length);
  for (const pad of shown) events.push(...walkRoute(game, [{ x: pad.x, z: pad.z, y: U }]));
  expect(ofType(events, 'melodyWrong')).toHaveLength(0);
  expect(mat.solved).toBe(true);
  return events;
}

/**
 * Herds the ball: get behind it on the line to the basket, then walk through it. Steering is
 * decided afresh every frame from where the ball is, as a player's eyes would.
 */
function rollTheYarnHome(game) {
  const yarn = game.puzzles.yarn;
  const events = walkRoute(game, [HALL(-12.8), { x: -12.8, z: -2.9, y: U }]);
  for (let frame = 0; frame < 90 / DT && !yarn.solved; frame += 1) {
    const { player } = game;
    const toBasket = { x: yarn.basket.x - yarn.x, z: yarn.basket.z - yarn.z };
    const length = Math.hypot(toBasket.x, toBasket.z);
    const dir = { x: toBasket.x / length, z: toBasket.z / length };
    const fromCat = { x: yarn.x - player.x, z: yarn.z - player.z };
    const along = fromCat.x * dir.x + fromCat.z * dir.z;
    const across = fromCat.x * -dir.z + fromCat.z * dir.x;
    let target;
    if (along > 0.1 && Math.abs(across) < 0.06) target = yarn.basket;
    else if (along > 0.1) target = { x: yarn.x - dir.x * 0.45, z: yarn.z - dir.z * 0.45 };
    else {
      // On the wrong side of the ball: swing wide round it rather than kick it away.
      const side = across >= 0 ? -1 : 1;
      target = { x: yarn.x - dir.x * 0.2 + -dir.z * side * 0.6, z: yarn.z - dir.z * 0.2 + dir.x * side * 0.6 };
    }
    events.push(...updateGame(game, { ...IDLE, yaw: yawTowards(player, target), moveZ: 1 }, DT));
  }
  expect(yarn.solved, `yarn left at ${yarn.x.toFixed(2)}, ${yarn.z.toFixed(2)}`).toBe(true);
  return events;
}

const hopDownToTheAisle = (game) => walkRoute(game, [{ x: AISLE_X, z: game.player.z }, HALL(AISLE_X)]);
const outOfTheBigBedroom = (game) => walkRoute(game, [{ x: -20.6, z: -1.6, y: U }]);

describe('the puzzles, played on foot from the start of a round', () => {
  it('solves all four in one round with nothing but the controls', () => {
    // An ordinary round with the mice about. Biscuit calls early, while the cat is on the stairs.
    const game = createGame({ seed: 5, rivalDelay: 10 });
    const events = [];

    events.push(...chaseTheDot(game));
    expect(solvedIds(events)).toEqual(['dot']);
    expect(game.zone).toBe('yard');

    events.push(...walkRoute(game, IN_THROUGH_THE_UPSTAIRS_FLAP));
    events.push(...knockTheMugsOff(game));
    expect(solvedIds(events)).toEqual(['dot', 'mugs']);

    events.push(...hopDownToTheAisle(game));
    events.push(...playTheDanceMat(game));
    expect(solvedIds(events)).toEqual(['dot', 'mugs', 'melody']);

    events.push(...outOfTheBigBedroom(game));
    events.push(...rollTheYarnHome(game));
    expect(solvedIds(events)).toEqual(['dot', 'mugs', 'melody', 'yarn']);

    expect(ofType(events, 'allPuzzles')).toHaveLength(1);
    expect(ofType(events, 'allPuzzles')[0].award.points).toBe(PUZZLE.allSolvedBonus);
    expect(summarize(game)).toMatchObject({ puzzlesSolved: 4, puzzlesTotal: 4, zonesVisited: 3 });
    const puzzlePoints =
      5 * PUZZLE.dot.stepPoints + PUZZLE.dot.donePoints + 3 * PUZZLE.mugs.knockPoints + PUZZLE.mugs.donePoints +
      PUZZLE.melody.donePoints + PUZZLE.yarn.donePoints + PUZZLE.allSolvedBonus;
    expect(game.score.total).toBeGreaterThanOrEqual(puzzlePoints + 2 * EXPLORE.zonePoints);
    // There is time left over for snacks, naps and Gary.
    expect(game.elapsed).toBeLessThan(ROUND.duration / 2);
    // Biscuit called while the cat was out and is still waiting; the round was never interrupted.
    expect(ofType(events, 'rivalEnter')).toHaveLength(1);
    expect(ofType(events, 'rivalChoice')).toHaveLength(0);
    expect(game.mode).toBe('playing');
  });

  it.each([1, 2, 3, 7, 11])('finds each puzzle solvable whatever the mug order and the tune (seed %i)', (seed) => {
    const game = createGame({ seed });
    walkRoute(game, [
      { x: -6.2, z: 0, y: 0 },
      { x: -8.0, z: 0, y: 0 },
      { x: -9.9, z: 4.7, y: 0 },
      { x: -10.9, z: 4.7, y: 0 },
      { x: -10.9, z: -1.6, y: U },
      ...IN_THROUGH_THE_UPSTAIRS_FLAP,
    ]);
    knockTheMugsOff(game);
    hopDownToTheAisle(game);
    playTheDanceMat(game);
    outOfTheBigBedroom(game);
    rollTheYarnHome(game);
    expect(summarize(game).puzzlesSolved).toBe(3);
    expect(game.mode).toBe('playing');
  });
});
