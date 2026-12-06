import { expect } from '@playwright/test';

import { teleport } from './helpers.js';

export const CONTROLS = ['#joystick-base', '#btn-action', '#btn-jump', '#btn-nap'];
export const HUD = ['.score-panel', '#timer-panel', '.hud-buttons', '.hud-chips', '#scent', '#quest', '#rival-tracker', '#coach', '#fight-hud', '#prompt'];
// Half the side of the square around the reticle that notifications must stay out of.
const RETICLE_CLEARANCE = 36;

/**
 * Records every message and score line the rail ever shows, and the most message cards on screen
 * at once. Messages come and go faster than a slow machine can poll for them.
 */
export function watchNotices(page) {
  return page.evaluate(() => {
    const seen = { toasts: [], alerts: [], popups: [], mostToasts: 0, mostPopups: 0 };
    window.__notices = seen;
    const lanes = { toasts: '#toasts', alerts: '#alerts', popups: '#popups' };
    for (const [name, selector] of Object.entries(lanes)) {
      const host = document.querySelector(selector);
      new MutationObserver((mutations) => {
        for (const mutation of mutations) for (const node of mutation.addedNodes) seen[name].push(node.textContent);
        seen.mostToasts = Math.max(seen.mostToasts, document.querySelectorAll('#toasts .toast').length);
        seen.mostPopups = Math.max(seen.mostPopups, document.querySelectorAll('#popups .popup').length);
      }).observe(host, { childList: true });
    }
  });
}

export const notices = (page) => page.evaluate(() => window.__notices);

/** Waits until a message containing `text` has been shown in a lane ('toasts' | 'alerts' | 'popups'). */
export async function expectNotice(page, lane, text, timeout = 15_000) {
  await expect
    .poll(async () => (await notices(page))[lane].some((shown) => shown.includes(text)), { message: `${lane}: "${text}" was never shown`, timeout })
    .toBe(true);
}

/** The rail's allotted slot, what it holds, and the boxes of whichever of `selectors` are on screen. */
export function readRail(page, selectors = []) {
  return page.evaluate((list) => {
    const rect = (node) => {
      const { left, top, right, bottom } = node.getBoundingClientRect();
      return { left, top, right, bottom };
    };
    const rail = document.querySelector('#notice-rail');
    const box = rect(rail);
    const shown = (node) => node && node.getClientRects().length > 0 && node.getBoundingClientRect().width > 0;
    return {
      placed: rail.style.maxHeight !== '',
      box,
      // The most the rail may ever cover: where it starts, by its width and its maximum height.
      slot: { left: box.left, top: box.top, right: box.left + Number.parseFloat(rail.style.width), bottom: box.top + Number.parseFloat(rail.style.maxHeight) },
      overflow: rail.scrollHeight - rail.clientHeight,
      toasts: [...document.querySelectorAll('#toasts .toast')].map((node) => node.textContent),
      alerts: [...document.querySelectorAll('#alerts .toast')].map((node) => node.textContent),
      others: list.filter((selector) => shown(document.querySelector(selector))).map((selector) => ({ selector, ...rect(document.querySelector(selector)) })),
      viewport: { width: window.innerWidth, height: window.innerHeight },
    };
  }, selectors);
}

const apart = (a, b) => a.right <= b.left || b.right <= a.left || a.bottom <= b.top || b.bottom <= a.top;

/**
 * The placement rules, checked against the real page: the rail's whole slot is on screen, on the
 * left, out of the middle of the view, clear of every HUD part and control given, and never scrolls.
 */
export async function expectRailClear(page, selectors) {
  // Placement follows a layout change by a frame; wait for one that has settled.
  let rail;
  await expect
    .poll(async () => {
      rail = await readRail(page, selectors);
      return rail.placed && rail.others.filter((other) => !apart(rail.slot, other)).map((other) => other.selector);
    }, { message: 'the notification rail overlaps something' })
    .toEqual([]);
  const { slot, viewport } = rail;
  expect(slot.left, 'rail left edge').toBeGreaterThanOrEqual(0);
  expect(slot.top, 'rail top edge').toBeGreaterThanOrEqual(0);
  expect(slot.right, 'rail right edge').toBeLessThanOrEqual(viewport.width);
  expect(slot.bottom, 'rail bottom edge').toBeLessThanOrEqual(viewport.height);
  expect(slot.left, 'the rail hugs the left edge').toBeLessThan(viewport.width * 0.1);
  expect((slot.left + slot.right) / 2, 'the rail sits in the left of the view').toBeLessThan(viewport.width / 2);
  const reticle = {
    left: viewport.width / 2 - RETICLE_CLEARANCE,
    right: viewport.width / 2 + RETICLE_CLEARANCE,
    top: viewport.height / 2 - RETICLE_CLEARANCE,
    bottom: viewport.height / 2 + RETICLE_CLEARANCE,
  };
  expect(apart(slot, reticle), 'the rail keeps out of the middle of the view').toBe(true);
  expect(slot.bottom - slot.top, 'room for at least one message').toBeGreaterThanOrEqual(90);
  expect(rail.box.bottom, 'the rail stays inside its slot').toBeLessThanOrEqual(slot.bottom + 1);
  expect(rail.overflow, 'the rail never scrolls').toBeLessThanOrEqual(1);
  return rail;
}

/** Nothing is drawn over the middle of these: a tap or click there lands on the element itself. */
export async function expectReachable(page, selectors) {
  const blocked = await page.evaluate((list) => {
    return list.filter((selector) => {
      const node = document.querySelector(selector);
      const { left, top, width, height } = node.getBoundingClientRect();
      const hit = document.elementFromPoint(left + width / 2, top + height / 2);
      return !hit || !(hit === node || node.contains(hit) || (selector === '#joystick-base' && hit.id === 'joystick-zone'));
    });
  }, selectors);
  expect(blocked, 'controls covered by something else').toEqual([]);
}

const waitForZone = (page, zone) => page.waitForFunction((wanted) => window.__catSim.game.zone === wanted, zone);
const eaten = (page, count) => page.waitForFunction((wanted) => window.__catSim.game.stats.foodsEaten >= wanted, count);

/** Eats the two snacks on the floor at home, with `act` (a key press or a tap) as the action control. */
export async function eatTwoSnacks(page, act) {
  const already = await page.evaluate(() => window.__catSim.game.stats.foodsEaten);
  await teleport(page, 1.7, 0, -0.6, Math.PI);
  await expect(page.locator('#prompt')).toContainText('eat the kibble');
  await act();
  await eaten(page, already + 1);
  await teleport(page, 1.6, 0, 4.3, Math.PI);
  await expect(page.locator('#prompt')).toContainText('eat the milk');
  // A cat with its mouth full pounces instead: wait until the first snack has gone down.
  await page.waitForFunction(() => window.__catSim.game.player.eatTimer === 0);
  await act();
  await eaten(page, already + 2);
}

/**
 * Sets off a burst of real game events, far faster than a player could: two snacks, nature
 * calling, and three changes of territory. Four message cards and five score lines in a few seconds.
 */
export async function floodNotices(page, act) {
  await eatTwoSnacks(page, act);
  await teleport(page, -8.5, 0, -2, Math.PI);
  await waitForZone(page, 'yard');
  await teleport(page, -12.6, 3, -1.6, Math.PI / 2);
  await waitForZone(page, 'upper');
  await teleport(page, -3, 0, -1.6, Math.PI);
  await waitForZone(page, 'home');
}

export const FLOOD_TOASTS = ['Nature calls', 'back yard', 'upstairs flat', 'Home again'];

/** Switches to the left-handed layout from the pause screen, as a player would mid-game. */
export async function goLeftHanded(page) {
  await page.locator('#btn-pause').tap();
  await page.locator('#screen-pause .settings summary').tap();
  await page.locator('#screen-pause .settings').getByLabel('Left-handed touch controls').check();
  await page.locator('#btn-resume').tap();
  await page.waitForFunction(() => window.__catSim.state === 'playing');
  await expect(page.locator('body')).toHaveClass(/is-left-handed/);
}
