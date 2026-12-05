import { PLAYER, WORLD } from './config.js';

const EPSILON = 0.0005;
const MAX_SUBSTEP_DISTANCE = 0.04;
const LAND_TOLERANCE = 0.02;

export function createPlayer(start = PLAYER.start) {
  return {
    x: start.x,
    y: start.y,
    z: start.z,
    vx: 0,
    vy: 0,
    vz: 0,
    dashX: 0,
    dashZ: 0,
    yaw: start.yaw,
    pitch: start.pitch,
    onGround: true,
    coyote: 0,
  };
}

function overlapsXZ(p, c) {
  const hw = PLAYER.halfWidth;
  return p.x + hw > c.x0 && p.x - hw < c.x1 && p.z + hw > c.z0 && p.z - hw < c.z1;
}

function overlaps(p, c) {
  return overlapsXZ(p, c) && p.y + PLAYER.height > c.y0 && p.y + EPSILON < c.y1;
}

function canStepOnto(p, c) {
  const rise = c.y1 - p.y;
  return p.onGround && rise > 0 && rise <= PLAYER.stepHeight;
}

function moveHorizontal(p, axis, delta, colliders) {
  if (delta === 0) return;
  p[axis] += delta;
  const lo = axis === 'x' ? 'x0' : 'z0';
  const hi = axis === 'x' ? 'x1' : 'z1';
  for (const c of colliders) {
    if (!overlaps(p, c)) continue;
    if (canStepOnto(p, c)) {
      p.y = c.y1;
      continue;
    }
    p[axis] = delta > 0 ? c[lo] - PLAYER.halfWidth - EPSILON : c[hi] + PLAYER.halfWidth + EPSILON;
    p[`v${axis}`] = 0;
    if (axis === 'x') p.dashX = 0;
    else p.dashZ = 0;
  }
}

/** Returns true when the player ends the move standing on something. */
function moveVertical(p, delta, colliders) {
  const previousY = p.y;
  p.y += delta;
  let grounded = false;
  if (p.y <= 0) {
    p.y = 0;
    grounded = true;
  }
  for (const c of colliders) {
    if (!overlaps(p, c)) continue;
    if (delta <= 0 && previousY >= c.y1 - LAND_TOLERANCE) {
      p.y = c.y1;
      grounded = true;
    } else if (delta > 0 && previousY + PLAYER.height <= c.y0 + LAND_TOLERANCE) {
      p.y = c.y0 - PLAYER.height;
      p.vy = 0;
    }
  }
  if (p.y + PLAYER.height > WORLD.skyLimit) {
    p.y = WORLD.skyLimit - PLAYER.height;
    p.vy = Math.min(p.vy, 0);
  }
  return grounded;
}

/**
 * Keeps a walking cat glued to the ground over small drops (stair treads, rug edges)
 * instead of launching it into a tiny fall on every step. Returns true when it snapped.
 */
function snapDown(p, colliders) {
  let support = p.y <= PLAYER.stepDown ? 0 : -Infinity;
  for (const c of colliders) {
    if (c.y1 > p.y + EPSILON || c.y1 < p.y - PLAYER.stepDown || !overlapsXZ(p, c)) continue;
    support = Math.max(support, c.y1);
  }
  if (support === -Infinity) return false;
  p.y = support;
  return true;
}

function applyIntent(p, intent, dt, events) {
  const speed = (intent.sprint ? PLAYER.sprintSpeed : PLAYER.walkSpeed) * (intent.speedScale ?? 1);
  const blend = Math.min(1, (p.onGround ? PLAYER.groundAccel : PLAYER.airAccel) * dt);
  p.vx += (intent.wishX * speed - p.vx) * blend;
  p.vz += (intent.wishZ * speed - p.vz) * blend;

  if (intent.jump && (p.onGround || p.coyote > 0)) {
    p.vy = PLAYER.jumpSpeed;
    p.onGround = false;
    p.coyote = 0;
    events.push({ type: 'jump' });
  }
  p.vy -= PLAYER.gravity * dt;
}

/**
 * Advances the player by dt against axis-aligned colliders.
 * intent: { wishX, wishZ, sprint, jump, speedScale } with wish in world space (length <= 1).
 */
export function stepPlayer(p, colliders, intent, dt) {
  const events = [];
  applyIntent(p, intent, dt, events);

  const totalVx = p.vx + p.dashX;
  const totalVz = p.vz + p.dashZ;
  const distance = Math.hypot(totalVx, p.vy, totalVz) * dt;
  const steps = Math.max(1, Math.ceil(distance / MAX_SUBSTEP_DISTANCE));
  const h = dt / steps;
  const wasGrounded = p.onGround;
  let impact = 0;

  for (let i = 0; i < steps; i += 1) {
    moveHorizontal(p, 'x', (p.vx + p.dashX) * h, colliders);
    moveHorizontal(p, 'z', (p.vz + p.dashZ) * h, colliders);
    const fallSpeed = -p.vy;
    let grounded = moveVertical(p, p.vy * h, colliders);
    if (!grounded && p.onGround && p.vy <= 0) grounded = snapDown(p, colliders);
    if (grounded) {
      if (!p.onGround) impact = Math.max(impact, fallSpeed);
      p.vy = 0;
    }
    p.onGround = grounded;
  }

  const decay = Math.exp(-PLAYER.dashDecay * dt);
  p.dashX *= decay;
  p.dashZ *= decay;
  p.coyote = p.onGround ? PLAYER.coyoteTime : Math.max(0, p.coyote - dt);
  if (!wasGrounded && p.onGround && impact > 1.5) events.push({ type: 'land', impact });
  return events;
}
