// Tunable gameplay constants. Distances are metres, times are seconds.

export const WORLD = Object.freeze({
  minX: -7,
  maxX: 7,
  minZ: -5,
  maxZ: 5,
  ceiling: 2.6,
});

export const PLAYER = Object.freeze({
  halfWidth: 0.14,
  height: 0.3,
  eyeHeight: 0.24,
  walkSpeed: 2.8,
  sprintSpeed: 4.4,
  jumpSpeed: 5.5,
  gravity: 12,
  groundAccel: 14,
  airAccel: 6,
  stepHeight: 0.13,
  coyoteTime: 0.1,
  pounceSpeed: 6.5,
  pounceHop: 2.2,
  pounceDuration: 0.45,
  pounceCooldown: 0.8,
  dashDecay: 6,
  eatDuration: 0.5,
  eatSlowdown: 0.3,
  eatReach: 0.75,
  eatHeightTolerance: 0.35,
  start: Object.freeze({ x: -3, y: 0, z: -1.6, yaw: Math.PI, pitch: 0 }),
});

export const MOUSE = Object.freeze({
  count: 4,
  points: 25,
  aerialBonus: 10,
  aerialMinHeight: 0.35,
  wanderSpeed: 1.0,
  fleeSpeed: 3.3,
  // Mice freeze for a beat when they spot the cat, which gives a quick pounce a fair chance.
  startleTime: 0.25,
  alertRadius: 2.2,
  calmRadius: 3.6,
  // A cat perched above this height is out of a mouse's sight: ambush from furniture.
  sightHeight: 0.7,
  catchRadius: 0.6,
  catchMaxHeight: 0.6,
  respawnMin: 6,
  respawnMax: 10,
});

export const SCORE = Object.freeze({
  target: 300,
  comboWindow: 6,
  comboStep: 0.25,
  comboMaxMultiplier: 2,
  boostMultiplier: 2,
});

export const ROUND = Object.freeze({
  duration: 210,
  rivalDelay: 40,
  warningTime: 10,
});

export const RIVAL = Object.freeze({
  name: 'Biscuit',
  walkSpeed: 1.6,
  entrySpeed: 1.3,
  settleTime: 3,
  choiceRadius: 2,
  forceChoiceTime: 18,
  befriendPoints: 40,
  friendSpeed: 3.7,
  friendCatchPoints: 10,
  friendCatchCooldown: 9,
  friendCatchRadius: 0.4,
  friendFollowDistance: 1.6,
  fightHp: 3,
  fightTimeout: 45,
  fightSpeed: 2.4,
  hitPoints: 20,
  winPoints: 100,
  boostDuration: 30,
  hitPenalty: 15,
  hitRadius: 0.75,
  hitHeightTolerance: 0.6,
  windupTime: 0.7,
  lungeTime: 0.4,
  lungeSpeed: 6,
  lungeRadius: 0.5,
  lungeHeightTolerance: 0.45,
  recoverTime: 1.0,
  staggerTime: 0.8,
  fleeSpeed: 5,
  playerInvulnTime: 1.2,
  knockback: 4,
});

// The cat flap sits in the front door on the west wall of the living room.
export const FLAP = Object.freeze({
  x: -7,
  z: 0,
  y0: 0.04,
  y1: 0.4,
  width: 0.36,
  outsideX: -7.9,
  insideX: -6.1,
});

export const RANKS = Object.freeze([
  { min: 500, title: 'Legendary Mouser', emoji: '👑' },
  { min: 300, title: 'Top Cat', emoji: '😼' },
  { min: 150, title: 'House Cat', emoji: '🐱' },
  { min: 0, title: 'Sleepy Kitten', emoji: '😴' },
]);
