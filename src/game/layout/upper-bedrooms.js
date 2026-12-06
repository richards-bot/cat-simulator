import { ball, box, boxAt, chair, cone, cyl, litterTray, table, windowX, windowZ } from './helpers.js';

// The two messy bedrooms upstairs, written at floor level (y = 0).
const PINE = '#d9b77f';
const PINE_DARK = '#b98552';
const DECO = { solid: false };
const SOFT = { mat: 'fabric' };
const CLOTH = { solid: false, mat: 'fabric' };

/** Clothes dropped where they fell. */
function heap(x, z, colors) {
  return colors.map((color, i) =>
    ball(x + Math.cos(i * 2.3) * 0.16, 0.05 + (i % 2) * 0.03, z + Math.sin(i * 2.3) * 0.16, 0.14, color, {
      ...CLOTH,
      scale: [1.4, 0.4, 1],
    }),
  );
}

// Cabin bed: a high sleeper against the south wall with a den underneath and storage steps up to it.
function cabinBed() {
  const posts = [
    [-22.96, 1.64],
    [-21.04, 1.64],
    [-22.96, 2.56],
    [-21.04, 2.56],
  ].map(([x, z]) => boxAt(x, z, 0.08, 0.08, 0, 1.2, PINE_DARK, { mat: 'wood' }));
  return [
    ...posts,
    boxAt(-22.0, 2.1, 2.0, 1.0, 1.2, 1.33, PINE, { mat: 'wood' }),
    boxAt(-22.0, 2.1, 1.9, 0.92, 1.33, 1.45, '#6c8ebf', SOFT),
    boxAt(-22.72, 2.1, 0.4, 0.6, 1.45, 1.52, '#ffffff', CLOTH),
    // Guard rail along the open side, with a gap by the steps.
    boxAt(-22.3, 1.62, 1.4, 0.04, 1.33, 1.72, PINE_DARK, { mat: 'wood' }),
    boxAt(-23.0, 2.1, 0.04, 1.0, 1.33, 1.72, PINE_DARK, { mat: 'wood' }),
    // Storage steps at the foot of the bed.
    boxAt(-20.75, 2.1, 0.5, 1.0, 0, 0.96, PINE, { mat: 'wood' }),
    boxAt(-20.25, 2.1, 0.5, 1.0, 0, 0.48, PINE, { mat: 'wood' }),
    boxAt(-20.25, 1.595, 0.4, 0.012, 0.06, 0.42, PINE_DARK, DECO),
    boxAt(-20.75, 1.595, 0.4, 0.012, 0.06, 0.9, PINE_DARK, DECO),
    // The den: beanbag, fairy lights and yesterday's pizza box.
    boxAt(-21.5, 2.2, 0.6, 0.6, 0, 0.2, '#e8705f', SOFT),
    ball(-21.5, 0.24, 2.2, 0.3, '#e8705f', { ...CLOTH, scale: [1, 0.45, 1] }),
    boxAt(-22.45, 2.0, 0.5, 0.5, 0, 0.012, '#c9a36b', DECO),
    boxAt(-22.0, 2.59, 1.8, 0.01, 1.08, 1.12, '#ffe9b8', { solid: false, emissive: 0.9 }),
  ];
}

function bigBedroomMess() {
  return [
    // Wardrobe with one door hanging open, and a chest of drawers.
    boxAt(-23.2, -4.28, 1.4, 0.6, 0, 2.0, '#8d6e52', { mat: 'wood' }),
    boxAt(-23.54, -3.97, 0.64, 0.012, 0.1, 1.92, '#a07f60', DECO),
    boxAt(-22.52, -3.68, 0.02, 0.6, 0.1, 1.92, '#a07f60', DECO),
    boxAt(-20.0, -4.2, 0.7, 0.45, 0, 0.8, PINE_DARK, { mat: 'wood' }),
    boxAt(-20.0, -3.97, 0.6, 0.012, 0.45, 0.72, PINE, DECO),
    boxAt(-20.0, -3.97, 0.6, 0.012, 0.1, 0.38, PINE, DECO),
    cyl(-20.0, 0.8, -4.2, 0.03, 0.18, '#7b5ea7', { mat: 'metal' }),
    cone(-20.0, 0.96, -4.2, 0.14, 0.18, '#ffe3f1', { rTop: 0.08, emissive: 0.8 }),
    // The clothes mountain: soft, warm and exactly cat-shaped on top.
    boxAt(-23.3, -0.4, 0.8, 0.7, 0, 0.22, '#7b5ea7', SOFT),
    ball(-23.5, 0.22, -0.55, 0.2, '#e8705f', { ...CLOTH, scale: [1.3, 0.35, 1] }),
    ball(-23.1, 0.22, -0.2, 0.2, '#f2c14e', { ...CLOTH, scale: [1.2, 0.3, 1.1] }),
    ...heap(-20.6, 0.2, ['#30638e', '#fffaf0', '#5c946e']),
    ...heap(-22.6, -1.2, ['#d1495b', '#2b2d42']),
    ...heap(-20.3, -3.2, ['#f2c14e', '#6c8ebf', '#fffaf0']),
    // Toys underfoot.
    ball(-20.9, 0.11, -0.6, 0.11, '#fffaf0', DECO),
    boxAt(-22.9, 1.0, 0.14, 0.08, 0, 0.06, '#d1495b', DECO),
    boxAt(-23.4, 1.3, 0.1, 0.1, 0, 0.1, '#f2c14e', DECO),
    boxAt(-23.52, 1.36, 0.1, 0.1, 0, 0.1, '#30638e', DECO),
    boxAt(-23.44, 1.34, 0.1, 0.1, 0.1, 0.2, '#5c946e', DECO),
    boxAt(-20.4, -1.0, 0.3, 0.22, 0, 0.05, '#00798c', DECO),
    // Posters and windows.
    boxAt(-21.2, -4.59, 0.7, 0.02, 1.2, 2.1, '#f28f3b', DECO),
    boxAt(-21.2, -4.58, 0.5, 0.02, 1.4, 1.9, '#2b2d42', DECO),
    ...windowX(0.4, -24.0, 1, 1.4, 1.1, 1.9),
    ...windowZ(-22.2, -4.6, 1, 1.1, 1.3, 2.0),
  ];
}

// The world map fills the small bedroom's west wall from the open door to the corner and from just
// above the bed to just under the ceiling. Drawn in (u, v): u runs west to east across the map as
// the cat looks at it (north is on its right, so u grows as z falls), v runs from bottom to top.
export const WORLD_MAP = Object.freeze({ x: -19.45, z0: 0.05, z1: 2.57, y0: 0.62, y1: 2.56 });
const MAP_BORDER = 0.05;
const LAND = '#5c946e';
const LAND_DARK = '#3f7d58';
const SAND = '#e0c27a';
const ICE = '#f4fbff';
// [u0, u1, v0, v1, colour]
const MAP_LAND = [
  // North and Central America, Greenland.
  [0.05, 0.3, 0.7, 0.87, LAND_DARK],
  [0.1, 0.28, 0.58, 0.7, LAND],
  [0.16, 0.26, 0.5, 0.58, LAND],
  [0.2, 0.25, 0.44, 0.5, SAND],
  [0.33, 0.41, 0.82, 0.93, ICE],
  // South America.
  [0.24, 0.34, 0.32, 0.44, LAND],
  [0.26, 0.33, 0.2, 0.32, LAND_DARK],
  [0.27, 0.31, 0.1, 0.2, LAND],
  // Europe.
  [0.46, 0.56, 0.68, 0.82, LAND],
  [0.44, 0.48, 0.62, 0.68, LAND],
  [0.42, 0.445, 0.73, 0.8, LAND_DARK],
  // Africa.
  [0.45, 0.58, 0.5, 0.61, SAND],
  [0.49, 0.6, 0.34, 0.5, LAND],
  [0.52, 0.58, 0.22, 0.34, LAND_DARK],
  [0.61, 0.63, 0.24, 0.31, LAND],
  // Asia.
  [0.56, 0.87, 0.68, 0.88, LAND_DARK],
  [0.6, 0.8, 0.56, 0.68, LAND],
  [0.57, 0.64, 0.52, 0.6, SAND],
  [0.66, 0.71, 0.44, 0.56, LAND],
  [0.76, 0.81, 0.46, 0.56, LAND],
  [0.89, 0.91, 0.62, 0.72, LAND],
  [0.78, 0.86, 0.36, 0.4, LAND],
  // Australia, New Zealand, Antarctica.
  [0.8, 0.92, 0.2, 0.32, SAND],
  [0.95, 0.965, 0.12, 0.18, LAND],
  [0.08, 0.92, 0.02, 0.07, ICE],
];

function worldMap() {
  const { x, z0, z1, y0, y1 } = WORLD_MAP;
  const tag = { solid: false, tag: 'worldMap' };
  const mz0 = z0 + MAP_BORDER;
  const mz1 = z1 - MAP_BORDER;
  const my0 = y0 + MAP_BORDER;
  const my1 = y1 - MAP_BORDER;
  const patch = (layer, [u0, u1, v0, v1, color], opts = {}) => {
    const za = mz1 - u1 * (mz1 - mz0);
    const zb = mz1 - u0 * (mz1 - mz0);
    return box(x + 0.01 + layer * 0.006, x + 0.016 + layer * 0.006, my0 + v0 * (my1 - my0), my0 + v1 * (my1 - my0), za, zb, color, { ...tag, ...opts });
  };
  return [
    box(x, x + 0.012, y0, y1, z0, z1, '#fffaf0', tag),
    patch(0, [0, 1, 0, 1, '#2f7fc4']),
    // The equator, and a red pin where the humans say home is.
    patch(1, [0, 1, 0.455, 0.462, '#8cc4ee']),
    ...MAP_LAND.map((land) => patch(2, land)),
    patch(3, [0.425, 0.44, 0.76, 0.785, '#e8303a'], { emissive: 0.6 }),
  ];
}

// Small bedroom: through its door heading south — world map and single bed on the right (west),
// window ahead on the left, computer table on the door wall to the left of the door.
function smallBedroom() {
  return [
    ...worldMap(),
    // Single bed along the west wall, pillow at the far end.
    boxAt(-19.0, 1.55, 0.9, 1.9, 0, 0.3, PINE_DARK, { mat: 'wood' }),
    boxAt(-19.0, 1.55, 0.86, 1.86, 0.3, 0.5, '#f5f0e6', SOFT),
    boxAt(-19.0, 1.35, 0.9, 1.4, 0.5, 0.56, '#d1495b', SOFT),
    boxAt(-19.0, 2.2, 0.6, 0.4, 0.5, 0.6, '#ffffff', SOFT),
    // Computer table with the all-important warm keyboard.
    ...table(-17.3, -0.5, 1.3, 0.6, 0.74, '#e9d8b4', PINE_DARK),
    boxAt(-17.3, -0.72, 0.56, 0.04, 0.84, 1.2, '#2b2d33', DECO),
    boxAt(-17.3, -0.698, 0.5, 0.006, 0.87, 1.17, '#9ad1ff', { solid: false, emissive: 0.8 }),
    boxAt(-17.3, -0.72, 0.08, 0.08, 0.74, 0.84, '#2b2d33', DECO),
    boxAt(-17.3, -0.42, 0.44, 0.15, 0.74, 0.755, '#3a3c43', DECO),
    boxAt(-16.9, -0.42, 0.07, 0.1, 0.74, 0.765, '#3a3c43', DECO),
    boxAt(-16.62, -0.5, 0.2, 0.42, 0, 0.42, '#2b2d33'),
    boxAt(-16.725, -0.42, 0.008, 0.04, 0.3, 0.34, '#7fe38a', { solid: false, emissive: 1 }),
    ...chair(-17.3, 0.2, 1, PINE_DARK, '#30638e'),
    // Mess: clothes, books, a football and a tower of bricks.
    ...heap(-17.9, 1.2, ['#30638e', '#f2c14e', '#fffaf0']),
    ...heap(-16.9, 2.1, ['#5c946e', '#d1495b']),
    boxAt(-18.2, 2.3, 0.3, 0.22, 0, 0.05, '#d1495b'),
    boxAt(-18.22, 2.31, 0.28, 0.2, 0.05, 0.09, '#edae49'),
    ball(-17.6, 0.11, 1.7, 0.11, '#fffaf0', DECO),
    boxAt(-16.7, 1.0, 0.1, 0.1, 0, 0.1, '#d1495b', DECO),
    boxAt(-16.7, 1.0, 0.1, 0.1, 0.1, 0.2, '#f2c14e', DECO),
    boxAt(-16.58, 1.04, 0.1, 0.1, 0, 0.1, '#30638e', DECO),
    cyl(-17.9, 0, 0.4, 0.55, 0.012, '#30638e', CLOTH),
    // Gary's own litter tray, within a short waddle of his rug.
    ...litterTray(-16.75, 1.55, 0.55, 0.75, '#c8553d'),
    boxAt(-16.41, 1.6, 0.02, 0.7, 1.2, 2.0, '#f28f3b', DECO),
    ...windowZ(-17.3, 2.6, -1, 1.2, 1.1, 1.9),
  ];
}

export const upperBigBedroomParts = [...cabinBed(), ...bigBedroomMess()];
export const upperSmallBedroomParts = smallBedroom();
