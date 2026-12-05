import { WORLD } from '../config.js';
import { bedroomParts } from './bedroom.js';
import { box, partBounds } from './helpers.js';
import { kitchenParts } from './kitchen.js';
import { livingRoomParts } from './living-room.js';

const { minX, maxX, minZ, maxZ, ceiling } = WORLD;
const WALL = 0.3;
const DIVIDER_X = 1;
const HALF_T = 0.08;
const DOOR_TOP = 2.0;
const PLASTER = '#f7efe2';

export const rooms = [
  { id: 'living', name: 'Living room', x0: minX, x1: DIVIDER_X, z0: minZ, z1: maxZ, floor: 'wood', wall: '#f6dfb8' },
  { id: 'kitchen', name: 'Kitchen', x0: DIVIDER_X, x1: maxX, z0: minZ, z1: 0, floor: 'tile', wall: '#cfe8d8' },
  { id: 'bedroom', name: 'Bedroom', x0: DIVIDER_X, x1: maxX, z0: 0, z1: maxZ, floor: 'carpet', wall: '#ddd3ee' },
];

// Doorways through the dividing wall, as z ranges.
export const doorways = [
  { z0: -3.1, z1: -2.1 },
  { z0: 2.1, z1: 3.1 },
];

const wall = (x0, x1, z0, z1, color, y0 = 0, y1 = ceiling) =>
  box(x0, x1, y0, y1, z0, z1, color, { kind: 'wall' });

function outerWalls() {
  const [living, kitchen, bedroom] = rooms;
  return [
    wall(minX - WALL, minX, minZ - WALL, maxZ + WALL, living.wall),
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
    wall(x0, x1, north.z0, north.z1, PLASTER, DOOR_TOP),
    wall(x0, x1, south.z0, south.z1, PLASTER, DOOR_TOP),
    wall(x1, maxX, -HALF_T, HALF_T, PLASTER),
  ];
}

export const mouseHoles = [
  { x: -0.4, z: -4.99, nx: 0, nz: 1 },
  { x: -6.99, z: -2.6, nx: 1, nz: 0 },
  { x: 5.6, z: -0.09, nx: 0, nz: -1 },
  { x: 6.99, z: 0.9, nx: -1, nz: 0 },
];

export const foodSpots = [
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

export const walls = [...outerWalls(), ...innerWalls()];
export const furniture = [...livingRoomParts, ...kitchenParts, ...bedroomParts];

/** Axis-aligned collision boxes for every solid part in the flat. */
export function buildColliders() {
  return [...walls, ...furniture].filter((part) => part.solid).map(partBounds);
}
