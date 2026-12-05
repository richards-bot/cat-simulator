import { ball, barrier, box, boxAt, cone, cyl, stairsZ } from './helpers.js';

// The back yard lies between the home flat's west wall and the neighbours' building.
export const YARD = Object.freeze({ x0: -11.5, x1: -7.3, z0: -5.3, z1: 5.3 });

// Outside staircase: 23 treads climb north along the neighbours' wall to a landing by their cat flap.
export const OUTSIDE_STAIRS = Object.freeze({
  x0: -11.5,
  x1: -10.3,
  footZ: 4.16,
  rise: 0.125,
  run: 0.22,
  count: 23,
  landingZ0: -2.3,
  landingZ1: -0.9,
  topY: 3,
});

const BARRIER_TOP = 9;
const FENCE = '#9a7350';
const FENCE_DARK = '#7d5c3f';
const STONE = '#b9b4aa';
const RENDER = '#f6dfb8';
const DECO = { solid: false };
const LEAF = { solid: false, mat: 'fabric' };

function fences() {
  const { x0, x1, z0, z1 } = YARD;
  const posts = [];
  for (let x = x0 + 0.3; x < x1; x += 1.3) {
    posts.push(boxAt(x, z0 + 0.03, 0.1, 0.1, 0, 1.95, FENCE_DARK, DECO), boxAt(x, z1 - 0.03, 0.1, 0.1, 0, 1.95, FENCE_DARK, DECO));
  }
  return [
    box(x0, x1, 0, 1.8, z0 - 0.12, z0, FENCE, { mat: 'wood' }),
    box(x0, x1, 0, 1.8, z1, z1 + 0.12, FENCE, { mat: 'wood' }),
    barrier(x0 - 0.3, x1 + 0.3, 1.8, BARRIER_TOP, z0 - 0.12, z0),
    barrier(x0 - 0.3, x1 + 0.3, 1.8, BARRIER_TOP, z1, z1 + 0.12),
    ...posts,
    // Hedges soften the fence line.
    box(x0 + 2.2, x1 - 0.2, 0, 0.9, z0, z0 + 0.35, '#3c8d5a', LEAF),
    box(x0 + 0.2, x1 - 1.4, 0, 0.75, z1 - 0.3, z1, '#4fa56c', LEAF),
  ];
}

// The home building carries on up above the flat, so the yard reads as a courtyard between two houses.
function homeFacade() {
  const panes = [-3.2, 0, 3.2].flatMap((z) => [
    boxAt(-7.31, z, 0.02, 1.3, 3.5, 4.9, '#bfe6ff', { solid: false, emissive: 0.5 }),
    boxAt(-7.33, z, 0.03, 1.5, 3.38, 3.5, '#fffaf0', DECO),
    boxAt(-7.33, z, 0.03, 0.06, 3.5, 4.9, '#fffaf0', DECO),
  ]);
  return [
    box(-7.3, -7, 2.6, 6.2, -5.45, 5.45, RENDER, { kind: 'wall', skirt: false }),
    barrier(-7.3, -7, 6.2, BARRIER_TOP, -5.45, 5.45),
    box(-7.6, -6.9, 6.2, 6.38, -5.6, 5.6, '#6b4a3a', DECO),
    ...panes,
    // The outside of the back door, around the cat flap.
    boxAt(-7.315, 0, 0.03, 0.95, 0.46, 2.05, '#2f6f73', DECO),
    boxAt(-7.315, -0.36, 0.03, 0.22, 0, 0.46, '#2f6f73', DECO),
    boxAt(-7.315, 0.36, 0.03, 0.22, 0, 0.46, '#2f6f73', DECO),
    boxAt(-7.33, 0, 0.03, 0.7, 1.15, 1.85, '#3b8589', DECO),
    boxAt(-7.33, 0, 0.03, 0.6, 0.46, 0.51, '#f4ede0', DECO),
    boxAt(-7.7, 0, 0.7, 0.9, 0, 0.012, '#8d6b4a', { solid: false, mat: 'fabric' }),
  ];
}

function staircase() {
  const s = OUTSIDE_STAIRS;
  const posts = [];
  for (let i = 3; i <= s.count; i += 5) {
    const z = s.footZ - s.run * (i - 0.5);
    posts.push(boxAt(s.x1 - 0.05, z, 0.07, 0.07, s.rise * i, s.rise * i + 0.85, '#2b2d33', { solid: false, mat: 'metal' }));
  }
  return [
    ...stairsZ(s.x0, s.x1, s.footZ, -1, s.count, s.rise, s.run, 0, STONE),
    box(s.x0, s.x1, s.topY - 0.15, s.topY, s.landingZ0, s.landingZ1, STONE, { kind: 'step' }),
    boxAt(s.x1 - 0.1, s.landingZ0 + 0.1, 0.14, 0.14, 0, s.topY - 0.15, '#8f8a80'),
    // Balustrade round the landing: low enough to hop over, high enough not to fall off by accident.
    box(s.x1 - 0.06, s.x1, s.topY, s.topY + 0.5, s.landingZ0, s.landingZ1, '#2b2d33', { mat: 'metal' }),
    box(s.x0, s.x1, s.topY, s.topY + 0.5, s.landingZ0 - 0.06, s.landingZ0, '#2b2d33', { mat: 'metal' }),
    ...posts,
    boxAt(-10.9, -1.6, 0.7, 0.5, s.topY, s.topY + 0.012, '#c8553d', { solid: false, mat: 'fabric' }),
  ];
}

function path() {
  const stones = [
    [-8.0, 0.2],
    [-8.6, 0.9],
    [-9.2, 1.7],
    [-9.7, 2.6],
    [-10.2, 3.5],
    [-10.8, 4.4],
    [-10.9, 4.95],
  ];
  return stones.map(([x, z], i) => boxAt(x, z, 0.5, 0.42, 0, 0.012, i % 2 ? '#c9c2b4' : '#b3ab9c', DECO));
}

function planter() {
  const flowers = [
    [-8.52, -4.7, '#e84a8a'],
    [-8.08, -4.72, '#f2c14e'],
    [-8.5, -4.28, '#f2c14e'],
  ].flatMap(([x, z, color]) => [cyl(x, 0.42, z, 0.012, 0.2, '#3c8d5a'), ball(x, 0.65, z, 0.06, color, LEAF)]);
  return [
    boxAt(-8.3, -4.5, 0.74, 0.74, 0, 0.36, '#c8553d'),
    boxAt(-8.3, -4.5, 0.66, 0.66, 0.36, 0.42, '#5b4030', { mat: 'fabric' }),
    ...flowers,
  ];
}

function bins() {
  return [
    boxAt(-7.75, 4.6, 0.6, 0.7, 0, 1.0, '#3f6f50'),
    boxAt(-7.75, 4.6, 0.66, 0.76, 1.0, 1.05, '#2f5a40'),
    boxAt(-8.5, 4.65, 0.55, 0.6, 0, 0.5, '#30638e'),
    boxAt(-8.5, 4.65, 0.47, 0.52, 0.5, 0.52, '#c9d1d6', DECO),
  ];
}

function tree() {
  return [
    cyl(-9.7, 0, -3.3, 0.16, 2.3, '#6b4a3a', { solid: true, mat: 'wood' }),
    ball(-9.7, 2.9, -3.3, 1.0, '#3c8d5a', { ...LEAF, scale: [1.1, 0.9, 1.1] }),
    ball(-9.1, 3.4, -3.0, 0.7, '#4fa56c', LEAF),
    ball(-10.2, 3.3, -3.7, 0.65, '#2f7a4b', LEAF),
    // Bird bath and a gnome keeping watch.
    cyl(-9.4, 0, 0.2, 0.07, 0.6, '#c9c2b4', { solid: true }),
    cyl(-9.4, 0.6, 0.2, 0.3, 0.06, '#d8d2c6', { solid: true }),
    cyl(-9.4, 0.655, 0.2, 0.25, 0.008, '#8fd3d6'),
    cone(-10.9, 0, -4.6, 0.09, 0.2, '#30638e'),
    ball(-10.9, 0.24, -4.6, 0.06, '#f6dfb8', DECO),
    cone(-10.9, 0.28, -4.6, 0.06, 0.14, '#d1495b'),
  ];
}

// Rooftops and treetops beyond the fences, only ever seen from the stairs.
function neighbourhood() {
  const houses = [
    [-9, -13, 7, 5, 5.5, '#e6c9a8'],
    [-18, -15, 6, 6, 6.5, '#d9b99b'],
    [-2, -16, 8, 6, 5, '#e8d5b5'],
    [-9.5, 13.5, 8, 5, 6, '#e0c4a0'],
    [0, 15, 7, 6, 5.2, '#d7c0a5'],
  ].flatMap(([x, z, w, d, h, color]) => [
    boxAt(x, z, w, d, 0, h, color, DECO),
    boxAt(x, z, w + 0.5, d + 0.5, h, h + 0.5, '#8a5a4a', DECO),
    boxAt(x, z, w * 0.5, d * 0.5, h + 0.5, h + 1.1, '#7d5044', DECO),
  ]);
  const trees = [
    [-5, -9.5],
    [-13.5, -10],
    [-4, 10.5],
    [-13, 9.5],
  ].flatMap(([x, z]) => [cyl(x, 0, z, 0.2, 2.6, '#6b4a3a'), ball(x, 3.4, z, 1.5, '#3c8d5a', LEAF)]);
  return [...houses, ...trees];
}

// Everything here is drawn with the yard, including the house fronts that happen to sit on a flat's side of the line.
export const yardParts = [
  ...fences(),
  ...homeFacade(),
  ...staircase(),
  ...path(),
  ...planter(),
  ...bins(),
  ...tree(),
  ...neighbourhood(),
].map((part) => ({ ...part, zone: 'yard' }));
