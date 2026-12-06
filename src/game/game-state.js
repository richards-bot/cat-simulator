import { EXPLORE, MOUSE, PLAYER, RIVAL, ROUND, UPPER, ZOOMIES } from './config.js';
import { createGary, dropGift, garyAction, updateGary } from './gary.js';
import { buildColliders, flaps, foodSpots, garySpot, giftSpots, knockSpots, litterSpots, mouseHoles, napSpots, scratchSpots, upperMouseHoles, zoneAt } from './layout/index.js';
import { createLitter, digest, interruptLitter, isGoing, litterAction, updateLitter } from './litter.js';
import { createMouse, updateMouse } from './mice.js';
import { createMischief, mischiefAction, updateMischief } from './mischief.js';
import { createNaps, interruptNap, updateNaps } from './naps.js';
import { buildNavGrid } from './nav.js';
import { createPlayer, stepPlayer } from './physics.js';
import { PUZZLE_IDS, createPuzzles, puzzleAction, updatePuzzles } from './puzzles/index.js';
import { befriend, canBeHit, createRival, damageRival, startFight, updateRival } from './rival.js';
import { createRng } from './rng.js';
import { award, awardFlat, checkGoal, createScore, penalize, rankFor, tickScore } from './scoring.js';

const POUNCE_LANDING_GRACE = 0.12;

const PUZZLE_SEED_SALT = 0x9e3779b9;
const UPPER_SEED_SALT = 0x51ed270b;
const FLAP_HALF_DEPTH = 0.6;
// Floor area the upstairs mice may use: the whole flat, one storey up, minus the stairwell hole.
const UPPER_NAV_BOUNDS = Object.freeze({ minX: -24.25, maxX: -11.5, minZ: -7.75, maxZ: 2.75, y: UPPER.y, needsFloor: true });

// The world never changes, so collision and navigation data are built once.
let cachedWorld = null;
function getWorld() {
  if (!cachedWorld) {
    const colliders = buildColliders();
    cachedWorld = { colliders, grid: buildNavGrid(colliders), upperGrid: buildNavGrid(colliders, UPPER_NAV_BOUNDS) };
  }
  return cachedWorld;
}

/** Mice live on one storey each; every storey has its own floor grid, holes and dice. */
function spawnMouse(g, level, hole = level.rng.pick(level.holes)) {
  const mouse = createMouse(g.nextMouseId, hole, level.grid, level.rng);
  mouse.level = level.id;
  g.nextMouseId += 1;
  g.mice.push(mouse);
  return mouse;
}

const levelOf = (g, mouse) => g.levels.find((level) => level.id === mouse.level);

/** options: { seed, duration, rivalDelay } — all optional. */
export function createGame(options = {}) {
  const { colliders, grid, upperGrid } = getWorld();
  const duration = options.duration ?? ROUND.duration;
  const seed = options.seed ?? Date.now();
  const rng = createRng(seed);
  const g = {
    mode: 'playing',
    elapsed: 0,
    remaining: duration,
    duration,
    colliders,
    grid,
    rng,
    // The home flat shares the main dice, so adding a storey did not change how its mice behave.
    levels: [
      { id: 'home', grid, y: 0, holes: mouseHoles, rng, count: MOUSE.count },
      { id: 'upper', grid: upperGrid, y: UPPER.y, holes: upperMouseHoles, rng: createRng(seed ^ UPPER_SEED_SALT), count: MOUSE.upperCount },
    ],
    player: { ...createPlayer(), pounceTimer: 0, pounceCooldown: 0, pounceStartY: 0, eatTimer: 0, invuln: 0 },
    foods: foodSpots.map((spot) => ({ ...spot, eaten: false, stolen: false })),
    mice: [],
    respawns: [],
    nextMouseId: 1,
    rival: createRival(options.rivalDelay ?? ROUND.rivalDelay),
    score: createScore(),
    boost: 0,
    naps: createNaps(napSpots),
    puzzles: createPuzzles(createRng(seed ^ PUZZLE_SEED_SALT), colliders),
    gary: createGary(garySpot, giftSpots),
    mischief: createMischief(knockSpots, scratchSpots),
    litter: createLitter(litterSpots),
    zoomies: 0,
    zone: 'home',
    visited: { home: true, yard: false, upper: false },
    flapSides: flaps.map(() => 0),
    stats: {
      foodsEaten: 0,
      miceCaught: 0,
      friendCatches: 0,
      hitsTaken: 0,
      rivalOutcome: 'none',
      spotsFound: 0,
      napsTaken: 0,
      puzzlesSolved: 0,
      giftsGiven: 0,
      garyFlops: 0,
      knockedOff: 0,
      zoomies: 0,
      litterTrips: 0,
      litterBuried: 0,
      litterLeft: 0,
    },
  };
  for (const level of g.levels) {
    for (let i = 0; i < level.count; i += 1) spawnMouse(g, level, level.holes[i % level.holes.length]);
  }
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
  digest(g, events);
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
  // Mid-business and while burying, the button belongs to the litter and nothing else.
  if (g.litter.phase !== 'idle') {
    litterAction(g, events);
    return;
  }
  const food = p.eatTimer <= 0 ? findEdibleFood(g) : null;
  if (food) eat(g, food, events);
  else if (puzzleAction(g, events) || garyAction(g, events) || mischiefAction(g, events) || litterAction(g, events)) p.pounceCooldown = Math.max(p.pounceCooldown, PLAYER.pounceCooldown / 2);
  else if (p.pounceCooldown <= 0) pounce(g, events);
}

function removeMouse(g, mouse) {
  const level = levelOf(g, mouse);
  g.mice = g.mice.filter((other) => other !== mouse);
  g.respawns = [...g.respawns, { time: level.rng.range(MOUSE.respawnMin, MOUSE.respawnMax), level }];
}

function resolvePounce(g, events) {
  const p = g.player;
  if (p.pounceTimer <= 0) return;
  const caught = g.mice.filter((m) => {
    const rise = p.y - m.y;
    return rise < MOUSE.catchMaxHeight && rise > -MOUSE.catchMaxHeight && Math.hypot(m.x - p.x, m.z - p.z) < MOUSE.catchRadius;
  });
  for (const mouse of caught) {
    const aerial = p.pounceStartY - mouse.y >= MOUSE.aerialMinHeight;
    const base = MOUSE.points + (aerial ? MOUSE.aerialBonus : 0);
    removeMouse(g, mouse);
    g.stats.miceCaught += 1;
    events.push({ type: 'catch', mouse, aerial, award: award(g.score, base, { boost: g.boost > 0 }) });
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
  for (const level of g.levels) {
    const world = { grid: level.grid, rng: level.rng, player: g.player };
    for (const mouse of g.mice) if (mouse.level === level.id) events.push(...updateMouse(mouse, world, dt));
  }
  const waiting = g.respawns.map((entry) => ({ ...entry, time: entry.time - dt }));
  g.respawns = waiting.filter((entry) => entry.time > 0);
  for (const entry of waiting) {
    if (entry.time <= 0) events.push({ type: 'mouseSpawn', mouse: spawnMouse(g, entry.level) });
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
  interruptNap(g, events);
  interruptLitter(g, events);
  dropGift(g, events);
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
  // Biscuit never leaves the home flat, so he only ever hunts the mice that live there, and he
  // cannot put his question to a player who is out in the yard or upstairs.
  const world = {
    grid: g.grid,
    rng: g.rng,
    player: g.player,
    elapsed: g.elapsed,
    mice: g.mice.filter((m) => m.level === 'home'),
    playerAway: g.zone !== 'home',
  };
  for (const event of updateRival(g.rival, world, dt)) {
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

/** Reports going through a cat flap, and the first visit to each part of the world. */
function trackTravel(g, events) {
  const p = g.player;
  flaps.forEach((flap, i) => {
    const inTunnel = Math.abs(p.z - flap.z) < flap.width / 2 && p.y > flap.y0 - 0.2 && p.y < flap.y1 && Math.abs(p.x - flap.x) < FLAP_HALF_DEPTH;
    const side = inTunnel ? Math.sign(p.x - flap.x) : 0;
    const before = g.flapSides[i];
    if (side !== 0 && before !== 0 && side !== before) events.push({ type: 'flapPass', flap: flap.id, direction: side < 0 ? 'west' : 'east' });
    g.flapSides[i] = side;
  });
  const zone = zoneAt(p.x);
  if (zone === g.zone) return;
  g.zone = zone;
  const first = !g.visited[zone];
  g.visited[zone] = true;
  events.push({ type: 'zoneEnter', zone, first, award: first ? awardFlat(g.score, EXPLORE.zonePoints) : null });
}

function movementIntent(g, input) {
  const p = g.player;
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
    speedScale: (p.eatTimer > 0 ? PLAYER.eatSlowdown : 1) * (g.zoomies > 0 ? ZOOMIES.speedScale : 1),
  };
}

const STILL = Object.freeze({ wishX: 0, wishZ: 0, sprint: false, jump: false, speedScale: 1 });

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
    spotsFound: g.stats.spotsFound,
    napsTaken: g.stats.napsTaken,
    napsTotal: g.naps.spots.length,
    puzzlesSolved: g.stats.puzzlesSolved,
    puzzlesTotal: PUZZLE_IDS.length,
    giftsGiven: g.stats.giftsGiven,
    giftsTotal: g.gary.gifts.length,
    garyFlops: g.stats.garyFlops,
    knockedOff: g.stats.knockedOff,
    knockTotal: g.mischief.items.length,
    zoomies: g.stats.zoomies,
    litterTrips: g.stats.litterTrips,
    litterBuried: g.stats.litterBuried,
    litterLeft: g.stats.litterLeft,
    litterPending: g.litter.phase === 'burying' ? 1 : 0,
    zonesVisited: Object.values(g.visited).filter(Boolean).length,
  };
}

/**
 * Advances the simulation. input: { moveX, moveZ, yaw, pitch, sprint, jump, action, nap }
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
  // A cat that is mid-business neither naps nor wanders off.
  const busy = updateLitter(g, input, dt, events);
  const asleep = !busy && updateNaps(g, input, dt, events);
  if (input.action && !asleep) handleAction(g, events);
  events.push(...stepPlayer(p, g.colliders, asleep || isGoing(g) ? STILL : movementIntent(g, input), dt));
  resolvePounce(g, events);
  updatePuzzles(g, dt, events);
  updateGary(g, dt, events);
  updateMischief(g, dt, events);
  trackTravel(g, events);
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
