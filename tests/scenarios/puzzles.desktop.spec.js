import { expect, test } from '@playwright/test';

import { creepTo, openGame, play, progress, snapshot, steerByKeyboard, turnToFace, walkRouteByKeyboard } from './helpers.js';

// The puzzles upstairs, reached and solved the way a player has to: from the Play button, on foot,
// with keyboard and mouse only. Nothing here moves the cat through the debug hook; the hook is
// only read. (The red dot has its own on-foot scenario in expedition.spec.js.)
const UPSTAIRS = 3;
const WORKTOP = UPSTAIRS + 0.9;
const hall = (x) => ({ x, z: -1.6, y: UPSTAIRS });
const AISLE_X = -13.0;
const WORKTOP_X = -13.78;

const TO_THE_UPSTAIRS_FLAT = [
  { x: -5.4, z: 0 },
  { x: -6.3, z: 0 },
  { x: -8.0, z: 0, y: 0 },
  { x: -9.9, z: 4.7, y: 0 },
  { x: -10.9, z: 4.7, y: 0 },
  { x: -10.9, z: -1.6, y: UPSTAIRS },
  { x: -12.6, z: -1.6, y: UPSTAIRS },
];

const cat = async (page) => (await snapshot(page)).player;

async function knockTheMugsOff(page) {
  // Up the galley to the fridge: the note on its door gives the order.
  await walkRouteByKeyboard(page, [hall(AISLE_X), { x: AISLE_X, z: 0.8, y: UPSTAIRS }, { x: AISLE_X, z: 1.5, y: UPSTAIRS }]);
  const note = page.locator('.toast', { hasText: 'Note on the fridge' });
  await expect(note).toBeVisible();
  const order = (await note.textContent()).match(/red|blue|yellow/g);
  expect([...order].sort()).toEqual(['blue', 'red', 'yellow']);

  // Back to the middle of the worktop, face it, and jump up.
  await creepTo(page, { x: AISLE_X, z: 0.8 });
  await turnToFace(page, { x: WORKTOP_X - 1, z: (await cat(page)).z });
  await page.keyboard.down('KeyW');
  await page.keyboard.press('Space');
  await page.waitForFunction((x) => window.__catSim.game.player.x < x, WORKTOP_X + 0.1);
  await page.keyboard.up('KeyW');
  await page.waitForFunction(() => window.__catSim.game.player.onGround);
  expect((await cat(page)).y).toBeCloseTo(WORKTOP, 1);

  // Sidle along the worktop to each mug in turn; the prompt says which one is under the paw.
  const mugs = await page.evaluate(() => window.__catSim.game.puzzles.mugs.mugs.map(({ color, z }) => ({ color, z })));
  for (const [i, color] of order.entries()) {
    await creepTo(page, { x: WORKTOP_X, z: mugs.find((mug) => mug.color === color).z });
    expect((await cat(page)).y).toBeCloseTo(WORKTOP, 1);
    await expect(page.locator('#prompt')).toHaveText(`Press E to bat the ${color} mug`);
    await page.keyboard.press('KeyE');
    await expect(page.locator('.popup', { hasText: `Crash! ${i + 1}/3` })).toBeVisible();
  }
  await expect(page.locator('.popup', { hasText: 'solved! 1/4' })).toBeVisible();

  // Hop down into the aisle and walk back out to the hallway.
  await walkRouteByKeyboard(page, [{ x: AISLE_X, z: (await cat(page)).z }, hall(AISLE_X)]);
}

const matState = (page) =>
  page.evaluate(() => {
    const { phase, progress: steps, solved } = window.__catSim.game.puzzles.melody;
    return { phase, steps, solved };
  });

async function playTheDanceMat(page) {
  const mat = await page.evaluate(() => {
    const { x, z, pads, sequence } = window.__catSim.game.puzzles.melody;
    return { x, z, sequence: [...sequence], pads: pads.map((pad) => ({ x: pad.x, z: pad.z })) };
  });
  const centre = { x: mat.x, z: mat.z };
  await walkRouteByKeyboard(page, [hall(-18.7), { x: -20.6, z: -1.6, y: UPSTAIRS }]);

  // The "solved" popup is brief and the cat is still settling on the last pad when it appears, so
  // watch for it from now rather than look for it afterwards.
  const solvedPopup = expect(page.locator('.popup', { hasText: 'solved! 2/4' }))
    .toBeVisible({ timeout: 240_000 })
    .then(() => null, (error) => error);

  // A misstep makes the mat play its tune again, exactly as it would for a player; start over then.
  for (let attempt = 1; attempt <= 3 && !(await matState(page)).solved; attempt += 1) {
    // The middle of the mat is a gap between the four pads: stand there and watch the tune.
    await creepTo(page, centre);
    await page.waitForFunction(() => {
      const { phase, progress: steps } = window.__catSim.game.puzzles.melody;
      return phase === 'input' && steps === 0;
    }, null, { timeout: 30_000 });
    let previous = null;
    for (const [i, padIndex] of mat.sequence.entries()) {
      // Straight across to the pad next door; back through the middle for the one diagonally opposite.
      if (previous !== null && previous + padIndex === 3) await creepTo(page, centre, 0.08);
      await creepTo(page, mat.pads[padIndex], 0.12);
      previous = padIndex;
      const { steps, solved } = await matState(page);
      if (!solved && steps !== i + 1) break;
      if (i < 3) await expect(page.locator('#quest')).toContainText(`${'●'.repeat(i + 1)}${'○'.repeat(3 - i)}`);
    }
  }
  expect((await matState(page)).solved).toBe(true);
  expect(await solvedPopup, 'the "solved! 2/4" popup never showed').toBeNull();
}

/**
 * Where to head to herd the yarn: get behind the ball on its line to the basket, then walk
 * through it. Runs in the page on every look, because the ball moves. Null once it is home.
 */
function yarnAim() {
  const { player, puzzles } = window.__catSim.game;
  const { yarn } = puzzles;
  if (yarn.solved) return null;
  const gapX = yarn.basket.x - yarn.x;
  const gapZ = yarn.basket.z - yarn.z;
  const length = Math.hypot(gapX, gapZ);
  const dirX = gapX / length;
  const dirZ = gapZ / length;
  const along = (yarn.x - player.x) * dirX + (yarn.z - player.z) * dirZ;
  const across = (yarn.x - player.x) * -dirZ + (yarn.z - player.z) * dirX;
  if (along > 0.1 && Math.abs(across) < 0.06) return { x: yarn.basket.x, z: yarn.basket.z };
  if (along > 0.1) return { x: yarn.x - dirX * 0.45, z: yarn.z - dirZ * 0.45 };
  // On the wrong side of the ball: swing wide round it rather than kick it away.
  const side = across >= 0 ? -1 : 1;
  return { x: yarn.x - dirX * 0.2 - dirZ * side * 0.6, z: yarn.z - dirZ * 0.2 + dirX * side * 0.6 };
}

async function rollTheYarnHome(page) {
  await walkRouteByKeyboard(page, [{ x: -20.6, z: -1.6, y: UPSTAIRS }, hall(-12.8), { x: -12.8, z: -2.9, y: UPSTAIRS }]);
  await expect(page.locator('#quest')).toContainText('Roll the yarn into the basket');
  await steerByKeyboard(page, yarnAim, { timeout: 150_000 });
  await expect(page.locator('.popup', { hasText: 'solved! 3/4' })).toBeVisible();
}

test.describe('desktop: puzzles, on foot from the start', () => {
  test('walks upstairs and solves the mugs, the dance mat and the yarn with keyboard and mouse alone', async ({ page }) => {
    test.setTimeout(600_000);
    // An ordinary round: Biscuit comes calling at the usual time, while the cat is upstairs.
    const errors = await openGame(page);
    await play(page);

    await walkRouteByKeyboard(page, TO_THE_UPSTAIRS_FLAT);
    expect((await progress(page)).zone).toBe('upper');
    await expect(page.locator('#puzzle-count')).toHaveText('0/4');

    await knockTheMugsOff(page);
    await expect(page.locator('#puzzle-count')).toHaveText('1/4');
    await playTheDanceMat(page);
    await expect(page.locator('#puzzle-count')).toHaveText('2/4');
    await rollTheYarnHome(page);
    await expect(page.locator('#puzzle-count')).toHaveText('3/4');

    const done = await progress(page);
    expect(done.stats.puzzlesSolved).toBe(3);
    expect(done.visited).toEqual({ home: true, yard: true, upper: true });
    // 3 mugs + their bonus, the tune, the yarn, and two new territories.
    expect(done.score).toBeGreaterThanOrEqual(3 * 10 + 60 + 100 + 90 + 15 + 15);
    // Nothing interrupted the round: Biscuit has no way to put his question to a cat upstairs.
    const end = await snapshot(page);
    expect(end.state).toBe('playing');
    expect(['outside', 'entering', 'waiting']).toContain(end.rival.state);
    await expect(page.locator('#screen-choice')).toBeHidden();
    expect(errors).toEqual([]);
  });
});
