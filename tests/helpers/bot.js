import { stepPlayer } from '../../src/game/physics.js';

export const DT = 1 / 60;
const STILL = { wishX: 0, wishZ: 0, sprint: false, jump: false };

/** Yaw that makes the camera (and so "forward") point from `from` towards `to`. */
export const yawTowards = (from, to) => Math.atan2(-(to.x - from.x), -(to.z - from.z));

/**
 * Walks a bare physics player straight at a point. Returns { arrived, events, grounded }
 * where `grounded` is the share of frames spent with paws on the ground.
 * options: { seconds, sprint, tolerance, jump } — `jump` leaps on the first frame.
 */
export function walkTo(player, colliders, target, options = {}) {
  const { seconds = 8, sprint = false, tolerance = 0.12, jump = false } = options;
  const events = [];
  const frames = Math.round(seconds / DT);
  let groundedFrames = 0;
  let frame = 0;
  for (; frame < frames; frame += 1) {
    const dx = target.x - player.x;
    const dz = target.z - player.z;
    const distance = Math.hypot(dx, dz);
    if (distance < tolerance && player.onGround) break;
    const intent = { ...STILL, wishX: dx / (distance || 1), wishZ: dz / (distance || 1), sprint, jump: jump && frame === 0 };
    events.push(...stepPlayer(player, colliders, intent, DT));
    if (player.onGround) groundedFrames += 1;
  }
  return { arrived: frame < frames, events, grounded: frame ? groundedFrames / frame : 1 };
}

/** Lets a player stand (or fall) for a while with no input. */
export function settle(player, colliders, seconds = 1) {
  const events = [];
  for (let i = 0; i < seconds / DT; i += 1) events.push(...stepPlayer(player, colliders, STILL, DT));
  return events;
}
