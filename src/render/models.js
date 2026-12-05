import * as THREE from 'three';

import { materialFor } from './materials.js';
import { createGlyphTexture, createLabelTexture } from './textures.js';

function mesh(geometry, material, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(geometry, material);
  m.position.set(x, y, z);
  m.castShadow = true;
  return m;
}

const sphere = (r) => new THREE.SphereGeometry(r, 14, 10);
const cylinder = (rTop, rBottom, h, segments = 14) => new THREE.CylinderGeometry(rTop, rBottom, h, segments);

/** Cartoon mouse facing +Z, slightly oversized so it reads from cat height. */
export function createMouseModel() {
  const group = new THREE.Group();
  const fur = materialFor('#9a9aa6', 'fabric');
  const pink = materialFor('#f4a6b8', 'fabric');
  const black = materialFor('#15151a');
  const body = mesh(sphere(0.05), fur, 0, 0.045, 0);
  body.scale.set(0.85, 0.8, 1.5);
  const head = mesh(sphere(0.034), fur, 0, 0.05, 0.075);
  head.scale.set(1, 0.95, 1.25);
  const nose = mesh(sphere(0.009), pink, 0, 0.046, 0.118);
  const ears = [-1, 1].map((side) => {
    const ear = mesh(cylinder(0.022, 0.022, 0.006), pink, side * 0.026, 0.083, 0.062);
    ear.rotation.x = Math.PI / 2;
    return ear;
  });
  const eyes = [-1, 1].map((side) => mesh(sphere(0.007), black, side * 0.016, 0.062, 0.1));
  const tail = mesh(cylinder(0.004, 0.007, 0.14, 6), pink, 0, 0.03, -0.13);
  tail.rotation.x = Math.PI / 2 - 0.25;
  group.add(body, head, nose, ...ears, ...eyes, tail);
  return { group, body, tail };
}

/** Low-poly cat facing +Z with feet on y = 0. Returns handles for animation. */
export function createCatModel({ fur = '#e8943a', dark = '#b96a1e', chest = '#fff3e0', collar = '#3f8f8c' } = {}) {
  const group = new THREE.Group();
  const torso = new THREE.Group();
  const furMat = materialFor(fur, 'fabric');
  const darkMat = materialFor(dark, 'fabric');
  const chestMat = materialFor(chest, 'fabric');

  const body = mesh(sphere(0.1), furMat, 0, 0.19, 0);
  body.scale.set(0.95, 0.9, 2.0);
  const stripes = [-0.08, 0, 0.08].map((z) => {
    const stripe = mesh(sphere(0.1), darkMat, 0, 0.2, z);
    stripe.scale.set(0.9, 0.86, 0.16);
    return stripe;
  });
  const bib = mesh(sphere(0.06), chestMat, 0, 0.16, 0.15);

  const head = new THREE.Group();
  head.position.set(0, 0.29, 0.2);
  const skull = mesh(sphere(0.078), furMat);
  skull.scale.set(1.1, 0.95, 1);
  const muzzle = mesh(sphere(0.035), chestMat, 0, -0.022, 0.06);
  muzzle.scale.set(1.3, 0.8, 1);
  const nose = mesh(sphere(0.011), materialFor('#e8705f'), 0, -0.008, 0.092);
  const ears = [-1, 1].map((side) => {
    const ear = mesh(new THREE.ConeGeometry(0.032, 0.06, 4), darkMat, side * 0.05, 0.085, -0.005);
    ear.rotation.y = Math.PI / 4;
    return ear;
  });
  const eyes = [-1, 1].flatMap((side) => [
    mesh(sphere(0.016), materialFor('#b7e36b', 'default', 0.35), side * 0.034, 0.014, 0.064),
    mesh(sphere(0.008), materialFor('#15151a'), side * 0.035, 0.014, 0.078),
  ]);
  head.add(skull, muzzle, nose, ...ears, ...eyes);

  const band = mesh(new THREE.TorusGeometry(0.062, 0.012, 6, 16), materialFor(collar), 0, 0.235, 0.15);
  band.rotation.x = Math.PI / 2 - 0.5;
  const tag = mesh(sphere(0.016), materialFor('#f2c14e', 'metal'), 0, 0.185, 0.195);

  const legs = [
    [-0.055, 0.13],
    [0.055, 0.13],
    [-0.055, -0.13],
    [0.055, -0.13],
  ].map(([x, z]) => {
    const pivot = new THREE.Group();
    pivot.position.set(x, 0.14, z);
    pivot.add(mesh(cylinder(0.024, 0.02, 0.13, 8), furMat, 0, -0.065, 0));
    pivot.add(mesh(sphere(0.026), chestMat, 0, -0.127, 0.008));
    return pivot;
  });

  const tail = new THREE.Group();
  tail.position.set(0, 0.22, -0.19);
  const tailLower = mesh(cylinder(0.02, 0.024, 0.16, 8), furMat, 0, 0.08, 0);
  const tailTip = mesh(cylinder(0.014, 0.02, 0.12, 8), darkMat, 0, 0.21, 0);
  tail.add(tailLower, tailTip);
  tail.rotation.x = -0.5;

  torso.add(body, ...stripes, bib, head, band, tag, tail);
  group.add(torso, ...legs);

  // Constant on-screen size, so the name tag stays readable far away and modest up close.
  const label = new THREE.Sprite(new THREE.SpriteMaterial({ depthTest: false, transparent: true, sizeAttenuation: false }));
  label.scale.set(0.16, 0.05, 1);
  label.position.set(0, 0.56, 0);
  label.renderOrder = 10;
  group.add(label);
  const setLabel = (text, background) => {
    label.material.map?.dispose();
    label.material.map = createLabelTexture(text, background);
    label.material.needsUpdate = true;
  };

  return { group, torso, head, tail, legs, setLabel };
}

function plate(radius = 0.1, color = '#fffaf0') {
  return mesh(cylinder(radius, radius * 0.8, 0.012, 20), materialFor(color), 0, 0.006, 0);
}

const FOOD_BUILDERS = {
  kibble() {
    const bowl = mesh(cylinder(0.12, 0.09, 0.06, 20), materialFor('#e8705f'), 0, 0.03, 0);
    const pile = [...Array(9)].map((_, i) => {
      const angle = i * 2.4;
      const radius = i === 0 ? 0 : 0.055;
      return mesh(sphere(0.022), materialFor('#8a5a3b'), Math.cos(angle) * radius, 0.066, Math.sin(angle) * radius);
    });
    return [bowl, ...pile];
  },
  milk() {
    return [
      mesh(cylinder(0.12, 0.09, 0.03, 20), materialFor('#6c8ebf'), 0, 0.015, 0),
      mesh(cylinder(0.1, 0.1, 0.006, 20), materialFor('#ffffff'), 0, 0.031, 0),
    ];
  },
  cream() {
    const swirl = mesh(sphere(0.045), materialFor('#fff6dc'), 0, 0.05, 0);
    swirl.scale.set(1, 0.7, 1);
    return [
      mesh(cylinder(0.11, 0.08, 0.03, 20), materialFor('#f2b8c6'), 0, 0.015, 0),
      mesh(cylinder(0.09, 0.09, 0.006, 20), materialFor('#fff6dc'), 0, 0.031, 0),
      swirl,
    ];
  },
  sausage() {
    const banger = mesh(new THREE.CapsuleGeometry(0.028, 0.12, 4, 10), materialFor('#b5533c'), 0, 0.04, 0);
    banger.rotation.z = Math.PI / 2;
    return [plate(0.12), banger];
  },
  treats() {
    return [
      [-0.05, 0.02],
      [0.04, -0.03],
      [0.02, 0.05],
    ].map(([x, z]) => mesh(cylinder(0.035, 0.035, 0.016, 10), materialFor('#d9a05b'), x, 0.01, z));
  },
  cheese() {
    const wedge = mesh(
      new THREE.CylinderGeometry(0.13, 0.13, 0.07, 3, 1, false, 0, Math.PI / 3),
      materialFor('#f6c945'),
      -0.05,
      0.047,
      -0.05,
    );
    return [plate(0.12, '#6c8ebf'), wedge];
  },
  salmon() {
    const fillet = mesh(new THREE.BoxGeometry(0.13, 0.035, 0.07), materialFor('#f58f7c'), 0, 0.03, 0);
    const stripes = [-0.035, 0, 0.035].map((x) =>
      mesh(new THREE.BoxGeometry(0.008, 0.037, 0.072), materialFor('#ffd9cf'), x, 0.03, 0),
    );
    return [plate(0.11, '#2b2d42'), fillet, ...stripes];
  },
  fish() {
    const body = mesh(sphere(0.05), materialFor('#7fb7d9', 'metal'), 0, 0.04, 0);
    body.scale.set(1.9, 0.6, 0.9);
    const tail = mesh(new THREE.ConeGeometry(0.04, 0.06, 4), materialFor('#5a93b8', 'metal'), -0.115, 0.04, 0);
    tail.rotation.z = -Math.PI / 2;
    tail.scale.z = 0.4;
    const eye = mesh(sphere(0.008), materialFor('#15151a'), 0.07, 0.052, 0.025);
    return [plate(0.14), body, tail, eye];
  },
  chicken() {
    const meat = mesh(sphere(0.055), materialFor('#c8823f'), 0.02, 0.055, 0);
    meat.scale.set(1.3, 0.9, 0.9);
    const bone = mesh(cylinder(0.012, 0.012, 0.09, 8), materialFor('#fffaf0'), -0.085, 0.05, 0);
    bone.rotation.z = Math.PI / 2;
    const knob = mesh(sphere(0.02), materialFor('#fffaf0'), -0.13, 0.05, 0);
    return [plate(0.13), meat, bone, knob];
  },
  tuna() {
    return [
      mesh(cylinder(0.07, 0.07, 0.05, 20), materialFor('#c9d1d6', 'metal'), 0, 0.025, 0),
      mesh(cylinder(0.072, 0.072, 0.03, 20), materialFor('#30638e'), 0, 0.025, 0),
      mesh(cylinder(0.06, 0.06, 0.004, 20), materialFor('#f58f7c'), 0, 0.052, 0),
    ];
  },
};

/** Snacks without a bespoke model: a plate with a blob of the right colour on it. */
const SIMPLE_FOODS = {
  butter: { color: '#f6e27a', plate: '#fffaf0', scale: [1.4, 0.6, 0.9] },
  prawn: { color: '#f58f7c', plate: '#6c8ebf', scale: [1.5, 0.7, 0.8] },
  crisps: { color: '#e0a458', plate: '#d1495b', scale: [1.2, 0.5, 1.2] },
  bacon: { color: '#b5533c', plate: '#fffaf0', scale: [1.6, 0.35, 0.8] },
  pizza: { color: '#f2b84b', plate: '#c9a36b', scale: [1.5, 0.3, 1.5] },
  ham: { color: '#e8829a', plate: '#fffaf0', scale: [1.3, 0.8, 1.0] },
};

function simpleFood({ color, plate: plateColor, scale }) {
  const blob = mesh(sphere(0.055), materialFor(color), 0, 0.045, 0);
  blob.scale.set(...scale);
  const garnish = mesh(sphere(0.018), materialFor('#fffaf0'), 0.03, 0.07, 0.02);
  return [plate(0.12, plateColor), blob, garnish];
}

let sparkleTexture = null;

/** Food model with a pulsing ground ring and floating sparkle so it can be spotted from afar. */
export function createFoodModel(food) {
  const group = new THREE.Group();
  const item = new THREE.Group();
  item.add(...(FOOD_BUILDERS[food.id]?.() ?? simpleFood(SIMPLE_FOODS[food.id])));
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(0.17, 0.2, 28),
    new THREE.MeshBasicMaterial({ color: '#ffd166', transparent: true, opacity: 0.8, side: THREE.DoubleSide }),
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.004;
  sparkleTexture ??= createGlyphTexture('✦');
  const sparkle = new THREE.Sprite(
    new THREE.SpriteMaterial({ map: sparkleTexture, color: '#ffe08a', transparent: true, depthWrite: false }),
  );
  sparkle.scale.setScalar(0.09);
  sparkle.position.y = 0.26;
  group.add(item, ring, sparkle);
  group.position.set(food.x, food.y, food.z);
  return { group, item, ring, sparkle };
}

/** A swinging cat-flap door, hinged along its top edge. flap: { x, z, y0, y1, width }. */
export function createFlapModel(flap) {
  const hinge = new THREE.Group();
  const height = flap.y1 - flap.y0;
  hinge.position.set(flap.x, flap.y1, flap.z);
  const panel = new THREE.Mesh(
    new THREE.BoxGeometry(0.012, height, flap.width),
    new THREE.MeshStandardMaterial({ color: '#8fd3d6', transparent: true, opacity: 0.72, roughness: 0.2 }),
  );
  panel.position.y = -height / 2;
  const magnet = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.03, 0.1), materialFor('#f4ede0'));
  magnet.position.y = -height + 0.015;
  hinge.add(panel, magnet);
  return hinge;
}
