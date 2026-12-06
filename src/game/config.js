// Tunable gameplay constants. Distances are metres, times are seconds.

// The home flat. The yard and the upstairs flat lie to the west of it (see layout/).
export const WORLD = Object.freeze({
  minX: -7,
  maxX: 7,
  minZ: -5,
  maxZ: 5,
  ceiling: 2.6,
  // Nothing may ever rise above this, indoors or out.
  skyLimit: 12,
});

// The upstairs flat sits one storey up; its rooms are described in layout/upper-*.js.
export const UPPER = Object.freeze({ y: 3, ceiling: 2.6 });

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
  // Walking off a ledge this low keeps the paws on the ground, so stairs descend smoothly.
  stepDown: 0.14,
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
  upperCount: 2,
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
  // ...and so is a cat a storey below (on the stairs under the upstairs floor).
  sightDepth: 1.5,
  catchRadius: 0.6,
  catchMaxHeight: 0.6,
  respawnMin: 6,
  respawnMax: 10,
});

export const SCORE = Object.freeze({
  target: 600,
  comboWindow: 6,
  comboStep: 0.25,
  comboMaxMultiplier: 2,
  boostMultiplier: 2,
});

export const ROUND = Object.freeze({
  duration: 480,
  rivalDelay: 45,
  warningTime: 10,
});

export const RIVAL = Object.freeze({
  name: 'Biscuit',
  walkSpeed: 1.6,
  entrySpeed: 1.3,
  settleTime: 3,
  choiceRadius: 2,
  forceChoiceTime: 18,
  // How close to the inside of the cat flap he sits while the player is out of the flat.
  flapWaitRadius: 0.25,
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

// The cat flap sits in the back door on the west wall of the living room and opens onto the yard.
export const FLAP = Object.freeze({
  x: -7.15,
  z: 0,
  y0: 0.04,
  y1: 0.46,
  width: 0.5,
  outsideX: -7.9,
  insideX: -6.1,
});

export const NAP = Object.freeze({
  duration: 2.5,
  findPoints: 5,
  allNappedBonus: 100,
  // How far outside a spot's radius (and above/below it) the cat may be and still count as "there".
  reachMargin: 0.12,
  heightTolerance: 0.15,
  cancelStick: 0.25,
});

// Gary lives upstairs. He is far too lazy to fight: he can only be nudged over and given presents.
export const GARY = Object.freeze({
  name: 'Gary',
  reach: 0.85,
  heightTolerance: 0.5,
  // A pounce has to land almost on top of him to bowl him over.
  pounceReach: 0.55,
  meetRadius: 2.4,
  rollTime: 0.7,
  bellyTime: 2.6,
  recoverTime: 1.1,
  // Only the first flop pays; after that it is just for fun.
  firstFlopPoints: 10,
  giftReach: 0.7,
  giftHeightTolerance: 0.4,
  allGiftsBonus: 50,
  carryAhead: 0.34,
  carryHeight: 0.04,
  // Presents he has been given are laid out in an arc in front of him.
  hoardRadius: 0.5,
  hoardSpread: 0.5,
});

// Things left near an edge. A cat standing on the same surface can bat each one off, once.
export const MISCHIEF = Object.freeze({ reach: 0.7, heightTolerance: 0.25, points: 10, allKnockedBonus: 40 });

// Scratching posts (official and otherwise). A few good rakes set off the zoomies.
export const SCRATCH = Object.freeze({
  reach: 1,
  heightTolerance: 0.3,
  strokes: 3,
  points: 15,
  cooldown: 20,
  // With a mouse this close (nearer than mice let a cat they can see get) the chase is on, and
  // the action stays a pounce.
  huntRadius: 1.5,
});

export const ZOOMIES = Object.freeze({ duration: 10, speedScale: 1.4 });

// Litter trays (and one flower planter). Snacks eaten are what there is to bury, so the supply of
// food is the limit on how often this can pay.
export const LITTER = Object.freeze({
  reach: 0.45,
  heightTolerance: 0.2,
  // Snacks it takes before there is any business to do.
  need: 2,
  // From here on the HUD stops being polite about it.
  bursting: 4,
  goTime: 2.4,
  // A thumb still on the stick as the cat settles must not count as changing its mind.
  settleTime: 0.35,
  cancelStick: 0.25,
  pointsPerSnack: 4,
  firstUsePoints: 10,
  allSpotsBonus: 20,
  buryKicks: 3,
  buryPoints: 6,
  buryWindow: 5,
  leaveMargin: 0.3,
  // Left unburied, a spot is out of use until it has aired.
  whiffTime: 40,
  zoomTime: 8,
  digCooldown: 0.6,
  hintCooldown: 12,
});

export const EXPLORE = Object.freeze({ zonePoints: 15 });

export const PUZZLE = Object.freeze({
  allSolvedBonus: 100,
  dot: Object.freeze({ stepPoints: 10, donePoints: 40, radius: 0.6, heightTolerance: 0.5 }),
  mugs: Object.freeze({ knockPoints: 10, donePoints: 60, reach: 0.75, heightTolerance: 0.45, noteRadius: 1.3 }),
  melody: Object.freeze({
    length: 4,
    donePoints: 100,
    noteGap: 0.65,
    leadIn: 0.9,
    retryDelay: 1.4,
    nearRadius: 2.4,
    idleReplay: 9,
  }),
  yarn: Object.freeze({
    donePoints: 90,
    radius: 0.09,
    friction: 1.3,
    restitution: 0.55,
    maxSpeed: 6,
    nudge: 0.5,
    carry: 1.2,
    stuckMargin: 0.3,
    stuckTime: 3,
  }),
});

export const RANKS = Object.freeze([
  { min: 1000, title: 'Legendary Mouser', emoji: '👑' },
  { min: 600, title: 'Top Cat', emoji: '😼' },
  { min: 300, title: 'House Cat', emoji: '🐱' },
  { min: 0, title: 'Sleepy Kitten', emoji: '😴' },
]);
