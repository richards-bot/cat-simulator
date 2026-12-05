import { FLAP, RIVAL } from './config.js';
import { followPath, isFree, randomFreePoint, setPath } from './nav.js';

const HALF_PI = Math.PI / 2;

export function createRival(delay) {
  return {
    state: 'outside',
    phase: null,
    x: FLAP.outsideX,
    y: 0,
    z: FLAP.z,
    heading: HALF_PI,
    delay,
    timer: 0,
    phaseTimer: 0,
    replan: 0,
    hp: RIVAL.fightHp,
    fightTimer: 0,
    catchCooldown: 0,
    lungeX: 0,
    lungeZ: 0,
    path: null,
    pathIndex: 0,
    moving: false,
  };
}

const distanceTo = (r, target) => Math.hypot(target.x - r.x, target.z - r.z);

function face(r, target) {
  const dx = target.x - r.x;
  const dz = target.z - r.z;
  if (Math.hypot(dx, dz) > 0.01) r.heading = Math.atan2(dx, dz);
}

/** Re-plans towards a target every `interval` seconds, then walks the path. */
function chase(r, grid, target, speed, interval, dt) {
  r.replan -= dt;
  if (r.replan <= 0 || !r.path) {
    setPath(r, grid, target);
    r.replan = interval;
  }
  followPath(r, speed, dt);
  r.moving = true;
}

export function befriend(r) {
  r.state = 'friend';
  r.phase = null;
  r.path = null;
  r.catchCooldown = 3;
}

export function startFight(r) {
  r.state = 'fight';
  r.phase = 'circle';
  r.phaseTimer = 0;
  r.fightTimer = RIVAL.fightTimeout;
  r.hp = RIVAL.fightHp;
  r.path = null;
}

function runForTheFlap(r, grid) {
  r.state = 'fleeing';
  r.phase = null;
  setPath(r, grid, { x: FLAP.insideX, z: FLAP.z });
}

export function canBeHit(r) {
  return r.state === 'fight' && r.phase !== 'stagger';
}

/** Applies a pounce hit. Returns true when the rival is beaten and runs away. */
export function damageRival(r, grid, rng) {
  r.hp -= 1;
  if (r.hp <= 0) {
    runForTheFlap(r, grid);
    return true;
  }
  r.phase = 'stagger';
  r.phaseTimer = RIVAL.staggerTime;
  setPath(r, grid, randomFreePoint(grid, rng));
  return false;
}

/**
 * Biscuit cannot leave the home flat, so while the player is out he sits by the flap they must
 * come back through. Nothing about the encounter advances until they can actually meet.
 */
function waitByTheFlap(r, grid, dt) {
  const post = { x: FLAP.insideX, z: FLAP.z };
  if (distanceTo(r, post) > RIVAL.flapWaitRadius) {
    chase(r, grid, post, RIVAL.walkSpeed, 1, dt);
    return;
  }
  r.path = null;
  r.heading = HALF_PI;
}

function updateWaiting(r, world, dt, events) {
  if (world.playerAway) {
    waitByTheFlap(r, world.grid, dt);
    return;
  }
  r.timer += dt;
  if (distanceTo(r, world.player) < RIVAL.choiceRadius || r.timer > RIVAL.forceChoiceTime) {
    r.state = 'choice';
    r.path = null;
    face(r, world.player);
    events.push({ type: 'rivalChoice' });
    return;
  }
  if (r.timer > RIVAL.settleTime) chase(r, world.grid, world.player, RIVAL.walkSpeed, 1, dt);
  else face(r, world.player);
}

function nearestMouse(r, mice) {
  let best = null;
  let bestDistance = Infinity;
  for (const mouse of mice) {
    const distance = distanceTo(r, mouse);
    if (distance < bestDistance) {
      bestDistance = distance;
      best = mouse;
    }
  }
  return best;
}

function updateFriend(r, world, dt, events) {
  r.catchCooldown = Math.max(0, r.catchCooldown - dt);
  const prey = r.catchCooldown === 0 ? nearestMouse(r, world.mice) : null;
  if (prey) {
    chase(r, world.grid, prey, RIVAL.friendSpeed, 0.4, dt);
    if (distanceTo(r, prey) < RIVAL.friendCatchRadius) {
      r.catchCooldown = RIVAL.friendCatchCooldown;
      r.path = null;
      events.push({ type: 'friendCatch', mouse: prey });
    }
    return;
  }
  const gap = distanceTo(r, world.player);
  if (gap > RIVAL.friendFollowDistance) {
    chase(r, world.grid, world.player, gap > 4 ? RIVAL.friendSpeed : RIVAL.walkSpeed, 0.6, dt);
  } else {
    r.path = null;
    face(r, world.player);
  }
}

function updateLunge(r, world, dt, events) {
  const step = RIVAL.lungeSpeed * dt;
  const nextX = r.x + r.lungeX * step;
  const nextZ = r.z + r.lungeZ * step;
  r.phaseTimer += dt;
  if (isFree(world.grid, nextX, nextZ)) {
    r.x = nextX;
    r.z = nextZ;
    r.moving = true;
  } else {
    r.phaseTimer = RIVAL.lungeTime;
  }
  const { player } = world;
  const connects =
    distanceTo(r, player) < RIVAL.lungeRadius &&
    Math.abs(player.y - r.y) < RIVAL.lungeHeightTolerance &&
    player.invuln <= 0;
  if (connects) events.push({ type: 'playerHit', dirX: r.lungeX, dirZ: r.lungeZ });
  if (connects || r.phaseTimer >= RIVAL.lungeTime) {
    r.phase = 'recover';
    r.phaseTimer = 0;
  }
}

function updateCircle(r, world, dt, events) {
  chase(r, world.grid, world.player, RIVAL.fightSpeed, 0.4, dt);
  r.phaseTimer += dt;
  const gap = distanceTo(r, world.player);
  const inRange = gap < 1.7 && r.phaseTimer > 0.6;
  if (!inRange && r.phaseTimer <= 3) return;
  if (gap > 4) {
    r.phaseTimer = 0.6;
    return;
  }
  r.phase = 'windup';
  r.phaseTimer = 0;
  r.path = null;
  events.push({ type: 'rivalHiss' });
}

function updateWindup(r, world, dt, events) {
  face(r, world.player);
  r.phaseTimer += dt;
  if (r.phaseTimer < RIVAL.windupTime) return;
  const dx = world.player.x - r.x;
  const dz = world.player.z - r.z;
  const length = Math.hypot(dx, dz) || 1;
  r.lungeX = dx / length;
  r.lungeZ = dz / length;
  r.phase = 'lunge';
  r.phaseTimer = 0;
  events.push({ type: 'rivalLunge' });
}

function updateFight(r, world, dt, events) {
  r.fightTimer -= dt;
  if (r.fightTimer <= 0) {
    runForTheFlap(r, world.grid);
    events.push({ type: 'fightTimeout' });
    return;
  }
  if (r.phase === 'circle') updateCircle(r, world, dt, events);
  else if (r.phase === 'windup') updateWindup(r, world, dt, events);
  else if (r.phase === 'lunge') updateLunge(r, world, dt, events);
  else if (r.phase === 'recover') {
    r.phaseTimer += dt;
    if (r.phaseTimer >= RIVAL.recoverTime) {
      r.phase = 'circle';
      r.phaseTimer = 0;
    }
  } else {
    followPath(r, RIVAL.friendSpeed, dt);
    r.moving = true;
    r.phaseTimer -= dt;
    if (r.phaseTimer <= 0) {
      r.phase = 'circle';
      r.phaseTimer = 0;
    }
  }
}

/**
 * world: { grid, rng, player, mice, elapsed, playerAway } — `playerAway` is true while the
 * player is somewhere the rival cannot follow (the yard or the upstairs flat).
 * Scoring is left to the caller; this only moves the cat and reports events.
 */
export function updateRival(r, world, dt) {
  const events = [];
  r.moving = false;
  switch (r.state) {
    case 'outside':
      if (world.elapsed >= r.delay) {
        r.state = 'entering';
        events.push({ type: 'rivalEnter' });
      }
      break;
    case 'entering':
      r.x += RIVAL.entrySpeed * dt;
      r.moving = true;
      if (r.x >= FLAP.insideX) {
        r.x = FLAP.insideX;
        r.state = 'waiting';
        r.timer = 0;
      }
      break;
    case 'waiting':
      updateWaiting(r, world, dt, events);
      break;
    case 'friend':
      updateFriend(r, world, dt, events);
      break;
    case 'fight':
      updateFight(r, world, dt, events);
      break;
    case 'fleeing':
      r.moving = true;
      if (followPath(r, RIVAL.fleeSpeed, dt)) {
        r.state = 'exiting';
        r.z = FLAP.z;
        r.heading = -HALF_PI;
      }
      break;
    case 'exiting':
      r.x -= RIVAL.fleeSpeed * 0.6 * dt;
      r.moving = true;
      if (r.x <= FLAP.outsideX) {
        r.state = 'gone';
        events.push({ type: 'rivalGone' });
      }
      break;
    default:
      break;
  }
  return events;
}
