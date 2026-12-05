import { MOUSE, PLAYER, RIVAL, ROUND } from './config.js';
import { buildColliders, foodSpots, mouseHoles } from './layout/index.js';
import { createMouse, updateMouse } from './mice.js';
import { buildNavGrid } from './nav.js';
import { createPlayer, stepPlayer } from './physics.js';
import { befriend, canBeHit, createRival, damageRival, startFight, updateRival } from './rival.js';
import { createRng } from './rng.js';
import { award, awardFlat, checkGoal, createScore, penalize, rankFor, tickScore } from './scoring.js';

const POUNCE_LANDING_GRACE = 0.12;

// The flat never changes, so collision and navigation data are built once.
let cachedWorld = null;
function getWorld() {
  if (!cachedWorld) {
    const colliders = buildColliders();
    cachedWorld = { colliders, grid: buildNavGrid(colliders) };
  }
  return cachedWorld;
}

function spawnMouse(g, hole = g.rng.pick(mouseHoles)) {
  const mouse = createMouse(g.nextMouseId, hole, g.grid, g.rng);
  g.nextMouseId += 1;
  g.mice.push(mouse);
  return mouse;
}

/** options: { seed, duration, rivalDelay } — all optional. */
export function createGame(options = {}) {
  const { colliders, grid } = getWorld();
  const duration = options.duration ?? ROUND.duration;
  const g = {
    mode: 'playing',
    elapsed: 0,
    remaining: duration,
    duration,
    colliders,
    grid,
    rng: createRng(options.seed),
    player: { ...createPlayer(), pounceTimer: 0, pounceCooldown: 0, pounceStartY: 0, eatTimer: 0, invuln: 0 },
    foods: foodSpots.map((spot) => ({ ...spot, eaten: false, stolen: false })),
    mice: [],
    respawns: [],
    nextMouseId: 1,
    rival: createRival(options.rivalDelay ?? ROUND.rivalDelay),
    score: createScore(),
    boost: 0,
    stats: { foodsEaten: 0, miceCaught: 0, friendCatches: 0, hitsTaken: 0, rivalOutcome: 'none' },
  };
  for (let i = 0; i < MOUSE.count; i += 1) spawnMouse(g, mouseHoles[i % mouseHoles.length]);
  return g;
}

/** The uneaten food the cat can reach right now, if any. */
export function findEdibleFood(g) {
  const { player } = g;
  let best = null;
  let bestDistance = PLAYER.eatReach;
  for (const food of g.foods) {
    if (food.eaten || Math.abs(food.y - player.y) > PLAYER.eatHeightTolerance) continue;
    const distance = Math.hypot(food.x - player.x, food.z - player.z);
    if (distance < bestDistance) {
      bestDistance = distance;
      best = food;
    }
  }
  return best;
}

function eat(g, food, events) {
  food.eaten = true;
  g.player.eatTimer = PLAYER.eatDuration;
  g.stats.foodsEaten += 1;
  events.push({ type: 'eat', food, award: award(g.score, food.points, { boost: g.boost > 0 }) });
}

function pounce(g, events) {
  const p = g.player;
  p.dashX = -Math.sin(p.yaw) * PLAYER.pounceSpeed;
  p.dashZ = -Math.cos(p.yaw) * PLAYER.pounceSpeed;
  if (p.onGround) {
    p.vy = PLAYER.pounceHop;
    p.onGround = false;
  }
  p.pounceTimer = PLAYER.pounceDuration;
  p.pounceCooldown = PLAYER.pounceCooldown;
  p.pounceStartY = p.y;
  events.push({ type: 'pounce' });
}

function handleAction(g, events) {
  const p = g.player;
  const food = p.eatTimer <= 0 ? findEdibleFood(g) : null;
  if (food) eat(g, food, events);
  else if (p.pounceCooldown <= 0) pounce(g, events);
}

function removeMouse(g, mouse) {
  g.mice = g.mice.filter((other) => other !== mouse);
  g.respawns = [...g.respawns, g.rng.range(MOUSE.respawnMin, MOUSE.respawnMax)];
}

function resolvePounce(g, events) {
  const p = g.player;
  if (p.pounceTimer <= 0) return;
  if (p.y < MOUSE.catchMaxHeight) {
    const caught = g.mice.filter((m) => Math.hypot(m.x - p.x, m.z - p.z) < MOUSE.catchRadius);
    for (const mouse of caught) {
      const aerial = p.pounceStartY >= MOUSE.aerialMinHeight;
      const base = MOUSE.points + (aerial ? MOUSE.aerialBonus : 0);
      removeMouse(g, mouse);
      g.stats.miceCaught += 1;
      events.push({ type: 'catch', mouse, aerial, award: award(g.score, base, { boost: g.boost > 0 }) });
    }
  }
  const r = g.rival;
  const reachesRival =
    canBeHit(r) &&
    Math.hypot(r.x - p.x, r.z - p.z) < RIVAL.hitRadius &&
    Math.abs(r.y - p.y) < RIVAL.hitHeightTolerance;
  if (!reachesRival) return;
  p.pounceTimer = 0;
  const defeated = damageRival(r, g.grid, g.rng);
  events.push({ type: 'rivalHit', hp: r.hp, award: awardFlat(g.score, RIVAL.hitPoints) });
  if (!defeated) return;
  g.boost = RIVAL.boostDuration;
  g.stats.rivalOutcome = 'fightWon';
  events.push({ type: 'fightWon', award: awardFlat(g.score, RIVAL.winPoints) });
}

function updateMice(g, dt, events) {
  for (const mouse of g.mice) events.push(...updateMouse(mouse, g, dt));
  const waiting = g.respawns.map((time) => time - dt);
  g.respawns = waiting.filter((time) => time > 0);
  for (let i = g.respawns.length; i < waiting.length; i += 1) {
    events.push({ type: 'mouseSpawn', mouse: spawnMouse(g) });
  }
}

function takeHit(g, hit, events) {
  const p = g.player;
  p.invuln = RIVAL.playerInvulnTime;
  p.dashX = hit.dirX * RIVAL.knockback;
  p.dashZ = hit.dirZ * RIVAL.knockback;
  p.vy = 2.5;
  p.onGround = false;
  g.stats.hitsTaken += 1;
  events.push({ type: 'playerHit', lost: penalize(g.score, RIVAL.hitPenalty) });
}

function loseFight(g, events) {
  const remaining = g.foods.filter((food) => !food.eaten);
  const stolen = remaining.reduce((best, food) => (!best || food.points > best.points ? food : best), null);
  if (stolen) {
    stolen.eaten = true;
    stolen.stolen = true;
  }
  g.stats.rivalOutcome = 'fightLost';
  events.push({ type: 'fightLost', food: stolen });
}

function updateRivalCat(g, dt, events) {
  for (const event of updateRival(g.rival, g, dt)) {
    if (event.type === 'rivalChoice') {
      g.mode = 'choice';
      events.push(event);
    } else if (event.type === 'friendCatch') {
      removeMouse(g, event.mouse);
      g.stats.friendCatches += 1;
      events.push({ ...event, award: awardFlat(g.score, RIVAL.friendCatchPoints) });
    } else if (event.type === 'playerHit') takeHit(g, event, events);
    else if (event.type === 'fightTimeout') loseFight(g, events);
    else events.push(event);
  }
}

function tickTimers(g, dt, events) {
  const p = g.player;
  const before = g.remaining;
  g.elapsed += dt;
  g.remaining = Math.max(0, g.remaining - dt);
  if (g.remaining > 0 && g.remaining <= ROUND.warningTime && Math.ceil(before) !== Math.ceil(g.remaining)) {
    events.push({ type: 'tick', seconds: Math.ceil(g.remaining) });
  }
  // A pounce stays live until the cat lands, so leaping off tall furniture still connects.
  if (p.pounceTimer > 0) p.pounceTimer = Math.max(p.onGround ? 0 : POUNCE_LANDING_GRACE, p.pounceTimer - dt);
  p.pounceCooldown = Math.max(0, p.pounceCooldown - dt);
  p.eatTimer = Math.max(0, p.eatTimer - dt);
  p.invuln = Math.max(0, p.invuln - dt);
  if (g.boost > 0) {
    g.boost = Math.max(0, g.boost - dt);
    if (g.boost === 0) events.push({ type: 'boostEnd' });
  }
  tickScore(g.score, dt);
}

function movementIntent(p, input) {
  const forwardX = -Math.sin(p.yaw);
  const forwardZ = -Math.cos(p.yaw);
  let wishX = forwardX * input.moveZ + -forwardZ * input.moveX;
  let wishZ = forwardZ * input.moveZ + forwardX * input.moveX;
  const length = Math.hypot(wishX, wishZ);
  if (length > 1) {
    wishX /= length;
    wishZ /= length;
  }
  return {
    wishX,
    wishZ,
    sprint: Boolean(input.sprint),
    jump: Boolean(input.jump),
    speedScale: p.eatTimer > 0 ? PLAYER.eatSlowdown : 1,
  };
}

export function summarize(g) {
  return {
    score: g.score.total,
    target: g.score.target,
    goalReached: g.score.goalReached,
    rank: rankFor(g.score.total),
    foodsEaten: g.stats.foodsEaten,
    foodsTotal: g.foods.length,
    miceCaught: g.stats.miceCaught,
    friendCatches: g.stats.friendCatches,
    hitsTaken: g.stats.hitsTaken,
    bestCombo: g.score.bestCombo,
    rivalOutcome: g.stats.rivalOutcome,
  };
}

/**
 * Advances the simulation. input: { moveX, moveZ, yaw, pitch, sprint, jump, action }
 * where moveX is strafe-right and moveZ is forward, both in -1..1.
 * Returns the list of events that happened, for audio/visual feedback.
 */
export function updateGame(g, input, dt) {
  if (g.mode !== 'playing') return [];
  const events = [];
  const p = g.player;
  p.yaw = input.yaw;
  p.pitch = input.pitch;

  tickTimers(g, dt, events);
  if (input.action) handleAction(g, events);
  events.push(...stepPlayer(p, g.colliders, movementIntent(p, input), dt));
  resolvePounce(g, events);
  updateMice(g, dt, events);
  updateRivalCat(g, dt, events);

  if (checkGoal(g.score)) events.push({ type: 'goalReached' });
  if (g.remaining <= 0) {
    g.mode = 'over';
    events.push({ type: 'gameOver', summary: summarize(g) });
  }
  return events;
}

/** Resolves the cat-flap encounter. choice: 'befriend' | 'fight'. */
export function chooseRival(g, choice) {
  if (g.mode !== 'choice') return [];
  g.mode = 'playing';
  if (choice === 'befriend') {
    befriend(g.rival);
    g.stats.rivalOutcome = 'friend';
    return [{ type: 'befriended', award: awardFlat(g.score, RIVAL.befriendPoints) }];
  }
  startFight(g.rival);
  g.stats.rivalOutcome = 'fighting';
  return [{ type: 'fightStart' }];
}
