import { expect } from '@playwright/test';

/** Opens the game with optional tuning (?seed, ?time, ?rival) and fails the test on page errors. */
// Headless Chromium renders WebGL in software, so scenarios default to the lowest
// quality step to keep game time close to real time. One desktop test uses FULL_QUALITY.
export const LOW_QUALITY = 'seed=3&quality=low';
export const FULL_QUALITY = 'seed=3';

export async function openGame(page, query = LOW_QUALITY) {
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });
  await page.goto(`/?${query}`);
  await expect(page.locator('#screen-start')).toBeVisible();
  return errors;
}

export async function play(page, { touch = false } = {}) {
  const button = page.locator('#btn-play');
  if (touch) await button.tap();
  else await button.click();
  await expect(page.locator('#hud')).toBeVisible();
  await page.waitForFunction(() => window.__catSim.state === 'playing');
}

/** Reads a snapshot of game state through the debug hook. */
export function snapshot(page) {
  return page.evaluate(() => {
    const { game, state, flapAngle } = window.__catSim;
    const { player, rival, score, stats } = game;
    return {
      state,
      flapAngle,
      mode: game.mode,
      remaining: game.remaining,
      boost: game.boost,
      score: score.total,
      stats: { ...stats },
      player: { x: player.x, y: player.y, z: player.z, yaw: player.yaw, pitch: player.pitch, onGround: player.onGround },
      rival: { state: rival.state, phase: rival.phase, hp: rival.hp, x: rival.x, z: rival.z },
      mice: game.mice.length,
    };
  });
}

export function teleport(page, x, y, z, yaw, pitch = 0) {
  return page.evaluate((args) => window.__catSim.teleport(...args), [x, y, z, yaw, pitch]);
}

/** Puts the player a short hop from the rival, facing it. */
export function faceRival(page, gap = 0.6) {
  return page.evaluate((distance) => {
    const { game, teleport: move } = window.__catSim;
    const { rival } = game;
    game.player.pounceCooldown = 0;
    game.player.invuln = 2;
    move(rival.x, 0, rival.z - distance, Math.PI);
  }, gap);
}

/** Counts distinct colours in the WebGL canvas right after a frame is drawn. */
export function countCanvasColours(page) {
  return page.evaluate(
    () =>
      new Promise((resolve) => {
        requestAnimationFrame(() => {
          const source = document.getElementById('game-canvas');
          const probe = document.createElement('canvas');
          probe.width = 64;
          probe.height = 64;
          const ctx = probe.getContext('2d');
          ctx.drawImage(source, 0, 0, 64, 64);
          const { data } = ctx.getImageData(0, 0, 64, 64);
          const colours = new Set();
          for (let i = 0; i < data.length; i += 4) colours.add((data[i] << 16) | (data[i + 1] << 8) | data[i + 2]);
          resolve(colours.size);
        });
      }),
  );
}

export async function waitForChoice(page) {
  await page.waitForFunction(() => window.__catSim.game.rival.state !== 'outside', null, { timeout: 15_000 });
  await page.waitForFunction(() => window.__catSim.state === 'choice', null, { timeout: 30_000 });
  await expect(page.locator('#screen-choice')).toBeVisible();
  // Choices are locked briefly so a stray key press cannot pick one.
  await expect(page.locator('#btn-befriend')).toBeEnabled();
}
