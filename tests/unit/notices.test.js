import { describe, expect, it } from 'vitest';

import { RAIL, placeRail, reticleZone } from '../../src/ui/notice-layout.js';
import { createToastQueue, toastLife } from '../../src/ui/toast-queue.js';

const rect = (left, top, width, height) => ({ left, top, right: left + width, bottom: top + height });
const overlaps = (a, b) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
const boxOf = (rail) => rect(rail.left, rail.top, rail.width, rail.height);

// Representative layouts for a 412 × 915 phone and the same phone on its side; the browser scenarios check the real page.
const PORTRAIT = { width: 412, height: 915 };
const LANDSCAPE = { width: 915, height: 412 };
const portraitHud = [rect(10, 10, 124, 83), rect(10, 101, 255, 62), rect(160, 10, 92, 44), rect(298, 10, 104, 48), rect(96, 171, 220, 32), rect(120, 209, 172, 32)];
const portraitRight = [rect(26, 761, 124, 124), rect(294, 785, 96, 96), rect(303, 691, 78, 78), rect(222, 827, 64, 64)];
const portraitLeft = [rect(262, 761, 124, 124), rect(22, 785, 96, 96), rect(31, 691, 78, 78), rect(126, 827, 64, 64)];
const scorePanel = rect(10, 10, 190, 66);
const landscapeHud = [scorePanel, rect(208, 10, 86, 160), rect(410, 10, 96, 44), rect(801, 10, 104, 48), rect(350, 62, 216, 32), rect(675, 68, 230, 46)];
const landscapeRight = [rect(26, 286, 108, 108), rect(809, 308, 84, 84), rect(731, 332, 70, 70), rect(663, 346, 58, 58)];
const landscapeLeft = [rect(781, 286, 108, 108), rect(22, 308, 84, 84), rect(114, 332, 70, 70), rect(194, 346, 58, 58)];

describe('placing the notification rail', () => {
  it('sits on the left under the HUD on a desktop, clear of the middle of the view', () => {
    const viewport = { width: 1280, height: 720 };
    const hud = [rect(10, 10, 190, 83), rect(10, 101, 420, 30), rect(590, 10, 100, 44), rect(1166, 10, 104, 48), rect(540, 62, 200, 32)];
    const rail = placeRail({ viewport, obstacles: [...hud, reticleZone(viewport)] });
    expect(rail).toMatchObject({ left: 10, top: 139, width: RAIL.maxWidth });
    expect(rail.left + rail.width).toBeLessThan(viewport.width / 2 - 200);
    expect(rail.height).toBe(Math.floor(viewport.height * RAIL.heightShare));
    for (const obstacle of hud) expect(overlaps(boxOf(rail), obstacle)).toBe(false);
  });

  it.each([
    ['right-handed', portraitRight],
    ['left-handed', portraitLeft],
  ])('fits between the HUD and the reticle on a phone held upright, %s', (_, controls) => {
    const obstacles = [...portraitHud, ...controls, reticleZone(PORTRAIT)];
    const rail = placeRail({ viewport: PORTRAIT, obstacles });
    expect(rail.left).toBe(10);
    expect(rail.top).toBe(249);
    expect(rail.width).toBe(Math.round(PORTRAIT.width * RAIL.widthShare));
    expect(rail.height).toBeGreaterThanOrEqual(RAIL.minHeight);
    for (const obstacle of obstacles) expect(overlaps(boxOf(rail), obstacle)).toBe(false);
  });

  it('stops above the left-hand buttons when the middle of the view is not in its column', () => {
    // A narrow column (as under the score panel) misses the reticle, so only the buttons bound it.
    const rail = placeRail({ viewport: PORTRAIT, obstacles: [...portraitHud, ...portraitLeft, reticleZone(PORTRAIT)], anchor: rect(10, 10, 124, 83) });
    expect(rail.width).toBe(124);
    expect(rail.top + rail.height).toBeLessThanOrEqual(691 - RAIL.gap);
    for (const control of portraitLeft) expect(overlaps(boxOf(rail), control)).toBe(false);
  });

  it.each([
    ['right-handed', landscapeRight, 286],
    ['left-handed', landscapeLeft, 308],
  ])('takes the column under the score panel on a phone held sideways, %s', (_, controls, controlTop) => {
    const obstacles = [...landscapeHud, ...controls, reticleZone(LANDSCAPE)];
    const rail = placeRail({ viewport: LANDSCAPE, obstacles, anchor: scorePanel });
    expect(rail).toMatchObject({ left: 10, top: 84, width: 190 });
    expect(rail.top + rail.height).toBe(controlTop - RAIL.gap);
    expect(rail.height).toBeGreaterThanOrEqual(RAIL.minHeight);
    for (const obstacle of obstacles) expect(overlaps(boxOf(rail), obstacle)).toBe(false);
  });

  it('moves below the middle of the view when a crowded HUD leaves no room above it', () => {
    // Three trackers, a two-line coach tip and the action prompt: nothing readable fits above the reticle.
    const crowded = [...portraitHud, rect(96, 247, 220, 32), rect(30, 285, 352, 52), rect(60, 530, 292, 40)];
    const obstacles = [...crowded, ...portraitRight, reticleZone(PORTRAIT)];
    const rail = placeRail({ viewport: PORTRAIT, obstacles });
    expect(rail.top).toBe(578);
    expect(rail.top + rail.height).toBeLessThanOrEqual(761 - RAIL.gap);
    expect(rail.height).toBeGreaterThanOrEqual(RAIL.minHeight);
    for (const obstacle of obstacles) expect(overlaps(boxOf(rail), obstacle)).toBe(false);
  });

  it('gets out of the way of the floating joystick wherever the thumb puts it', () => {
    const crowded = [...portraitHud, rect(96, 247, 220, 32), rect(30, 285, 352, 52)];
    const floatingStick = rect(40, 520, 124, 124);
    const obstacles = [...crowded, floatingStick, ...portraitRight.slice(1), reticleZone(PORTRAIT)];
    const rail = placeRail({ viewport: PORTRAIT, obstacles });
    expect(overlaps(boxOf(rail), floatingStick)).toBe(false);
    expect(rail.height).toBeGreaterThanOrEqual(RAIL.minHeight);
  });

  it('takes the tallest gap going when nothing is tall enough, and never a negative one', () => {
    const viewport = { width: 300, height: 240 };
    const rail = placeRail({ viewport, obstacles: [rect(0, 0, 300, 100), rect(0, 150, 300, 40)] });
    expect(rail).toMatchObject({ top: 108, height: 34 });
    expect(placeRail({ viewport, obstacles: [rect(0, 0, 300, 240)] }).height).toBe(0);
  });

  it('respects the safe-area insets and ignores hidden (empty) elements', () => {
    const viewport = { width: 1000, height: 600 };
    const hidden = { left: 0, top: 0, right: 0, bottom: 0 };
    const rail = placeRail({ viewport, safe: { left: 44, top: 20, bottom: 21 }, obstacles: [hidden] });
    expect(rail).toMatchObject({ left: 54, top: 30 });
    expect(rail.top + rail.height).toBeLessThanOrEqual(600 - 21 - RAIL.inset);
  });
});

describe('queueing messages', () => {
  it('shows a few at once and gives a long message longer to be read', () => {
    expect(toastLife('Short.')).toBe(3.6);
    expect(toastLife('x'.repeat(60))).toBeCloseTo(5.5, 5);
    expect(toastLife('x'.repeat(400))).toBe(7.5);

    const queue = createToastQueue({ maxVisible: 2 });
    expect(queue.push('one', 0).show).toEqual([{ id: 1, text: 'one' }]);
    const second = queue.push('two', 0.1);
    expect(second.show).toEqual([{ id: 2, text: 'two' }]);
    expect(second.hide).toEqual([]);
    expect(second.wake).toBeCloseTo(3.6, 5);
    expect(queue.visible.map((entry) => entry.text)).toEqual(['one', 'two']);
  });

  it('makes a newcomer wait until the oldest has been up long enough to read, then swaps them', () => {
    const queue = createToastQueue({ maxVisible: 2, minShow: 1.2 });
    queue.push('one', 0);
    queue.push('two', 0.1);
    const held = queue.push('three', 0.2);
    expect(held.show).toEqual([]);
    expect(held.hide).toEqual([]);
    expect(held.wake).toBeCloseTo(1.2, 5);
    expect(queue.pending).toEqual(['three']);

    const swapped = queue.settle(1.2);
    expect(swapped.hide).toEqual([1]);
    expect(swapped.show).toEqual([{ id: 3, text: 'three' }]);
    expect(queue.visible.map((entry) => entry.text)).toEqual(['two', 'three']);
    expect(queue.pending).toEqual([]);
  });

  it('retires messages when their time is up and reports when to look again', () => {
    const queue = createToastQueue();
    queue.push('one', 0);
    expect(queue.settle(3.5)).toEqual({ show: [], hide: [], wake: 3.6 });
    expect(queue.settle(3.6)).toEqual({ show: [], hide: [1], wake: null });
    expect(queue.visible).toEqual([]);
  });

  it('does not repeat itself, and a flood keeps only the newest few waiting', () => {
    const queue = createToastQueue({ maxVisible: 1, maxPending: 2 });
    queue.push('one', 0);
    queue.push('one', 0.1);
    queue.push('two', 0.2);
    queue.push('two', 0.3);
    expect(queue.pending).toEqual(['two']);
    queue.push('three', 0.4);
    queue.push('four', 0.5);
    expect(queue.pending).toEqual(['three', 'four']);
    // The same words are welcome again once they have gone.
    queue.clear();
    expect(queue.push('one', 9).show).toHaveLength(1);
  });

  it('shows fewer at once on a small screen, and forgets a message removed to make room', () => {
    const queue = createToastQueue({ maxVisible: 2 });
    queue.push('one', 0);
    queue.push('two', 0);
    queue.setLimit(1);
    expect(queue.settle(0.1).hide).toEqual([1]);
    queue.drop(2);
    expect(queue.visible).toEqual([]);
    expect(queue.push('three', 0.2).show).toEqual([{ id: 3, text: 'three' }]);
    queue.setLimit(0);
    expect(queue.push('four', 5).hide).toEqual([3]);
  });

  it('lets a warning replace the one before it at once', () => {
    const alerts = createToastQueue({ maxVisible: 1, maxPending: 1, minShow: 0 });
    alerts.push('Biscuit is about to lunge', 0);
    const next = alerts.push('Fight!', 0.05);
    expect(next.hide).toEqual([1]);
    expect(next.show).toEqual([{ id: 2, text: 'Fight!' }]);
  });
});
