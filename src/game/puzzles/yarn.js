import { PLAYER, PUZZLE } from '../config.js';
import { awardFlat } from '../scoring.js';

const RULES = PUZZLE.yarn;
const R = RULES.radius;
const MAX_SUBSTEP = 0.05;
const STOP_SPEED = 0.04;

/**
 * "Yarn": a ball of wool that rolls when the cat walks or pounces into it. Roll it into the
 * knitting basket. It bounces off furniture, and if it comes to rest somewhere the cat cannot
 * get behind it, it rolls back to where it started so the puzzle can never be lost.
 */
export function createYarn(layout, colliders) {
  const { bounds, y } = layout;
  // Only furniture that crosses the ball's height inside its room can ever touch it.
  const obstacles = colliders.filter(
    (c) =>
      c.y0 < y + R * 2 && c.y1 > y + 0.03 && c.x1 > bounds.x0 && c.x0 < bounds.x1 && c.z1 > bounds.z0 && c.z0 < bounds.z1,
  );
  return {
    id: 'yarn',
    x: layout.home.x,
    y,
    z: layout.home.z,
    vx: 0,
    vz: 0,
    roll: 0,
    rest: 0,
    home: layout.home,
    basket: layout.basket,
    bounds,
    obstacles,
    solved: false,
  };
}

function pushFromPlayer(yarn, player) {
  if (Math.abs(player.y - yarn.y) > 0.3) return;
  let dx = yarn.x - player.x;
  let dz = yarn.z - player.z;
  let gap = Math.hypot(dx, dz);
  const reach = R + PLAYER.halfWidth + 0.03;
  if (gap >= reach) return;
  if (gap < 1e-4) {
    dx = -Math.sin(player.yaw);
    dz = -Math.cos(player.yaw);
    gap = 1;
  }
  const nx = dx / gap;
  const nz = dz / gap;
  const along = (player.vx + player.dashX) * nx + (player.vz + player.dashZ) * nz;
  const wanted = Math.min(RULES.maxSpeed, Math.max(0, along) * RULES.carry + RULES.nudge);
  const current = yarn.vx * nx + yarn.vz * nz;
  if (current < wanted) {
    yarn.vx += nx * (wanted - current);
    yarn.vz += nz * (wanted - current);
  }
}

/** Distance from the ball's centre to a box in plan, with the direction pointing away from it. */
function clearance(yarn, c) {
  const px = Math.max(c.x0, Math.min(c.x1, yarn.x));
  const pz = Math.max(c.z0, Math.min(c.z1, yarn.z));
  return { dx: yarn.x - px, dz: yarn.z - pz, distance: Math.hypot(yarn.x - px, yarn.z - pz) };
}

function bounce(yarn, nx, nz) {
  const into = yarn.vx * nx + yarn.vz * nz;
  if (into >= 0) return;
  yarn.vx -= (1 + RULES.restitution) * into * nx;
  yarn.vz -= (1 + RULES.restitution) * into * nz;
}

function collide(yarn) {
  const { bounds } = yarn;
  if (yarn.x < bounds.x0 + R) {
    yarn.x = bounds.x0 + R;
    bounce(yarn, 1, 0);
  } else if (yarn.x > bounds.x1 - R) {
    yarn.x = bounds.x1 - R;
    bounce(yarn, -1, 0);
  }
  if (yarn.z < bounds.z0 + R) {
    yarn.z = bounds.z0 + R;
    bounce(yarn, 0, 1);
  } else if (yarn.z > bounds.z1 - R) {
    yarn.z = bounds.z1 - R;
    bounce(yarn, 0, -1);
  }
  for (const c of yarn.obstacles) {
    const { dx, dz, distance } = clearance(yarn, c);
    if (distance >= R) continue;
    if (distance < 1e-5) {
      // Centre ended up inside the box: leave by the way it came.
      const speed = Math.hypot(yarn.vx, yarn.vz) || 1;
      yarn.x -= (yarn.vx / speed) * R;
      yarn.z -= (yarn.vz / speed) * R;
      yarn.vx *= -RULES.restitution;
      yarn.vz *= -RULES.restitution;
      continue;
    }
    const nx = dx / distance;
    const nz = dz / distance;
    yarn.x += nx * (R - distance);
    yarn.z += nz * (R - distance);
    bounce(yarn, nx, nz);
  }
}

/** True when the resting ball is hard against something, where a cat cannot get round behind it. */
function isCornered(yarn) {
  const { bounds } = yarn;
  const margin = R + RULES.stuckMargin;
  if (yarn.x < bounds.x0 + margin || yarn.x > bounds.x1 - margin || yarn.z < bounds.z0 + margin || yarn.z > bounds.z1 - margin) {
    return true;
  }
  return yarn.obstacles.some((c) => clearance(yarn, c).distance < margin);
}

export function updateYarn(yarn, g, dt, events) {
  if (yarn.solved) return;
  pushFromPlayer(yarn, g.player);

  const speed = Math.hypot(yarn.vx, yarn.vz);
  const steps = Math.max(1, Math.ceil((speed * dt) / MAX_SUBSTEP));
  for (let i = 0; i < steps; i += 1) {
    yarn.x += (yarn.vx * dt) / steps;
    yarn.z += (yarn.vz * dt) / steps;
    collide(yarn);
  }
  yarn.roll += speed * dt;
  const drag = Math.exp(-RULES.friction * dt);
  yarn.vx *= drag;
  yarn.vz *= drag;
  if (Math.hypot(yarn.vx, yarn.vz) < STOP_SPEED) {
    yarn.vx = 0;
    yarn.vz = 0;
  }

  const { basket } = yarn;
  if (Math.hypot(yarn.x - basket.x, yarn.z - basket.z) < basket.r) {
    Object.assign(yarn, { x: basket.x, z: basket.z, vx: 0, vz: 0, solved: true });
    events.push({ type: 'puzzleSolved', id: 'yarn', award: awardFlat(g.score, RULES.donePoints) });
    return;
  }
  const resting = yarn.vx === 0 && yarn.vz === 0;
  yarn.rest = resting && isCornered(yarn) ? yarn.rest + dt : 0;
  if (yarn.rest > RULES.stuckTime) {
    Object.assign(yarn, { x: yarn.home.x, z: yarn.home.z, rest: 0 });
    events.push({ type: 'yarnReset' });
  }
}
