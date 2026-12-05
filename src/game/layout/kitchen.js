import { ball, boxAt, chair, cyl, table, windowZ } from './helpers.js';

const CABINET = '#f1ead9';
const WORKTOP = '#4a4e57';
const STEEL = '#b9c2c9';
const DECO = { solid: false };

function counter() {
  const doors = [2.35, 3.05, 3.75, 4.45, 5.15, 5.85].flatMap((x) => [
    boxAt(x, -4.395, 0.62, 0.012, 0.1, 0.8, '#e2d8c3', DECO),
    boxAt(x + 0.22, -4.385, 0.03, 0.02, 0.55, 0.7, '#8a8f98', { solid: false, mat: 'metal' }),
  ]);
  return [
    boxAt(4.1, -4.7, 4.2, 0.6, 0, 0.86, CABINET),
    boxAt(4.1, -4.69, 4.24, 0.64, 0.86, 0.9, WORKTOP),
    ...doors,
    boxAt(3.0, -4.7, 0.55, 0.4, 0.9, 0.906, STEEL, { solid: false, mat: 'metal' }),
    cyl(3.0, 0.9, -4.92, 0.02, 0.22, STEEL, { mat: 'metal' }),
    boxAt(5.5, -4.7, 0.6, 0.45, 0.9, 0.906, '#1c1d21', DECO),
    cyl(5.36, 0.906, -4.78, 0.09, 0.004, '#3a3c43'),
    cyl(5.64, 0.906, -4.62, 0.09, 0.004, '#3a3c43'),
    cyl(2.3, 0.9, -4.75, 0.09, 0.2, '#e8705f', { solid: true, mat: 'metal' }),
    cyl(3.75, 0.9, -4.85, 0.06, 0.16, '#f2c14e', { solid: true }),
    cyl(3.92, 0.9, -4.85, 0.06, 0.12, '#5c946e', { solid: true }),
  ];
}

function fridge() {
  return [
    boxAt(6.6, -4.65, 0.7, 0.7, 0, 1.75, '#dfe6ea', { mat: 'metal' }),
    boxAt(6.6, -4.295, 0.66, 0.012, 1.1, 1.72, '#eef3f6', DECO),
    boxAt(6.6, -4.295, 0.66, 0.012, 0.05, 1.07, '#eef3f6', DECO),
    boxAt(6.33, -4.28, 0.03, 0.02, 1.2, 1.55, '#8a8f98', { solid: false, mat: 'metal' }),
    boxAt(6.33, -4.28, 0.03, 0.02, 0.6, 0.95, '#8a8f98', { solid: false, mat: 'metal' }),
    boxAt(6.7, -4.285, 0.12, 0.006, 1.35, 1.45, '#e8705f', DECO),
    boxAt(6.55, -4.285, 0.1, 0.006, 1.48, 1.6, '#f2c14e', DECO),
  ];
}

function feedingStation() {
  return [
    boxAt(1.9, -0.6, 0.9, 0.45, 0, 0.01, '#6c8ebf', { solid: false, mat: 'fabric' }),
    cyl(2.15, 0.01, -0.6, 0.11, 0.05, '#4c7fd0'),
    cyl(2.15, 0.05, -0.6, 0.09, 0.012, '#bfe6ff'),
  ];
}

function bin() {
  return [
    cyl(6.6, 0, -0.5, 0.19, 0.55, '#5c946e', { solid: true, mat: 'metal' }),
    cyl(6.6, 0.55, -0.5, 0.2, 0.04, '#3f6f50', { mat: 'metal' }),
  ];
}

export const kitchenParts = [
  ...counter(),
  ...fridge(),
  ...table(4, -1.9, 1.4, 0.9, 0.75, '#c99a66', '#8a5a3b'),
  ...chair(4, -2.68, -1, '#8a5a3b', '#e8705f'),
  ...chair(4, -1.12, 1, '#8a5a3b', '#e8705f'),
  cyl(4.35, 0.75, -1.7, 0.07, 0.16, '#fffaf0', { solid: true }),
  ball(4.35, 0.98, -1.7, 0.09, '#e84a8a', { solid: false, mat: 'fabric' }),
  ...feedingStation(),
  ...bin(),
  ...windowZ(4.1, -5, 1, 1.6, 1.25, 2.0),
];
