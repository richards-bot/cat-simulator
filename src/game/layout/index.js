import { FLAP, UPPER, WORLD } from '../config.js';
import { bedroomParts } from './bedroom.js';
import { box, lift, partBounds, wallRun } from './helpers.js';
import { kitchenParts } from './kitchen.js';
import { livingRoomParts } from './living-room.js';
import { upperBigBedroomParts, upperSmallBedroomParts } from './upper-bedrooms.js';
import { upperBathroomParts, upperKitchenParts } from './upper-kitchen-bath.js';
import { upperLivingParts } from './upper-living.js';
import { UPPER_FLAP, upperCeiling, upperFloors, upperShellParts, upperWalls } from './upper-shell.js';
import { YARD, yardParts } from './yard.js';

export { dotTrail, foodSpots, garySpot, giftSpots, knockSpots, lamps, litterSpots, melodySpots, mouseHoles, mugSpots, napSpots, scratchSpots, sunbeams, upperMouseHoles, yarnSpots } from './spots.js';
export { WORLD_MAP } from './upper-bedrooms.js';
export { INSIDE_STAIRS, UPPER_ROOMS } from './upper-shell.js';
export { OUTSIDE_STAIRS, YARD } from './yard.js';

const { minX, maxX, minZ, maxZ, ceiling } = WORLD;
const WALL = 0.3;
const DIVIDER_X = 1;
const HALF_T = 0.08;
const DOOR_TOP = 2.0;
const PLASTER = '#f7efe2';

const homeRooms = [
  { id: 'living', zone: 'home', name: 'Living room', x0: minX, x1: DIVIDER_X, z0: minZ, z1: maxZ, y: 0, floor: 'wood', wall: '#f6dfb8' },
  { id: 'kitchen', zone: 'home', name: 'Kitchen', x0: DIVIDER_X, x1: maxX, z0: minZ, z1: 0, y: 0, floor: 'tile', wall: '#cfe8d8' },
  { id: 'bedroom', zone: 'home', name: 'Bedroom', x0: DIVIDER_X, x1: maxX, z0: 0, z1: maxZ, y: 0, floor: 'carpet', wall: '#ddd3ee' },
];

/** Every floor the cat can stand on that is drawn as a textured sheet. */
export const rooms = [
  ...homeRooms,
  { id: 'yard', zone: 'yard', name: 'Back yard', ...YARD, x1: -7, y: 0, floor: 'grass' },
  ...upperFloors,
];

/** Ceilings, drawn as one sheet per flat. */
export const ceilings = [{ x0: minX, x1: maxX, z0: minZ, z1: maxZ, y: ceiling }, upperCeiling];

// Doorways through the dividing wall, as z ranges.
export const doorways = [
  { z0: -3.1, z1: -2.1 },
  { z0: 2.1, z1: 3.1 },
];

/** Cat flaps: real holes through a wall that runs along z at `x`. */
export const flaps = [{ id: 'home', x: FLAP.x, z: FLAP.z, y0: FLAP.y0, y1: FLAP.y1, width: FLAP.width }, UPPER_FLAP];

const wall = (x0, x1, z0, z1, color, y0 = 0, y1 = ceiling) =>
  box(x0, x1, y0, y1, z0, z1, color, { kind: 'wall' });

function outerWalls() {
  const [living, kitchen, bedroom] = homeRooms;
  const flapGap = { a0: FLAP.z - FLAP.width / 2, a1: FLAP.z + FLAP.width / 2, bottom: FLAP.y0, top: FLAP.y1 };
  return [
    // The west wall is also the back of the house as seen from the yard, so it is drawn with the yard.
    ...wallRun('z', minX - WALL, minX, minZ - WALL, maxZ + WALL, 0, ceiling, living.wall, [flapGap], { zone: 'yard' }),
    wall(minX, DIVIDER_X, minZ - WALL, minZ, living.wall),
    wall(minX, DIVIDER_X, maxZ, maxZ + WALL, living.wall),
    wall(DIVIDER_X, maxX, minZ - WALL, minZ, kitchen.wall),
    wall(maxX, maxX + WALL, minZ - WALL, 0, kitchen.wall),
    wall(DIVIDER_X, maxX, maxZ, maxZ + WALL, bedroom.wall),
    wall(maxX, maxX + WALL, 0, maxZ + WALL, bedroom.wall),
  ];
}

function innerWalls() {
  const x0 = DIVIDER_X - HALF_T;
  const x1 = DIVIDER_X + HALF_T;
  const [north, south] = doorways;
  return [
    wall(x0, x1, minZ, north.z0, PLASTER),
    wall(x0, x1, north.z1, south.z0, PLASTER),
    wall(x0, x1, south.z1, maxZ, PLASTER),
    box(x0, x1, DOOR_TOP, ceiling, north.z0, north.z1, PLASTER, { kind: 'wall', skirt: false }),
    box(x0, x1, DOOR_TOP, ceiling, south.z0, south.z1, PLASTER, { kind: 'wall', skirt: false }),
    wall(x1, maxX, -HALF_T, HALF_T, PLASTER),
  ];
}

// The home flat's ceiling as a collision slab, now that the sky is open elsewhere.
const homeCeilingSlab = box(minX - WALL, maxX + WALL, ceiling, ceiling + 0.2, minZ - WALL, maxZ + WALL, '#000000', {
  hidden: true,
  kind: 'slab',
});

const upperFurniture = lift(
  [...upperLivingParts, ...upperKitchenParts, ...upperBathroomParts, ...upperBigBedroomParts, ...upperSmallBedroomParts],
  UPPER.y,
);

export const walls = [...outerWalls(), ...innerWalls(), ...upperWalls];
export const furniture = [
  ...livingRoomParts,
  ...kitchenParts,
  ...bedroomParts,
  homeCeilingSlab,
  ...yardParts,
  ...upperShellParts,
  ...upperFurniture,
];

/** Which part of the world a point is in: 'home', 'yard' or 'upper'. */
export function zoneAt(x) {
  if (x >= minX - WALL) return 'home';
  return x < YARD.x0 ? 'upper' : 'yard';
}

/** Axis-aligned collision boxes for every solid part in the world. */
export function buildColliders() {
  return [...walls, ...furniture].filter((part) => part.solid).map(partBounds);
}
