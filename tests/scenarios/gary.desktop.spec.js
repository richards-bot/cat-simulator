import { expect, test } from '@playwright/test';

import { garyState, letGameRun, lookAtBox, openGame, play, progress, snapshot, teleport, walkRouteByKeyboard, yawTowards } from './helpers.js';

const UPSTAIRS = 3;
const QUERY = 'seed=3&quality=low&rival=9999';
const GARY = { x: -17.9, z: 0.4 };
// Just inside the bedroom door, looking at Gary from a little too far away to touch him.
const DOORWAY = { x: -18.6, z: -0.6 };
// Right in front of his nose.
const BESIDE = { x: -18.35, z: -0.15 };
const garyBox = [-0.2, 0.2].flatMap((dx) => [-0.2, 0.2].flatMap((dz) => [0.04, 0.3].map((dy) => [GARY.x + dx, UPSTAIRS + dy, GARY.z + dz])));

const standAt = (page, spot, pitch = -0.2) => teleport(page, spot.x, UPSTAIRS, spot.z, yawTowards(spot, GARY), pitch);

test.describe('desktop: Gary, the cat upstairs', () => {
  test('is found loafing on his rug: big, ginger, labelled, and introduced once', async ({ page }) => {
    const errors = await openGame(page, QUERY);
    await play(page);
    await standAt(page, DOORWAY);
    await expect(page.locator('.toast', { hasText: 'This is Gary' })).toBeVisible();
    await expect(page.locator('.toast', { hasText: 'Far too lazy to fight' })).toBeVisible();
    await expect(page.locator('#quest')).toHaveText(/Gary has 0\/5 presents/);
    await letGameRun(page);

    const seen = await lookAtBox(page, garyBox);
    expect(seen.inFront).toBe(true);
    expect(seen.box.u0).toBeGreaterThan(0.2);
    expect(seen.box.u1).toBeLessThan(0.8);
    expect(seen.share.ginger, 'ginger fur where Gary should be').toBeGreaterThan(0.25);

    // Turn round: no Gary, no ginger.
    await teleport(page, DOORWAY.x, UPSTAIRS, DOORWAY.z, yawTowards(DOORWAY, GARY) + Math.PI, -0.2);
    await letGameRun(page, 0.3);
    expect((await lookAtBox(page, garyBox)).inFront).toBe(false);

    const gary = await garyState(page);
    expect(gary).toMatchObject({ state: 'loaf', roll: 0, flops: 0, given: 0 });
    expect(gary.drawnRoll).toBeCloseTo(0, 2);
    expect(errors).toEqual([]);
  });

  test('E nudges him over: he rolls onto his back on screen, rights himself, and only the first flop scores', async ({ page }) => {
    test.setTimeout(120_000);
    await openGame(page, QUERY);
    await play(page);
    await standAt(page, BESIDE);
    await expect(page.locator('#prompt')).toHaveText('Press E to give Gary a gentle nudge');
    const before = (await progress(page)).score;

    await page.keyboard.press('KeyE');
    await expect(page.locator('.popup', { hasText: '+10 🙃 Flop! Belly up' })).toBeVisible();
    await expect(page.locator('.toast', { hasText: 'Over he goes' })).toBeVisible();
    // Part-way over, then flat on his back: read from what was actually drawn.
    await page.waitForFunction(() => window.__catSim.garyRoll > 0.4 && window.__catSim.garyRoll < 2.8);
    await page.waitForFunction(() => window.__catSim.game.gary.state === 'belly' && window.__catSim.garyRoll > 2.9);
    // While he is down there is nothing to nudge.
    await expect(page.locator('#prompt')).toBeHidden();
    expect((await lookAtBox(page, garyBox)).share.ginger).toBeGreaterThan(0.1);

    await page.waitForFunction(() => window.__catSim.game.gary.state === 'recovering' && window.__catSim.garyRoll < 2.8, null, { timeout: 30_000 });
    await page.waitForFunction(() => window.__catSim.game.gary.state === 'loaf' && Math.abs(window.__catSim.garyRoll) < 0.05, null, { timeout: 30_000 });
    expect((await progress(page)).score).toBe(before + 10);

    // Do it again: just as much fun, no more points.
    await standAt(page, BESIDE);
    await expect(page.locator('#prompt')).toHaveText('Press E to give Gary a gentle nudge');
    await page.keyboard.press('KeyE');
    await expect(page.locator('.toast', { hasText: 'dropped loaf' })).toBeVisible();
    await page.waitForFunction(() => window.__catSim.game.gary.state === 'belly');
    const after = await progress(page);
    expect(after.score).toBe(before + 10);
    expect(after.stats.garyFlops).toBe(2);
  });

  test('cannot be fought: pouncing on him again and again hurts nobody and starts nothing', async ({ page }) => {
    test.setTimeout(120_000);
    const errors = await openGame(page, QUERY);
    await play(page);
    await standAt(page, DOORWAY);
    await letGameRun(page, 0.3);
    const before = await progress(page);

    // Exercise input that arrives between slow game frames, as on software-rendered CI.
    await page.evaluate(() => {
      const raf = window.requestAnimationFrame.bind(window);
      window.requestAnimationFrame = (callback) => raf((time) => setTimeout(() => callback(time), 150));
    });

    let lowest = before.score;
    for (let i = 0; i < 6; i += 1) {
      // A proper run-up pounce from the doorway, by key and by mouse click alike.
      await page.evaluate(() => {
        window.__catSim.game.player.pounceCooldown = 0;
      });
      await standAt(page, DOORWAY);
      if (i % 2) await page.mouse.click(640, 360);
      else await page.keyboard.press('KeyE');
      // The input is queued until a game frame; an idle/grounded check alone can pass
      // before the pounce has even started. Require every key/click to start one first.
      await page.waitForFunction(() => window.__catSim.game.player.pounceTimer > 0);
      await page.waitForFunction(() => window.__catSim.game.player.pounceTimer <= 0 && window.__catSim.game.player.onGround);
      lowest = Math.min(lowest, (await progress(page)).score);
      await expect(page.locator('#fight-hud')).toBeHidden();
      await expect(page.locator('#screen-choice')).toBeHidden();
    }

    const after = await snapshot(page);
    const gary = await garyState(page);
    expect(gary.flops).toBeGreaterThanOrEqual(1);
    expect(after.stats.hitsTaken).toBe(0);
    expect(after.rival.state).toBe('outside');
    expect(after.mode).toBe('playing');
    expect(lowest).toBe(before.score);
    expect(after.score).toBe(before.score + 10);
    expect({ x: gary.x, z: gary.z }).toEqual(GARY);
    await expect(page.locator('.popup', { hasText: 'Ouch' })).toHaveCount(0);
    await expect(page.locator('#rival-tracker')).toBeHidden();
    expect(errors).toEqual([]);
  });
});

test.describe('desktop: gifts for Gary', () => {
  test('finds the odd sock, picks it up with E, carries it down the hall on foot and gives it to Gary — once', async ({ page }) => {
    test.setTimeout(240_000);
    const errors = await openGame(page, QUERY);
    await play(page);
    await teleport(page, -21.6, UPSTAIRS, 0.0, 0);
    await expect(page.locator('#carry')).toBeHidden();

    await walkRouteByKeyboard(page, [{ x: -21.05, z: 0.5, y: UPSTAIRS }]);
    await expect(page.locator('#prompt')).toHaveText('Press E to pick up the odd sock');
    const before = (await progress(page)).score;
    await page.keyboard.press('KeyE');
    await expect(page.locator('.popup', { hasText: '🧦 Picked up: odd sock' })).toBeVisible();
    await expect(page.locator('#carry')).toHaveText('🧦 Carrying the odd sock');
    await expect(page.locator('#quest')).toHaveText(/Take the odd sock to Gary · \d+ m/);
    expect((await garyState(page)).carrying).toBe('sock');
    // Finding and carrying is worth nothing by itself.
    expect((await progress(page)).score).toBe(before);

    // Out of the big bedroom, along the hallway, in through the small bedroom door, up to Gary.
    await walkRouteByKeyboard(page, [
      { x: -20.6, z: -1.6, y: UPSTAIRS },
      { x: -18.7, z: -1.6, y: UPSTAIRS },
      { x: -18.7, z: -0.5, y: UPSTAIRS },
      { x: BESIDE.x, z: BESIDE.z, y: UPSTAIRS },
    ]);
    const carried = (await garyState(page)).gifts.sock;
    const cat = (await snapshot(page)).player;
    expect(Math.hypot(carried.x - cat.x, carried.z - cat.z)).toBeLessThan(0.5);
    await expect(page.locator('#prompt')).toHaveText('Press E to give Gary the odd sock');

    await page.keyboard.press('KeyE');
    await expect(page.locator('.popup', { hasText: '+15 🧦 Gift for Gary! 1/5' })).toBeVisible();
    await expect(page.locator('.toast', { hasText: 'rests his chin on the sock' })).toBeVisible();
    await expect(page.locator('#carry')).toBeHidden();
    await expect(page.locator('#quest')).toHaveText(/Gary has 1\/5 presents/);
    const given = await garyState(page);
    expect(given).toMatchObject({ given: 1, carrying: null });
    expect(given.gifts.sock.state).toBe('given');
    expect(Math.hypot(given.gifts.sock.x - GARY.x, given.gifts.sock.z - GARY.z)).toBeLessThan(0.8);
    expect((await progress(page)).score).toBe(before + 15);

    // No farming: the next press is only a nudge, and the sock's old spot is empty.
    await expect(page.locator('#prompt')).toHaveText('Press E to give Gary a gentle nudge');
    await page.keyboard.press('KeyE');
    await expect(page.locator('.popup', { hasText: 'Flop!' })).toBeVisible();
    await teleport(page, -21.0, UPSTAIRS, 0.6, 0);
    await letGameRun(page, 0.3);
    await expect(page.locator('#prompt')).toBeHidden();
    await page.keyboard.press('KeyE');
    await letGameRun(page, 0.5);
    const after = await progress(page);
    expect(after.score).toBe(before + 15 + 10);
    expect(after.stats.giftsGiven).toBe(1);
    expect((await garyState(page)).carrying).toBeNull();

    // The pause notebook keeps count and says where the rest are.
    await page.keyboard.press('KeyP');
    await expect(page.locator('#pause-hints')).toContainText('has 1/5 presents');
    await expect(page.locator('#pause-hints')).toContainText('rubber duck (upstairs bathroom floor)');
    await expect(page.locator('#pause-hints')).not.toContainText('odd sock');
    expect(errors).toEqual([]);
  });

  test('the end screen says how Gary got on', async ({ page }) => {
    await openGame(page, 'seed=3&quality=low&rival=9999&time=6');
    await play(page);
    await standAt(page, BESIDE);
    await expect(page.locator('#prompt')).toHaveText('Press E to give Gary a gentle nudge');
    await page.keyboard.press('KeyE');
    await expect(page.locator('#screen-over')).toBeVisible({ timeout: 30_000 });
    await expect(page.locator('#over-gary')).toHaveText('You rolled Gary over once and brought him nothing. He forgives you.');
  });
});

test.describe('desktop: the world map in the small bedroom', () => {
  const WALL = { x: -19.45, z0: -0.85, z1: 2.6, y0: UPSTAIRS, y1: UPSTAIRS + 2.6 };
  const MAP = { x: -19.44, z0: 0.05, z1: 2.57, y0: UPSTAIRS + 0.62, y1: UPSTAIRS + 2.56 };
  const corners = ({ x, z0, z1, y0, y1 }) => [
    [x, y0, z0],
    [x, y0, z1],
    [x, y1, z0],
    [x, y1, z1],
  ];
  const area = ({ box }) => (box.u1 - box.u0) * (box.v1 - box.v0);

  test('is drawn large: ocean and continents covering most of the wall it hangs on', async ({ page }) => {
    const errors = await openGame(page, QUERY);
    await play(page);
    // Square on to the wall from the far side of the room, sizes on screen are true to the wall.
    await teleport(page, -16.7, UPSTAIRS, 0.9, Math.PI / 2, 0);
    await letGameRun(page);
    const flatMap = await lookAtBox(page, corners(MAP));
    const wall = await lookAtBox(page, corners(WALL));
    expect(flatMap.inFront && wall.inFront).toBe(true);
    expect(area(flatMap) / area(wall)).toBeGreaterThan(0.5);
    expect((flatMap.box.u1 - flatMap.box.u0) / (wall.box.u1 - wall.box.u0)).toBeGreaterThan(0.7);
    expect((flatMap.box.v1 - flatMap.box.v0) / (wall.box.v1 - wall.box.v0)).toBeGreaterThan(0.7);
    // It is wider than a third of the whole view even from the far wall.
    expect(flatMap.box.u1 - flatMap.box.u0).toBeGreaterThan(0.33);

    // Look up a little so all of it is in view, and check what was actually drawn there.
    await teleport(page, -16.7, UPSTAIRS, 0.9, Math.PI / 2, 0.45);
    await letGameRun(page, 0.3);
    const map = await lookAtBox(page, corners(MAP));
    expect(map.inFront).toBe(true);
    expect(map.box.v0).toBeGreaterThan(0);
    expect(map.box.v1).toBeLessThan(1);
    expect(map.pixels).toBeGreaterThan(1500);
    // And it really is a map up there: mostly sea, with a fair share of land.
    expect(map.share.ocean, 'ocean share').toBeGreaterThan(0.5);
    expect(map.share.land, 'land share').toBeGreaterThan(0.08);
    expect(map.share.ocean + map.share.land).toBeGreaterThan(0.7);

    // The same patch of the opposite wall has no sea on it.
    await teleport(page, -19.0, UPSTAIRS, 0.9, -Math.PI / 2, 0.45);
    await letGameRun(page, 0.3);
    const opposite = await lookAtBox(page, corners({ ...MAP, x: -16.4 }));
    expect(opposite.share.ocean).toBeLessThan(0.05);
    expect(errors).toEqual([]);
  });
});
