import { UPPER } from '../config.js';
import { barrier, box, boxAt, wallRun } from './helpers.js';

// Walls, floor slabs and the inside staircase of the upstairs flat. World coordinates;
// the furniture in upper-*.js is written at floor level and lifted by UPPER.y.
//
//   north (-z)
//   +--------------------+-----+                      The cat comes in through the flap
//   |    living room     |stair|                      in the east wall (E) heading west:
//   |                    |well |                      kitchen on its left, hallway ahead,
//   +---------------[ ]--+     +----------+           living-room door at once on its right.
//   E      hallway  ->                    [ big
//   +--[kitchen]-+-[ ]-+-----[ ]----------+ bedroom
//   |  galley    |bath |  bedroom 2       |
//   +------------+-----+------------------+----------+
//   south (+z)
const Y = UPPER.y;
const TOP = Y + UPPER.ceiling;
const T = 0.15;
const DOOR_TOP = Y + 2.0;
const PLASTER = '#f7efe2';
const BRICK = '#b5694f';
const DECO = { solid: false };

export const UPPER_ROOMS = Object.freeze({
  hall: { x0: -19.45, x1: -11.8, z0: -2.2, z1: -1.0 },
  living: { x0: -17.85, x1: -11.8, z0: -7.6, z1: -2.35 },
  stairwell: { x0: -19.45, x1: -18.0, z0: -7.6, z1: -2.2 },
  kitchen: { x0: -14.2, x1: -11.8, z0: -0.85, z1: 2.6 },
  bathroom: { x0: -16.25, x1: -14.35, z0: -0.85, z1: 2.6 },
  bedroom2: { x0: -19.45, x1: -16.4, z0: -0.85, z1: 2.6 },
  bedroom1: { x0: -24.0, x1: -19.6, z0: -4.6, z1: 2.6 },
});

export const UPPER_FLAP = Object.freeze({ id: 'upper', x: -11.65, z: -1.6, y0: Y + 0.04, y1: Y + 0.46, width: 0.5 });

// Inside staircase: 23 treads drop north from the hallway to the closed front door at street level.
export const INSIDE_STAIRS = Object.freeze({ x0: -19.45, x1: -18.0, topZ: -2.2, rise: 0.125, run: 0.2, count: 23 });

export const upperFloors = [
  { id: 'upper-hall', zone: 'upper', name: 'Hallway', ...UPPER_ROOMS.hall, x0: -19.6, z1: -0.85, y: Y, floor: 'wood' },
  { id: 'upper-living', zone: 'upper', name: 'Living room', ...UPPER_ROOMS.living, x0: -18.0, z1: -2.2, y: Y, floor: 'wood' },
  { id: 'upper-kitchen', zone: 'upper', name: 'Galley kitchen', ...UPPER_ROOMS.kitchen, x0: -14.35, y: Y, floor: 'tile' },
  { id: 'upper-bathroom', zone: 'upper', name: 'Bathroom', ...UPPER_ROOMS.bathroom, x0: -16.4, y: Y, floor: 'lino' },
  { id: 'upper-bedroom2', zone: 'upper', name: 'Small bedroom', ...UPPER_ROOMS.bedroom2, x0: -19.6, y: Y, floor: 'carpetBlue' },
  { id: 'upper-bedroom1', zone: 'upper', name: 'Big bedroom', ...UPPER_ROOMS.bedroom1, y: Y, floor: 'carpetGreen' },
  { id: 'upper-porch', zone: 'upper', name: 'Front door', x0: -19.45, x1: -18.0, z0: -7.6, z1: -6.6, y: 0, floor: 'tile' },
];

// The ceiling is drawn as one sheet over the whole flat.
export const upperCeiling = { x0: -24.15, x1: -11.5, z0: -7.75, z1: 2.75, y: TOP };

const flapGap = { a0: UPPER_FLAP.z - UPPER_FLAP.width / 2, a1: UPPER_FLAP.z + UPPER_FLAP.width / 2, bottom: UPPER_FLAP.y0, top: UPPER_FLAP.y1 };
const door = (a0, a1) => ({ a0, a1, top: DOOR_TOP });

function eastWall() {
  return [
    // Brick outer skin from the yard up to the eaves, pierced only by the cat flap.
    ...wallRun('z', -11.65, -11.5, -8.05, 5.6, 0, 6.2, BRICK, [flapGap], { skirt: false, zone: 'yard' }),
    barrier(-11.8, -11.5, 6.2, 9, -8.05, 5.6),
    box(-11.9, -11.2, 6.2, 6.38, -8.2, 5.75, '#6b4a3a', { solid: false, zone: 'yard' }),
    // Painted inner skin, room by room.
    ...wallRun('z', -11.8, -11.65, -7.75, -2.35, Y, TOP, '#f3d9c4'),
    ...wallRun('z', -11.8, -11.65, -2.35, -0.85, Y, TOP, PLASTER, [flapGap]),
    ...wallRun('z', -11.8, -11.65, -0.85, 2.75, Y, TOP, '#d7e8cf'),
  ];
}

function innerWalls() {
  const { hall } = UPPER_ROOMS;
  return [
    // Hallway north side: the living-room door is the first thing on the right.
    ...wallRun('x', -2.35, -2.2, -18.0, -11.8, Y, TOP, PLASTER, [door(-13.3, -12.3)]),
    // Hallway south side: kitchen arch, bathroom door, small-bedroom door (opposite the stairs).
    ...wallRun('x', hall.z1, hall.z1 + T, -19.45, -11.8, Y, TOP, PLASTER, [
      door(-19.15, -18.25),
      door(-15.75, -14.85),
      { a0: -13.7, a1: -12.3, top: Y + 2.2 },
    ]),
    ...wallRun('z', -14.35, -14.2, -0.85, 2.6, Y, TOP, PLASTER),
    ...wallRun('z', -16.4, -16.25, -0.85, 2.6, Y, TOP, PLASTER),
    // Big bedroom's east wall, with its door at the end of the hallway.
    ...wallRun('z', -19.6, -19.45, -2.2, 2.6, Y, TOP, PLASTER, [door(-2.05, -1.15)]),
  ];
}

function outerWalls() {
  return [
    ...wallRun('x', -7.75, -7.6, -18.0, -11.8, Y, TOP, '#f3d9c4'),
    ...wallRun('x', 2.6, 2.75, -14.35, -11.8, Y, TOP, '#d7e8cf'),
    ...wallRun('x', 2.6, 2.75, -16.4, -14.35, Y, TOP, '#cfe3ee'),
    ...wallRun('x', 2.6, 2.75, -19.6, -16.4, Y, TOP, '#c9d6f2'),
    ...wallRun('x', 2.6, 2.75, -24.15, -19.6, Y, TOP, '#d5ecd0'),
    ...wallRun('x', -4.75, -4.6, -24.15, -19.6, Y, TOP, '#d5ecd0'),
    ...wallRun('z', -24.15, -24.0, -4.75, 2.75, Y, TOP, '#d5ecd0'),
  ];
}

// The stairwell is the one place where the walls run from street level to the upstairs ceiling.
function stairwell() {
  const s = INSIDE_STAIRS;
  const steps = [];
  for (let k = 1; k <= s.count; k += 1) {
    const z1 = s.topZ - s.run * (k - 1);
    steps.push(box(s.x0, s.x1, 0, Y - s.rise * k, z1 - s.run, z1, k % 2 ? '#b98552' : '#ad7a48', { kind: 'step', mat: 'wood' }));
  }
  return [
    ...steps,
    ...wallRun('z', -18.0, -17.85, -7.6, -2.35, 0, TOP, PLASTER),
    ...wallRun('z', -19.6, -19.45, -7.75, -2.2, 0, TOP, PLASTER),
    ...wallRun('x', -7.75, -7.6, -19.6, -18.0, 0, TOP, PLASTER),
    // Newel post where the banister would start.
    boxAt(-17.93, -2.28, 0.1, 0.1, Y, Y + 0.95, '#8a5a3b', { mat: 'wood' }),
    // The humans' front door: shut, with the morning post on the mat.
    boxAt(-18.72, -7.585, 0.95, 0.03, 0, 2.05, '#b5533c', DECO),
    boxAt(-18.72, -7.57, 0.7, 0.03, 1.15, 1.85, '#c9644c', DECO),
    boxAt(-18.72, -7.57, 0.7, 0.03, 0.2, 1.0, '#c9644c', DECO),
    boxAt(-18.72, -7.56, 0.3, 0.02, 1.02, 1.08, '#f2c14e', { solid: false, mat: 'metal' }),
    boxAt(-18.72, -7.2, 0.8, 0.5, 0, 0.015, '#8d6b4a', { solid: false, mat: 'fabric' }),
    boxAt(-18.5, -7.3, 0.22, 0.12, 0.015, 0.02, '#fffaf0', DECO),
    boxAt(-18.9, -7.15, 0.2, 0.14, 0.015, 0.02, '#f6c945', DECO),
  ];
}

// Hidden slabs: the floor the cat stands on (with a hole over the stairwell) and the ceiling above it.
function slabs() {
  const slab = (x0, x1, z0, z1) => box(x0, x1, Y - 0.2, Y, z0, z1, '#000000', { hidden: true, kind: 'slab' });
  return [
    slab(-18.0, -11.5, -7.75, -2.2),
    slab(-19.6, -11.5, -2.2, 2.75),
    slab(-24.15, -19.45, -4.75, 2.75),
    box(-24.3, -11.5, TOP, TOP + 0.2, -7.9, 2.9, '#000000', { hidden: true, kind: 'slab' }),
  ];
}

// Doors standing open against the walls, the back door round the cat flap, and other trim.
function trim() {
  const leaf = '#e9dcc3';
  return [
    boxAt(-13.36, -2.85, 0.04, 0.9, Y, DOOR_TOP, leaf, DECO),
    boxAt(-15.81, -0.4, 0.04, 0.85, Y, DOOR_TOP, leaf, DECO),
    boxAt(-19.21, -0.4, 0.04, 0.85, Y, DOOR_TOP, leaf, DECO),
    boxAt(-20.05, -2.11, 0.85, 0.04, Y, DOOR_TOP, leaf, DECO),
    // Back door (inside face) and its outside face on the landing.
    boxAt(-11.81, -1.6, 0.02, 0.9, UPPER_FLAP.y1 + 0.05, Y + 2.05, '#5c7fa3', DECO),
    boxAt(-11.81, -2.0, 0.02, 0.1, Y, UPPER_FLAP.y1 + 0.05, '#5c7fa3', DECO),
    boxAt(-11.81, -1.2, 0.02, 0.1, Y, UPPER_FLAP.y1 + 0.05, '#5c7fa3', DECO),
    boxAt(-11.82, -1.6, 0.02, 0.6, UPPER_FLAP.y1, UPPER_FLAP.y1 + 0.05, '#f4ede0', DECO),
    boxAt(-11.49, -1.6, 0.02, 0.9, UPPER_FLAP.y1 + 0.05, Y + 2.05, '#5c7fa3', DECO),
    boxAt(-11.49, -2.0, 0.02, 0.1, Y, UPPER_FLAP.y1 + 0.05, '#5c7fa3', DECO),
    boxAt(-11.49, -1.2, 0.02, 0.1, Y, UPPER_FLAP.y1 + 0.05, '#5c7fa3', DECO),
    boxAt(-11.48, -1.6, 0.02, 0.6, UPPER_FLAP.y1, UPPER_FLAP.y1 + 0.05, '#f4ede0', DECO),
    boxAt(-11.48, -1.6, 0.02, 0.6, Y + 1.2, Y + 1.85, '#bfe6ff', { solid: false, emissive: 0.4 }),
    // Hallway: runner, coat hooks and a picture.
    boxAt(-15.6, -1.6, 6.4, 0.7, Y, Y + 0.012, '#7b5ea7', { solid: false, mat: 'fabric' }),
    boxAt(-15.6, -1.6, 6.0, 0.45, Y + 0.012, Y + 0.018, '#b9a7d6', { solid: false, mat: 'fabric' }),
    boxAt(-16.6, -2.19, 0.9, 0.02, Y + 1.5, Y + 1.56, '#8a5a3b', DECO),
    boxAt(-16.85, -2.16, 0.3, 0.06, Y + 1.0, Y + 1.52, '#d1495b', { solid: false, mat: 'fabric' }),
    boxAt(-16.4, -2.16, 0.26, 0.06, Y + 1.1, Y + 1.52, '#30638e', { solid: false, mat: 'fabric' }),
    boxAt(-17.2, -0.99, 0.6, 0.02, Y + 1.3, Y + 1.8, '#fffaf0', DECO),
    boxAt(-17.2, -0.98, 0.5, 0.02, Y + 1.35, Y + 1.75, '#5c946e', DECO),
    // Brick facade details seen from the yard.
    boxAt(-11.48, 1.2, 0.02, 1.4, Y + 1.2, Y + 2.05, '#bfe6ff', { solid: false, emissive: 0.5 }),
    boxAt(-11.47, 1.2, 0.03, 1.6, Y + 1.1, Y + 1.2, '#fffaf0', DECO),
    boxAt(-11.48, -5.2, 0.02, 1.4, Y + 1.1, Y + 2.05, '#bfe6ff', { solid: false, emissive: 0.5 }),
    boxAt(-11.47, -5.2, 0.03, 1.6, Y + 1.0, Y + 1.1, '#fffaf0', DECO),
    boxAt(-11.48, 3.2, 0.02, 1.2, 1.0, 2.0, '#9db8c9', { solid: false, emissive: 0.2 }),
    boxAt(-11.47, 3.2, 0.03, 1.4, 0.9, 1.0, '#fffaf0', DECO),
  ];
}

export const upperWalls = [...eastWall(), ...innerWalls(), ...outerWalls(), ...stairwell().filter((p) => p.kind === 'wall')];
export const upperShellParts = [...stairwell().filter((p) => p.kind !== 'wall'), ...slabs(), ...trim()];
