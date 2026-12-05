import { MOUSE } from './config.js';
import { cellCenter, followPath, nearestFreeCell, randomFreePoint, setPath } from './nav.js';

const FLEE_CANDIDATES = 10;
const FLEE_REPLAN = 0.6;
const CALM_DELAY = 1.2;
const TOWARDS_CAT_PENALTY = 6;

export function createMouse(id, hole, grid, rng) {
  const start = cellCenter(grid, nearestFreeCell(grid, hole.x + hole.nx * 0.4, hole.z + hole.nz * 0.4));
  return {
    id,
    x: start.x,
    y: grid.y ?? 0,
    z: start.z,
    heading: Math.atan2(hole.nx, hole.nz),
    state: 'wander',
    pause: rng.range(0.2, 1.5),
    path: null,
    pathIndex: 0,
    replan: 0,
    calm: 0,
    startle: 0,
    moving: false,
  };
}

function chooseFleeTarget(mouse, grid, rng, cat) {
  let best = null;
  let bestScore = -Infinity;
  const toCatX = cat.x - mouse.x;
  const toCatZ = cat.z - mouse.z;
  const toCat = Math.hypot(toCatX, toCatZ) || 1;
  for (let i = 0; i < FLEE_CANDIDATES; i += 1) {
    const point = randomFreePoint(grid, rng);
    const dx = point.x - mouse.x;
    const dz = point.z - mouse.z;
    const travel = Math.hypot(dx, dz) || 1;
    const towardsCat = (dx * toCatX + dz * toCatZ) / (travel * toCat);
    const score =
      Math.hypot(point.x - cat.x, point.z - cat.z) -
      0.4 * travel -
      (towardsCat > 0.3 ? TOWARDS_CAT_PENALTY : 0);
    if (score > bestScore) {
      bestScore = score;
      best = point;
    }
  }
  return best;
}

function chooseWanderTarget(mouse, grid, rng) {
  for (let i = 0; i < 8; i += 1) {
    const point = randomFreePoint(grid, rng);
    const distance = Math.hypot(point.x - mouse.x, point.z - mouse.z);
    if (distance > 1 && distance < 5) return point;
  }
  return randomFreePoint(grid, rng);
}

function flee(mouse, world, dt, distance, seen) {
  const { grid, rng, player } = world;
  if (mouse.startle > 0) {
    mouse.startle -= dt;
    mouse.moving = false;
    return;
  }
  mouse.replan -= dt;
  if (!mouse.path || mouse.replan <= 0) {
    setPath(mouse, grid, chooseFleeTarget(mouse, grid, rng, player));
    mouse.replan = FLEE_REPLAN;
  }
  followPath(mouse, MOUSE.fleeSpeed, dt);
  mouse.moving = true;
  if (seen && distance <= MOUSE.calmRadius) {
    mouse.calm = 0;
    return;
  }
  mouse.calm += dt;
  if (mouse.calm > CALM_DELAY) {
    mouse.state = 'wander';
    mouse.path = null;
    mouse.pause = rng.range(0.5, 1.5);
  }
}

function wander(mouse, world, dt) {
  const { grid, rng } = world;
  if (mouse.path) {
    mouse.moving = true;
    if (followPath(mouse, MOUSE.wanderSpeed, dt)) mouse.pause = rng.range(0.6, 2.5);
    return;
  }
  mouse.moving = false;
  mouse.pause -= dt;
  if (mouse.pause <= 0) setPath(mouse, grid, chooseWanderTarget(mouse, grid, rng));
}

/** world: { grid, rng, player }. Returns events such as { type: 'mouseAlert' }. */
export function updateMouse(mouse, world, dt) {
  const events = [];
  const { player } = world;
  const distance = Math.hypot(mouse.x - player.x, mouse.z - player.z);
  // Mice only notice a cat on their own storey, and not one perched well above them.
  const rise = player.y - mouse.y;
  const seen = rise < MOUSE.sightHeight && rise > -MOUSE.sightDepth;

  if (mouse.state !== 'flee' && seen && distance < MOUSE.alertRadius) {
    mouse.state = 'flee';
    mouse.startle = MOUSE.startleTime;
    mouse.replan = 0;
    mouse.calm = 0;
    mouse.path = null;
    events.push({ type: 'mouseAlert', mouse });
  }
  if (mouse.state === 'flee') flee(mouse, world, dt, distance, seen);
  else wander(mouse, world, dt);
  return events;
}
