import { ball, boxAt, cyl, windowX, windowZ } from './helpers.js';

// Galley kitchen (on the left as the cat comes in) and the bathroom behind the first hallway door.
// Written at floor level (y = 0).
const CABINET = '#e6eef0';
const WORKTOP = '#8a6a4f';
const STEEL = '#b9c2c9';
const WHITE = '#f8f8f4';
const DECO = { solid: false };
const METAL = { solid: false, mat: 'metal' };

// Two runs of units with a narrow aisle between them; the sink sits under the window.
function galley() {
  const eastDoors = [-0.1, 0.5, 1.1, 1.7, 2.3].map((z) => boxAt(-12.405, z, 0.012, 0.54, 0.1, 0.8, '#d5e0e3', DECO));
  const westDoors = [0.5, 1.1, 1.6].map((z) => boxAt(-13.595, z, 0.012, 0.5, 0.1, 0.8, '#d5e0e3', DECO));
  return [
    boxAt(-12.1, 1.075, 0.6, 3.05, 0, 0.86, CABINET),
    boxAt(-12.11, 1.075, 0.64, 3.05, 0.86, 0.9, WORKTOP, { mat: 'wood' }),
    ...eastDoors,
    boxAt(-12.1, 1.2, 0.42, 0.6, 0.9, 0.906, STEEL, METAL),
    cyl(-11.88, 0.9, 1.2, 0.02, 0.24, STEEL, { mat: 'metal' }),
    boxAt(-11.95, 1.2, 0.16, 0.03, 1.12, 1.14, STEEL, METAL),
    boxAt(-12.1, 1.95, 0.4, 0.3, 0.9, 0.93, '#f2c14e', DECO),
    cyl(-12.0, 0.9, 2.4, 0.07, 0.22, '#e8705f', { solid: true, mat: 'metal' }),
    boxAt(-13.9, 1.05, 0.6, 1.7, 0, 0.86, CABINET),
    boxAt(-13.89, 1.05, 0.64, 1.7, 0.86, 0.9, WORKTOP, { mat: 'wood' }),
    ...westDoors,
    boxAt(-13.9, 1.6, 0.5, 0.5, 0.9, 0.906, '#1c1d21', DECO),
    cyl(-14.0, 0.906, 1.5, 0.08, 0.004, '#3a3c43'),
    cyl(-13.8, 0.906, 1.72, 0.08, 0.004, '#3a3c43'),
    // Fridge-freezer at the far end; the humans' note is stuck to its door.
    boxAt(-13.87, 2.25, 0.66, 0.7, 0, 1.7, '#dfe6ea', { mat: 'metal' }),
    boxAt(-13.535, 2.25, 0.012, 0.64, 0.75, 1.67, '#eef3f6', DECO),
    boxAt(-13.535, 2.25, 0.012, 0.64, 0.05, 0.72, '#eef3f6', DECO),
    boxAt(-13.52, 1.98, 0.02, 0.03, 0.9, 1.3, '#8a8f98', METAL),
    boxAt(-13.525, 2.3, 0.006, 0.2, 1.05, 1.27, '#fff27a', { solid: false, emissive: 0.35 }),
    boxAt(-13.522, 2.3, 0.006, 0.05, 1.25, 1.28, '#e84a8a', DECO),
    // Shelf of jars on the south wall and a tea towel on the oven door.
    boxAt(-13.0, 2.5, 1.0, 0.18, 1.45, 1.48, WORKTOP, { solid: false, mat: 'wood' }),
    cyl(-13.3, 1.48, 2.5, 0.06, 0.16, '#f2c14e'),
    cyl(-13.05, 1.48, 2.5, 0.06, 0.2, '#5c946e'),
    cyl(-12.8, 1.48, 2.5, 0.06, 0.14, '#d1495b'),
    boxAt(-13.0, 0.9, 0.9, 1.6, 0, 0.012, '#5c946e', { solid: false, mat: 'fabric' }),
    ...windowX(1.2, -11.8, -1, 1.2, 1.45, 2.1),
  ];
}

// The bath is a real tub: four walls and a floor the cat can jump into.
function bath() {
  const rim = 0.55;
  const tub = WHITE;
  return [
    boxAt(-15.87, 1.75, 0.75, 1.7, 0, 0.12, tub),
    boxAt(-16.22, 1.75, 0.06, 1.7, 0.12, rim, tub),
    boxAt(-15.53, 1.75, 0.06, 1.7, 0.12, rim, tub),
    boxAt(-15.87, 0.93, 0.75, 0.06, 0.12, rim, tub),
    boxAt(-15.87, 2.57, 0.75, 0.06, 0.12, rim, tub),
    cyl(-15.87, rim, 2.5, 0.02, 0.2, STEEL, { mat: 'metal' }),
    ball(-15.7, 0.18, 2.3, 0.07, '#f6c945', DECO),
    ball(-15.7, 0.26, 2.36, 0.045, '#f6c945', DECO),
  ];
}

function bathroomFittings() {
  return [
    boxAt(-14.72, 2.2, 0.42, 0.55, 0, 0.42, WHITE),
    boxAt(-14.72, 2.2, 0.44, 0.57, 0.42, 0.45, '#e9e9e2'),
    boxAt(-14.72, 2.5, 0.44, 0.18, 0.45, 0.9, WHITE),
    cyl(-14.6, 0, 0.3, 0.09, 0.7, WHITE, { solid: true }),
    boxAt(-14.6, 0.3, 0.46, 0.42, 0.7, 0.85, WHITE),
    cyl(-14.42, 0.85, 0.3, 0.015, 0.12, STEEL, { mat: 'metal' }),
    boxAt(-14.36, 0.3, 0.012, 0.5, 1.2, 1.8, '#bfe6ff', { solid: false, emissive: 0.3 }),
    // Bath mat, loo roll (a classic) and a towel on the rail.
    boxAt(-15.05, 1.5, 0.5, 0.8, 0, 0.015, '#f2b8c6', { solid: false, mat: 'fabric' }),
    cyl(-14.4, 0.6, 1.75, 0.055, 0.1, '#fffaf0'),
    boxAt(-14.39, 1.2, 0.03, 0.5, 0.95, 1.4, '#6c8ebf', { solid: false, mat: 'fabric' }),
    ...windowZ(-15.1, 2.6, -1, 0.7, 1.45, 2.0),
  ];
}

export const upperKitchenParts = galley();
export const upperBathroomParts = [...bath(), ...bathroomFittings()];
