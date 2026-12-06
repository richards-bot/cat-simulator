import { expect, test } from '@playwright/test';

import { flapPeaks, openGame, play, progress, snapshot, teleport, waitForChoice, walkRouteByKeyboard, watchFlaps } from './helpers.js';

const UPSTAIRS = 3;
const HALL_Z = -1.6;

/** Where the red dot is right now. */
const dotPosition = (page) =>
  page.evaluate(() => {
    const { x, y, z, index } = window.__catSim.game.puzzles.dot;
    return { x, y, z, index };
  });

test.describe('desktop: out of the cat flap and upstairs, on foot', () => {
  test('follows the red dot out of the flap, up the outside stairs and into the upstairs flat, then walks home', async ({ page }) => {
    test.setTimeout(300_000);
    const errors = await openGame(page);
    await play(page);
    await watchFlaps(page);
    await expect(page.locator('#quest')).toContainText('Red dot');

    // The dot's five stops lead from the living room to the neighbours' landing. Each leg is
    // walked with the keyboard; the waypoints only keep the cat lined up with flap and stairs.
    const legs = [
      [],
      [{ x: -5.4, z: 0 }],
      [{ x: -6.3, z: 0 }, { x: -8.0, z: 0, y: 0 }],
      [{ x: -9.9, z: 4.7, y: 0 }],
      // Catching the dot is a pounce, which can carry the cat away from the stairs: line up again.
      [{ x: -10.9, z: 4.7, y: 0 }],
    ];
    for (let step = 1; step <= 5; step += 1) {
      const dot = await dotPosition(page);
      expect(dot.index).toBe(step - 1);
      await walkRouteByKeyboard(page, [...legs[step - 1], { x: dot.x, z: dot.z, y: dot.y }]);
      await page.keyboard.press('KeyE');
      await expect(page.locator('.popup', { hasText: `Got it! ${step}/5` })).toBeVisible();
    }
    await expect(page.locator('.popup', { hasText: 'Red dot solved! 1/4' })).toBeVisible();
    await expect(page.locator('#puzzle-count')).toHaveText('1/4');
    await expect(page.locator('#quest')).toBeHidden();

    const landing = await progress(page);
    expect(landing.zone).toBe('yard');
    // The last pounce is a little hop; once it lands the cat is still on the landing, a storey up.
    await page.waitForFunction(() => window.__catSim.game.player.onGround);
    expect((await snapshot(page)).player.y).toBeCloseTo(UPSTAIRS, 1);

    // In through the neighbours' cat flap.
    await walkRouteByKeyboard(page, [{ x: -12.6, z: HALL_Z, y: UPSTAIRS }]);
    const upstairs = await progress(page);
    expect(upstairs.zone).toBe('upper');
    expect(upstairs.visited).toEqual({ home: true, yard: true, upper: true });
    // 5 pounces + the solve bonus + two new territories, before any combo multiplier.
    expect(upstairs.score).toBeGreaterThanOrEqual(5 * 10 + 40 + 15 + 15);
    await expect(page.locator('.toast').last()).toContainText('upstairs flat');

    // And all the way home again.
    await walkRouteByKeyboard(page, [
      { x: -10.9, z: HALL_Z, y: UPSTAIRS },
      { x: -10.9, z: 4.7, y: 0 },
      { x: -9.9, z: 4.7, y: 0 },
      { x: -8.0, z: 0, y: 0 },
      { x: -6.0, z: 0, y: 0 },
      { x: -3.0, z: -1.6, y: 0 },
    ]);
    const home = await progress(page);
    expect(home.zone).toBe('home');
    expect(home.score).toBe(upstairs.score);
    const peaks = await flapPeaks(page);
    expect(peaks.home).toBeGreaterThan(0.3);
    expect(peaks.upper).toBeGreaterThan(0.3);
    expect(errors).toEqual([]);
  });

  test('the cat cannot walk through the walls beside either cat flap', async ({ page }) => {
    await openGame(page);
    await play(page);
    // Aim at the back door half a metre to the side of the flap and push.
    await teleport(page, -6.2, 0, 0.9, Math.PI / 2);
    await page.keyboard.down('KeyW');
    await page.waitForFunction(() => window.__catSim.game.elapsed > 1.5);
    await page.keyboard.up('KeyW');
    const blocked = await snapshot(page);
    expect(blocked.player.x).toBeGreaterThan(-7);
    expect((await progress(page)).zone).toBe('home');
  });
});

test.describe('desktop: Biscuit calls while the cat is out', () => {
  test('he waits by the flap instead of asking a cat in the yard, then asks face to face when it walks back in', async ({ page }) => {
    test.setTimeout(180_000);
    const RIVAL_DELAY = 12;
    const FORCE_CHOICE_TIME = 18;
    const errors = await openGame(page, `seed=3&quality=low&rival=${RIVAL_DELAY}`);
    await play(page);

    // Out through the flap, on foot, before he arrives.
    await walkRouteByKeyboard(page, [{ x: -5.4, z: 0 }, { x: -6.3, z: 0 }, { x: -8.0, z: 0, y: 0 }, { x: -9.0, z: 1.4, y: 0 }]);
    const out = await snapshot(page);
    expect((await progress(page)).zone).toBe('yard');
    expect(out.rival.state).toBe('outside');

    // Software WebGL can run below 10 fps, so the frame-time cap slows game time.
    // Advance the real simulation in normal steps, stopping on any premature choice.
    await page.evaluate((target) => {
      const sim = window.__catSim;
      sim.advance(Math.max(0, target - sim.game.elapsed));
    }, RIVAL_DELAY + FORCE_CHOICE_TIME + 12);
    expect(await page.evaluate(() => window.__catSim.game.elapsed)).toBeGreaterThanOrEqual(RIVAL_DELAY + FORCE_CHOICE_TIME + 12 - 0.001);
    const waiting = await snapshot(page);
    expect(waiting.state).toBe('playing');
    expect(waiting.rival.state).toBe('waiting');
    expect(Math.hypot(waiting.rival.x + 6.1, waiting.rival.z)).toBeLessThan(0.3);
    expect(waiting.stats.rivalOutcome).toBe('none');
    await expect(page.locator('#screen-choice')).toBeHidden();
    await expect(page.locator('#rival-tracker')).toContainText('Biscuit');

    // Walk back in: the question comes the moment the two cats are in the same room.
    await walkRouteByKeyboard(page, [{ x: -8.0, z: 0, y: 0 }, { x: -6.0, z: 0 }, { x: -3.0, z: -1.6 }], { until: () => window.__catSim.state === 'choice' });
    await waitForChoice(page);
    const met = await snapshot(page);
    expect((await progress(page)).zone).toBe('home');
    expect(Math.hypot(met.rival.x - met.player.x, met.rival.z - met.player.z)).toBeLessThan(2);

    // Choosing to fight starts it here and now, with the whole clock still to run.
    await page.keyboard.press('KeyF');
    await page.waitForFunction(() => window.__catSim.state === 'playing');
    const fight = await page.evaluate(() => {
      const { rival, player } = window.__catSim.game;
      return { state: rival.state, timer: rival.fightTimer, gap: Math.hypot(rival.x - player.x, rival.z - player.z) };
    });
    expect(fight.state).toBe('fight');
    expect(fight.timer).toBeGreaterThan(43);
    expect(fight.gap).toBeLessThan(3);
    expect(errors).toEqual([]);
  });
});

test.describe('desktop: the upstairs flat', () => {
  test('every room is reached through its doorway, and the stairs go down to a front door that stays shut', async ({ page }) => {
    test.setTimeout(300_000);
    const errors = await openGame(page);
    await play(page);
    await teleport(page, -12.4, UPSTAIRS, HALL_Z, Math.PI / 2);
    const hall = (x) => ({ x, z: HALL_Z, y: UPSTAIRS });

    await walkRouteByKeyboard(page, [
      // Galley kitchen: first on the left.
      hall(-13),
      { x: -13, z: 0.9, y: UPSTAIRS },
      hall(-13),
      // Living room: the open door on the right.
      { x: -12.8, z: -2.9, y: UPSTAIRS },
      { x: -13.4, z: -5.2, y: UPSTAIRS },
      { x: -12.8, z: -2.9, y: UPSTAIRS },
      hall(-12.8),
      // Bathroom, then the bedroom opposite the stairs.
      hall(-15.3),
      { x: -15.0, z: 0.5, y: UPSTAIRS },
      hall(-15.3),
      hall(-18.7),
      { x: -18.3, z: 0.8, y: UPSTAIRS },
      hall(-18.7),
      // The big bedroom at the end of the corridor.
      { x: -20.6, z: HALL_Z, y: UPSTAIRS },
      { x: -21.8, z: -0.4, y: UPSTAIRS },
      { x: -20.6, z: HALL_Z, y: UPSTAIRS },
      hall(-18.72),
      // Down the inside stairs to the doormat.
      { x: -18.72, z: -7.2, y: 0 },
    ]);
    await expect(page.locator('.popup', { hasText: 'Found: doormat' })).toBeVisible();

    // The front door is closed: pushing at it gets the cat nowhere.
    await page.keyboard.down('KeyW');
    await page.waitForTimeout(600);
    await page.keyboard.up('KeyW');
    const atDoor = await snapshot(page);
    expect(atDoor.player.z).toBeGreaterThan(-7.6);
    expect(atDoor.player.y).toBeCloseTo(0, 1);

    await walkRouteByKeyboard(page, [hall(-18.72)]);
    expect((await progress(page)).zone).toBe('upper');
    expect(errors).toEqual([]);
  });

  test('jumps onto the L-shaped sofa and eats the crisps left on it', async ({ page }) => {
    await openGame(page);
    await play(page);
    await teleport(page, -14.55, UPSTAIRS, -3.75, Math.PI);
    // Forward and jump; let go once over the seat so the cat lands on it rather than the backrest.
    await page.keyboard.down('KeyW');
    await page.keyboard.press('Space');
    await page.waitForFunction(() => window.__catSim.game.player.z > -3.25);
    await page.keyboard.up('KeyW');
    await page.waitForFunction(() => {
      const { player } = window.__catSim.game;
      return player.onGround && player.y >= 3.4;
    });
    await expect(page.locator('#prompt')).toHaveText('Press E to eat the crisps');
    await page.keyboard.press('KeyE');
    await expect(page.locator('.popup', { hasText: 'Crisps' })).toBeVisible();
    await expect(page.locator('#food-count')).toHaveText('1/16');
  });
});

test.describe('desktop: naps', () => {
  test('Q naps in an unusual spot for points once; a second nap there pays nothing', async ({ page }) => {
    await openGame(page);
    await play(page);
    await expect(page.locator('#nap-count')).toHaveText('0/13');
    await teleport(page, -0.9, 0.3, 4.4, 0);
    await expect(page.locator('.popup', { hasText: '+5 📦 Found: cardboard box' })).toBeVisible();
    await expect(page.locator('#prompt')).toHaveText('Press Q to nap in the cardboard box');

    await page.keyboard.press('KeyQ');
    await expect(page.locator('#hud')).toHaveClass(/is-napping/);
    await expect(page.locator('.popup', { hasText: '+20 💤 Napped: cardboard box' })).toBeVisible({ timeout: 20_000 });
    await expect(page.locator('#nap-count')).toHaveText('1/13');
    await expect(page.locator('#score')).toHaveText('25');
    await expect(page.locator('#prompt')).toBeHidden();

    await page.keyboard.press('KeyQ');
    await expect(page.locator('.toast').last()).toContainText('already napped in the cardboard box', { timeout: 20_000 });
    await expect(page.locator('#score')).toHaveText('25');
    await expect(page.locator('#nap-count')).toHaveText('1/13');
  });

  test('moving cuts a nap short, and an ordinary patch of floor scores nothing', async ({ page }) => {
    await openGame(page);
    await play(page);
    await teleport(page, -0.9, 0.3, 4.4, 0);
    await expect(page.locator('#prompt')).toContainText('Press Q');
    await page.keyboard.press('KeyQ');
    await expect(page.locator('#hud')).toHaveClass(/is-napping/);
    await page.keyboard.down('KeyW');
    await expect(page.locator('.popup', { hasText: 'Nap cut short' })).toBeVisible();
    await page.keyboard.up('KeyW');
    await expect(page.locator('#hud')).not.toHaveClass(/is-napping/);
    await expect(page.locator('#nap-count')).toHaveText('0/13');

    await teleport(page, 0, 0, 3.4, 0);
    const before = (await progress(page)).score;
    await page.keyboard.press('KeyQ');
    await expect(page.locator('.toast').last()).toContainText('nothing special', { timeout: 20_000 });
    expect((await progress(page)).score).toBe(before);
  });
});

test.describe('desktop: puzzles', () => {
  test('mugs: a wrong mug resets with a hint, the fridge note gives the order, and the right order solves it', async ({ page }) => {
    await openGame(page);
    await play(page);
    const standBy = (mug) => teleport(page, -13.72, UPSTAIRS + 0.9, mug.z, Math.PI / 2);
    const mugs = await page.evaluate(() => window.__catSim.game.puzzles.mugs.mugs.map(({ color, z }) => ({ color, z })));

    // Read the note by walking up to the fridge; the toast spells out the order.
    await teleport(page, -13.0, UPSTAIRS, 1.6, 0);
    const note = page.locator('.toast', { hasText: 'Note on the fridge' });
    await expect(note).toBeVisible();
    const order = (await note.textContent()).match(/red|blue|yellow/g);
    expect([...order].sort()).toEqual(['blue', 'red', 'yellow']);
    await expect(page.locator('#quest')).toContainText('Knock off');

    // Deliberately start with the mug that should go last.
    await standBy(mugs.find((mug) => mug.color === order[2]));
    await expect(page.locator('#prompt')).toHaveText(`Press E to bat the ${order[2]} mug`);
    await page.keyboard.press('KeyE');
    await expect(page.locator('.popup', { hasText: 'Wrong mug!' })).toBeVisible();
    await expect(page.locator('.toast', { hasText: 'Check the order on the note' })).toBeVisible();
    await expect(page.locator('#puzzle-count')).toHaveText('0/4');

    for (const [i, color] of order.entries()) {
      await standBy(mugs.find((mug) => mug.color === color));
      await expect(page.locator('#prompt')).toHaveText(`Press E to bat the ${color} mug`);
      await page.keyboard.press('KeyE');
      await expect(page.locator('.popup', { hasText: `Crash! ${i + 1}/3` })).toBeVisible();
    }
    await expect(page.locator('.popup', { hasText: 'solved! 1/4' })).toBeVisible();
    await expect(page.locator('#puzzle-count')).toHaveText('1/4');
    const solved = await progress(page);
    expect(solved.stats.puzzlesSolved).toBe(1);
    expect(solved.score).toBeGreaterThanOrEqual(3 * 10 + 60);
  });

  test('dance mat: shows a tune, then stepping on the pads in that order solves it', async ({ page }) => {
    test.setTimeout(120_000);
    await openGame(page);
    await play(page);
    const melody = await page.evaluate(() => {
      const { x, y, z, pads, sequence } = window.__catSim.game.puzzles.melody;
      return { x, y, z, sequence: [...sequence], pads: pads.map((pad) => ({ x: pad.x, z: pad.z })) };
    });
    // The middle of the mat is a gap between the four pads: stand there and watch.
    const toCentre = (yaw) => teleport(page, melody.x, melody.y, melody.z, yaw);
    await toCentre(0);
    await expect(page.locator('#quest')).toHaveText(/Watch the mat/);
    await expect(page.locator('.toast', { hasText: 'Your turn' })).toBeVisible({ timeout: 30_000 });
    await expect(page.locator('#quest')).toContainText('Copy the tune ○○○○');

    for (const [i, padIndex] of melody.sequence.entries()) {
      const pad = melody.pads[padIndex];
      // Face the pad from the middle, then walk onto it with W until the mat registers the step.
      await toCentre(Math.atan2(-(pad.x - melody.x), -(pad.z - melody.z)));
      await page.keyboard.down('KeyW');
      await page.waitForFunction((steps) => {
        const mat = window.__catSim.game.puzzles.melody;
        return mat.solved || mat.progress === steps;
      }, i + 1);
      await page.keyboard.up('KeyW');
      if (i < 3) await expect(page.locator('#quest')).toContainText(`${'●'.repeat(i + 1)}${'○'.repeat(3 - i)}`);
    }
    await expect(page.locator('.popup', { hasText: 'solved! 1/4' })).toBeVisible();
    await expect(page.locator('#puzzle-count')).toHaveText('1/4');
  });

  test('yarn: pouncing bats the ball along, and getting it into the basket solves the puzzle', async ({ page }) => {
    test.setTimeout(120_000);
    await openGame(page);
    await play(page);
    const yarn = await page.evaluate(() => {
      const { x, y, z, basket } = window.__catSim.game.puzzles.yarn;
      return { x, y, z, basket: { x: basket.x, z: basket.z } };
    });
    // Line up behind the ball with the basket straight ahead, then walk into it.
    const dx = yarn.basket.x - yarn.x;
    const dz = yarn.basket.z - yarn.z;
    const length = Math.hypot(dx, dz);
    const yaw = Math.atan2(-dx, -dz);
    await teleport(page, yarn.x - (dx / length) * 0.5, yarn.y, yarn.z - (dz / length) * 0.5, yaw);
    await expect(page.locator('#quest')).toContainText('Roll the yarn into the basket');
    await page.keyboard.down('KeyW');
    await page.waitForFunction(
      ([x, z]) => {
        const ball = window.__catSim.game.puzzles.yarn;
        return Math.hypot(ball.x - x, ball.z - z) > 0.3 || ball.solved;
      },
      [yarn.x, yarn.z],
    );
    await expect(page.locator('.popup', { hasText: 'solved! 1/4' })).toBeVisible({ timeout: 60_000 });
    await page.keyboard.up('KeyW');
    await expect(page.locator('#puzzle-count')).toHaveText('1/4');
  });

  test('the pause screen keeps a notebook of what is solved and what is left', async ({ page }) => {
    await openGame(page);
    await play(page);
    await page.keyboard.press('KeyP');
    await expect(page.locator('#pause-progress')).toHaveText('🧩 0/4 puzzles · 💤 0/13 naps');
    // Four puzzles, nap spots, Gary's presents, and (since the mischief update) ledges and scratching posts.
    await expect(page.locator('#pause-hints li')).toHaveCount(8);
    await expect(page.locator('#pause-hints')).toContainText('Red dot: pounce on it — it is by the coffee table');
  });
});
