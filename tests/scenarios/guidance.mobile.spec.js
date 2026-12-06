import { expect, test } from '@playwright/test';

import { openGame, play, teleport } from './helpers.js';
import { goLeftHanded, expectReachable, CONTROLS } from './layout.js';

const apart = (a, b) => a.x + a.width <= b.x || b.x + b.width <= a.x || a.y + a.height <= b.y || b.y + b.height <= a.y;

for (const { name, viewport, left, wideFont } of [
  { name: 'screenshot landscape', viewport: { width: 1108, height: 388 } },
  { name: 'Pixel landscape', viewport: { width: 915, height: 412 } },
  ...[false, true].flatMap((left) => [
    { name: `wide font small ${left ? 'left' : 'right'}`, viewport: { width: 568, height: 320 }, left, wideFont: true },
    { name: `wide font short ${left ? 'left' : 'right'}`, viewport: { width: 720, height: 320 }, left, wideFont: true },
  ]),
  ...[false, true].flatMap((left) => [
    { name: `small landscape ${left ? 'left' : 'right'}`, viewport: { width: 568, height: 320 }, left },
    { name: `tall landscape ${left ? 'left' : 'right'}`, viewport: { width: 1000, height: 461 }, left },
    { name: `medium landscape ${left ? 'left' : 'right'}`, viewport: { width: 812, height: 375 }, left },
    { name: `wide short landscape ${left ? 'left' : 'right'}`, viewport: { width: 720, height: 320 }, left },
    { name: `compact landscape ${left ? 'left' : 'right'}`, viewport: { width: 640, height: 360 }, left },
  ]),
  { name: 'Pixel portrait', viewport: { width: 412, height: 915 } },
  { name: 'left-handed landscape', viewport: { width: 915, height: 412 }, left: true },
  { name: 'left-handed portrait', viewport: { width: 412, height: 915 }, left: true },
]) {
  test(name, async ({ page }, testInfo) => {
    await page.setViewportSize(viewport);
    if (wideFont) {
      const cdp = await page.context().newCDPSession(page);
      await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
    }
    await openGame(page);
    if (wideFont) await page.addStyleTag({ content: '.hud-left { font-family: monospace; letter-spacing: 1px; }' });
    await play(page, { touch: true });
    if (left) await goLeftHanded(page);
    // Let the game's own HUD produce both real target cues, not fabricated markup.
    await expect(page.locator('#scent')).toContainText(/Sausage · \d+ m/);
    await expect(page.locator('#quest')).toContainText(/Red dot · \d+ m/);
    for (const id of ['scent', 'quest']) {
      await expect(page.locator(`#${id}-arrow`)).toBeVisible();
      await expect(page.locator(`#${id}-arrow`)).toHaveAttribute('style', /rotate/);
    }
    await expect(page.locator('#coach')).toContainText('Drag the view');
    const selectors = ['.score-panel', '.hud-chips', '#timer-panel', '.hud-buttons', '#scent', '#quest', '#coach', ...CONTROLS];
    const boxes = await Promise.all(selectors.map((s) => page.locator(s).boundingBox()));
    const center = { x: viewport.width / 2 - 36, y: viewport.height / 2 - 36, width: 72, height: 72 };
    for (let i = 0; i < boxes.length; i += 1) {
      const a = boxes[i];
      expect(a, selectors[i]).not.toBeNull();
      expect(a.x, selectors[i]).toBeGreaterThanOrEqual(0);
      expect(a.y, selectors[i]).toBeGreaterThanOrEqual(0);
      expect(a.x + a.width, selectors[i]).toBeLessThanOrEqual(viewport.width);
      expect(a.y + a.height, selectors[i]).toBeLessThanOrEqual(viewport.height);
      expect(apart(a, center), `${selectors[i]} covers center`).toBe(true);
      for (let j = i + 1; j < boxes.length; j += 1) expect(apart(a, boxes[j]), `${selectors[i]} overlaps ${selectors[j]}`).toBe(true);
    }
    await expectReachable(page, [...CONTROLS, '#btn-pause', '#btn-mute']);
    await testInfo.attach('guidance', { body: await page.screenshot(), contentType: 'image/png' });
    // A different genuine cue can be long and has no direction arrow.
    await teleport(page, -13.72, 3.9, 0.45, Math.PI / 2);
    await expect(page.locator('#quest')).toContainText('Mugs');
    const quest = await page.locator('#quest').boundingBox();
    expect(apart(quest, center), 'long quest keeps clear of center').toBe(true);
    for (const selector of ['.score-panel', '.hud-chips', '#timer-panel', '.hud-buttons', '#scent', '#coach', ...CONTROLS]) {
      const other = await page.locator(selector).boundingBox();
      if (other) expect(apart(quest, other), `long quest overlaps ${selector}`).toBe(true);
    }
    expect(quest.x).toBeGreaterThanOrEqual(0);
    expect(quest.x + quest.width).toBeLessThanOrEqual(viewport.width);
    await testInfo.attach('long-quest', { body: await page.screenshot(), contentType: 'image/png' });
  });
}
