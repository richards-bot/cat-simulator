import { UPPER } from '../config.js';
import { UPPER_ROOMS } from './upper-shell.js';

// Everything the cat can score from that is not furniture: snacks, nap spots, mouse holes and
// puzzle pieces. Positions are world coordinates; `y` is the height of the surface they rest on.
const U = UPPER.y;

export const homeFoodSpots = [
  { id: 'kibble', name: 'Kibble', emoji: '🥣', points: 10, x: 1.7, y: 0.01, z: -0.6, hint: 'kitchen floor' },
  { id: 'milk', name: 'Milk', emoji: '🥛', points: 10, x: 1.6, y: 0, z: 4.3, hint: 'bedroom floor' },
  { id: 'sausage', name: 'Sausage', emoji: '🌭', points: 15, x: -3, y: 0.42, z: 0.6, hint: 'coffee table' },
  { id: 'treats', name: 'Treats', emoji: '🍪', points: 15, x: 5.5, y: 0.56, z: 3.3, hint: 'on the bed' },
  { id: 'cheese', name: 'Cheese', emoji: '🧀', points: 20, x: 3.8, y: 0.75, z: -1.9, hint: 'dining table' },
  { id: 'salmon', name: 'Salmon', emoji: '🍣', points: 25, x: 2.9, y: 0.74, z: 4.55, hint: 'on the desk' },
  { id: 'fish', name: 'Fish', emoji: '🐟', points: 30, x: 4.6, y: 0.9, z: -4.58, hint: 'kitchen counter' },
  { id: 'cream', name: 'Cream', emoji: '🍦', points: 35, x: -3, y: 0.94, z: 4.85, hint: 'living-room windowsill' },
  { id: 'chicken', name: 'Chicken', emoji: '🍗', points: 40, x: 6.6, y: 1.75, z: -4.65, hint: 'top of the fridge' },
  { id: 'tuna', name: 'Tuna', emoji: '🥫', points: 50, x: -5.9, y: 1.8, z: -4.8, hint: 'top of the bookshelf' },
];

export const upperFoodSpots = [
  { id: 'butter', name: 'Butter', emoji: '🧈', points: 20, x: -12.1, y: U + 0.9, z: 0.3, hint: 'upstairs worktop' },
  { id: 'prawn', name: 'Prawn', emoji: '🍤', points: 40, x: -13.87, y: U + 1.7, z: 2.25, hint: 'upstairs fridge top' },
  { id: 'crisps', name: 'Crisps', emoji: '🥨', points: 15, x: -14.9, y: U + 0.49, z: -2.95, hint: 'upstairs sofa' },
  { id: 'bacon', name: 'Bacon', emoji: '🥓', points: 25, x: -17.0, y: U + 0.75, z: -5.4, hint: 'upstairs dining table' },
  { id: 'pizza', name: 'Pizza', emoji: '🍕', points: 20, x: -22.45, y: U + 0.01, z: 2.0, hint: 'under the cabin bed' },
  { id: 'ham', name: 'Ham', emoji: '🍖', points: 25, x: -19.0, y: U + 0.56, z: 1.2, hint: 'on the single bed' },
];

export const foodSpots = [...homeFoodSpots, ...upperFoodSpots];

export const mouseHoles = [
  { x: -0.4, z: -4.99, nx: 0, nz: 1 },
  { x: -6.99, z: -2.6, nx: 1, nz: 0 },
  { x: 5.6, z: -0.09, nx: 0, nz: -1 },
  { x: 6.99, z: 0.9, nx: -1, nz: 0 },
];

export const upperMouseHoles = [
  { x: -11.81, z: -5.0, nx: -1, nz: 0, y: U },
  { x: -23.99, z: -2.4, nx: 1, nz: 0, y: U },
];

/**
 * Unusual places to sleep. Finding one (walking into it) and napping in it each score once.
 * `r` is the radius the cat must be inside, `y` the surface height.
 */
export const napSpots = [
  { id: 'box', zone: 'home', name: 'cardboard box', emoji: '📦', points: 20, x: -0.9, y: 0.03, z: 4.4, r: 0.24 },
  { id: 'laundry', zone: 'home', name: 'laundry basket', emoji: '🧺', points: 20, x: 4.2, y: 0.4, z: 0.5, r: 0.3 },
  { id: 'fridge', zone: 'home', name: 'warm top of the fridge', emoji: '🧊', points: 30, x: 6.6, y: 1.75, z: -4.65, r: 0.38 },
  { id: 'bookshelf', zone: 'home', name: 'top of the bookshelf', emoji: '📚', points: 30, x: -5.9, y: 1.8, z: -4.82, r: 0.45 },
  { id: 'planter', zone: 'yard', name: 'flower planter', emoji: '🌼', points: 20, x: -8.3, y: 0.42, z: -4.5, r: 0.35 },
  { id: 'bin', zone: 'yard', name: 'wheelie-bin lid', emoji: '🗑️', points: 25, x: -7.75, y: 1.05, z: 4.6, r: 0.36 },
  { id: 'sink', zone: 'upper', name: 'kitchen sink', emoji: '🚰', points: 25, x: -12.1, y: U + 0.9, z: 1.2, r: 0.32 },
  { id: 'bath', zone: 'upper', name: 'empty bath', emoji: '🛁', points: 25, x: -15.87, y: U + 0.12, z: 1.75, r: 0.3 },
  { id: 'sunbeam', zone: 'upper', name: 'sunbeam by the French windows', emoji: '☀️', points: 15, x: -16.4, y: U, z: -6.85, r: 0.45 },
  { id: 'keyboard', zone: 'upper', name: 'computer keyboard', emoji: '⌨️', points: 30, x: -17.3, y: U + 0.74, z: -0.42, r: 0.32 },
  { id: 'clothes', zone: 'upper', name: 'clothes mountain', emoji: '👕', points: 15, x: -23.3, y: U + 0.22, z: -0.4, r: 0.38 },
  { id: 'cabinbed', zone: 'upper', name: 'cabin bed', emoji: '🛏️', points: 30, x: -22.0, y: U + 1.45, z: 2.1, r: 0.5 },
  { id: 'doormat', zone: 'upper', name: 'doormat on the morning post', emoji: '✉️', points: 25, x: -18.72, y: 0, z: -7.2, r: 0.4 },
];

/** Gary loafs on the round rug in the small bedroom, facing the door, under the world map. */
export const garySpot = { x: -17.9, y: U, z: 0.4, heading: -2.57 };

/**
 * Presents for Gary. Each can be carried to him once; the further it has to come, the more
 * thoughtful it is and the more it scores. `thanks` is what Gary makes of it.
 */
export const giftSpots = [
  { id: 'sock', name: 'odd sock', emoji: '🧦', points: 15, x: -21.0, y: U, z: 0.6, hint: 'big bedroom floor, upstairs', thanks: 'Gary rests his chin on the sock. It smells of feet. Perfect.' },
  { id: 'duck', name: 'rubber duck', emoji: '🦆', points: 10, x: -15.3, y: U, z: 0.5, hint: 'upstairs bathroom floor', thanks: 'Gary and the duck regard each other. The duck blinks first.' },
  { id: 'feather', name: 'pigeon feather', emoji: '🪶', points: 20, x: -9.3, y: 0, z: -2.6, hint: 'out in the yard', thanks: 'Gary sneezes at the feather, then tucks it under a paw for later.' },
  { id: 'ribbon', name: 'red ribbon', emoji: '🎀', points: 25, x: 3.2, y: 0, z: 1.6, hint: 'your bedroom floor, back home', thanks: 'Gary bats the ribbon exactly once. For Gary, that is a workout.' },
  { id: 'fish', name: 'squeaky toy fish', emoji: '🐠', points: 30, x: 5.9, y: 0, z: -2.9, hint: 'far end of your kitchen, back home', thanks: 'All the way from your kitchen! Gary squeaks it once and purrs like a tractor.' },
];

/**
 * Things the humans left too near an edge. `y` is the surface each stands on, (dirX, dirZ) the
 * way it goes over, and `floorY` the floor it ends up on. `shape` picks how it is drawn.
 */
export const knockSpots = [
  { id: 'remote', name: 'TV remote', emoji: '📺', shape: 'slab', hex: '#2b2d33', x: -2.6, y: 0.42, z: 0.8, dirX: 1, dirZ: 0, floorY: 0, hint: 'coffee table' },
  { id: 'cactus', name: 'little cactus', emoji: '🌵', shape: 'pot', hex: '#5c946e', x: -3.8, y: 0.94, z: 4.82, dirX: 0, dirZ: -1, floorY: 0, hint: 'living-room windowsill' },
  { id: 'pepper', name: 'pepper mill', emoji: '🧂', shape: 'tall', hex: '#5b3a29', x: 4.55, y: 0.75, z: -2.2, dirX: 1, dirZ: 0, floorY: 0, hint: 'dining table' },
  { id: 'pens', name: 'pot of pens', emoji: '🖊️', shape: 'pot', hex: '#30638e', x: 2.0, y: 0.74, z: 4.4, dirX: -1, dirZ: 0, floorY: 0, hint: 'bedroom desk' },
  { id: 'glass', name: 'glass of water', emoji: '🥛', shape: 'tall', hex: '#bfe6ff', x: 6.52, y: 0.5, z: 1.95, dirX: -1, dirZ: 0, floorY: 0, hint: 'bedside table' },
  { id: 'can', name: 'watering can', emoji: '🪣', shape: 'pot', hex: '#8fd3d6', x: -8.5, y: 0.5, z: 4.45, dirX: 0, dirZ: -1, floorY: 0, hint: 'recycling box in the yard' },
  { id: 'looroll', name: 'loo roll', emoji: '🧻', shape: 'pot', hex: '#fffaf0', x: -14.85, y: U + 0.45, z: 2.35, dirX: -1, dirZ: 0, floorY: U, hint: 'upstairs loo' },
  { id: 'globe', name: 'snow globe', emoji: '🔮', shape: 'globe', hex: '#9ad1ff', x: -14.1, y: U + 0.4, z: -4.6, dirX: 1, dirZ: 0, floorY: U, hint: 'upstairs coffee table' },
  { id: 'clock', name: 'alarm clock', emoji: '⏰', shape: 'globe', hex: '#d1495b', x: -20.25, y: U + 0.8, z: -4.1, dirX: 0, dirZ: 1, floorY: U, hint: 'chest of drawers in the big bedroom' },
];

/** Places to sharpen claws: one proper post, and two things that were never meant for it. */
export const scratchSpots = [
  { id: 'cat-tree', name: 'cat-tree post', x: -4.85, y: 0.05, z: -4.5, hint: 'your living room' },
  { id: 'fence', name: 'fence post', x: -9.9, y: 0, z: -5.2, hint: 'north end of the yard' },
  { id: 'sofa', name: 'arm of the sofa', x: -14.0, y: U, z: -2.83, hint: 'upstairs living room' },
];

/**
 * Where a cat can do its business: two proper trays and one place it really should not.
 * `kind` picks what gets kicked about ('tray' litter or 'soil'); `quip` is the verdict afterwards.
 */
export const litterSpots = [
  { id: 'tray', kind: 'tray', name: 'litter tray', x: -6.55, y: 0, z: -3.6, hint: 'in the corner of your living room, by the bookshelf', quip: 'In the tray, just as the humans hoped.' },
  { id: 'planter', kind: 'soil', name: 'flower planter', x: -8.3, y: 0.42, z: -4.5, hint: 'out in the yard', quip: 'Right among the flowers. The neighbours will blame a fox.' },
  { id: 'gary', kind: 'tray', name: 'Gary\u2019s litter tray', x: -16.75, y: U, z: 1.55, hint: 'upstairs, in Gary\u2019s bedroom', quip: 'Gary opens one eye. Gary has seen worse.' },
];

/** Warm pools of light on the floor (and where the low sun slants in from). Decorative. */
export const sunbeams = [
  { x: -16.5, y: U, z: -6.75, w: 1.5, d: 1.5, fromZ: -7.6 },
  { x: -3, y: 0, z: 3.9, w: 1.8, d: 1.3, fromZ: 5 },
];

/** Lamps a point light can sit in: [x, y, z, colour]. The renderer lights the nearest few. */
export const lamps = [
  [-1.45, 0.9, 2.6, '#ffd9a0'],
  [0.45, 1.6, 4.5, '#ffd9a0'],
  [6.7, 0.85, 2.1, '#ffc6e0'],
  [4, 2.3, -2.2, '#fff4e0'],
  [-12.2, U + 1.6, -7.2, '#ffd9a0'],
  [-15.0, U + 2.3, -4.6, '#fff4e0'],
  [-15.6, U + 2.3, -1.6, '#fff4e0'],
  [-13.0, U + 2.3, 1.0, '#f4fbff'],
  [-20.0, U + 1.05, -4.2, '#ffc6e0'],
  [-22.0, U + 1.0, 2.2, '#ffe9b8'],
  [-17.3, U + 1.2, -0.3, '#cfe6ff'],
  [-18.72, 2.2, -6.8, '#ffe9b8'],
];

// --- Puzzle pieces ---------------------------------------------------------------------------

/** "Red dot": a laser dot that leads the cat out of the flap, across the yard and up the stairs. */
export const dotTrail = [
  { x: -4.0, y: 0, z: -0.3, where: 'by the coffee table' },
  { x: -6.2, y: 0, z: 0, where: 'in front of the cat flap' },
  { x: -9.0, y: 0, z: 1.4, where: 'out in the yard' },
  { x: -10.9, y: 0, z: 4.75, where: 'at the foot of the outside stairs' },
  { x: -10.9, y: U, z: -1.6, where: 'on the landing at the top of the stairs' },
];

/** "Knock it off": three mugs on the galley worktop, and the note that gives the order away. */
export const mugSpots = {
  mugs: [
    { color: 'red', emoji: '🔴', hex: '#d1495b', x: -13.85, y: U + 0.9, z: 0.45 },
    { color: 'blue', emoji: '🔵', hex: '#30638e', x: -13.85, y: U + 0.9, z: 0.8 },
    { color: 'yellow', emoji: '🟡', hex: '#f2c14e', x: -13.85, y: U + 0.9, z: 1.15 },
  ],
  note: { x: -13.3, y: U, z: 2.2 },
  // Mugs fly off the worktop towards the aisle.
  fallX: 1,
};

/** "Meow-sic": a toy dance mat in the big bedroom that plays a tune to copy. */
export const melodySpots = {
  x: -21.9,
  y: U,
  z: -2.6,
  size: 0.5,
  pads: [
    { color: 'red', emoji: '🔴', hex: '#e8505b', dx: -0.375, dz: -0.375, note: 523 },
    { color: 'yellow', emoji: '🟡', hex: '#f2c14e', dx: 0.375, dz: -0.375, note: 659 },
    { color: 'green', emoji: '🟢', hex: '#5cb86e', dx: -0.375, dz: 0.375, note: 784 },
    { color: 'blue', emoji: '🔵', hex: '#4c8fe0', dx: 0.375, dz: 0.375, note: 1047 },
  ],
};

/** "Yarn": roll the ball of wool across the living room into the knitting basket. */
export const yarnSpots = {
  home: { x: -12.6, z: -6.3 },
  basket: { x: -15.05, z: -3.85, r: 0.3 },
  y: U,
  bounds: UPPER_ROOMS.living,
};
