import * as THREE from 'three';

import { materialFor } from './materials.js';
import { createGlyphTexture, createLabelTexture } from './textures.js';

// Gary is built to be told apart from Biscuit at a glance: twice as wide, loaf-shaped, deep
// marmalade with a cream belly and white paws, a purple collar with a bell, and eyes that stay
// shut unless something remarkable happens (such as being rolled over).
const FUR = '#e2711d';
const STRIPE = '#b3500f';
const CREAM = '#fff1d6';
const BODY_RADIUS = 0.17;
/** Height of the middle of his body: the axis he rolls about. */
export const GARY_CENTRE = 0.156;
export const GARY_LEG_TUCKED = 0.1;
export const GARY_LEG_OUT = 0.035;

function mesh(geometry, material, x = 0, y = 0, z = 0, scale = null) {
  const m = new THREE.Mesh(geometry, material);
  m.position.set(x, y, z);
  if (scale) m.scale.set(...scale);
  m.castShadow = true;
  return m;
}

const sphere = (r) => new THREE.SphereGeometry(r, 16, 12);
const sides = (build) => [-1, 1].map(build);

function buildHead(fur, stripe, cream) {
  const head = new THREE.Group();
  head.position.set(0, 0.2, 0.25);
  const dark = materialFor('#15151a');
  const ears = sides((side) => {
    const ear = mesh(new THREE.ConeGeometry(0.036, 0.055, 4), stripe, side * 0.072, 0.088, -0.005);
    ear.rotation.y = Math.PI / 4;
    return ear;
  });
  // Shut eyes are contented little lines; the open pair only shows when he is startled.
  const closed = sides((side) => mesh(sphere(0.016), dark, side * 0.046, 0.016, 0.09, [1.5, 0.22, 0.5]));
  const open = sides((side) => {
    const eye = new THREE.Group();
    eye.add(mesh(sphere(0.023), materialFor('#b7e36b', 'default', 0.35), side * 0.046, 0.018, 0.082));
    eye.add(mesh(sphere(0.012), dark, side * 0.047, 0.018, 0.1));
    return eye;
  });
  head.add(
    mesh(sphere(0.1), fur, 0, 0, 0, [1.2, 1, 1]),
    ...sides((side) => mesh(sphere(0.05), cream, side * 0.055, -0.04, 0.062)),
    mesh(sphere(0.03), cream, 0, -0.03, 0.085, [1.3, 0.8, 1]),
    mesh(sphere(0.012), materialFor('#f4a6b8'), 0, -0.012, 0.112),
    mesh(sphere(0.1), stripe, 0, 0.012, -0.02, [0.35, 0.95, 0.9]),
    ...ears,
    ...closed,
    ...open,
  );
  return { head, ears, closed, open };
}

function buildLegs(fur) {
  const paw = materialFor('#ffffff', 'fabric');
  return [
    [-0.1, 0.2],
    [0.1, 0.2],
    [-0.11, -0.13],
    [0.11, -0.13],
  ].map(([x, z]) => {
    const pivot = new THREE.Group();
    pivot.position.set(x, GARY_LEG_TUCKED, z);
    pivot.add(mesh(new THREE.CylinderGeometry(0.036, 0.032, 0.09, 8), fur, 0, -0.045, 0));
    pivot.add(mesh(sphere(0.042), paw, 0, -0.092, 0.006, [1, 0.8, 1.15]));
    return pivot;
  });
}

/** Fat ginger loaf facing +Z with his belly on y = 0. Returns handles for animation. */
export function createGaryModel() {
  const group = new THREE.Group();
  // Everything that rolls hangs off a pivot through the middle of his body.
  const roller = new THREE.Group();
  roller.position.y = GARY_CENTRE;
  const body = new THREE.Group();
  body.position.y = -GARY_CENTRE;
  roller.add(body);
  const fur = materialFor(FUR, 'fabric');
  const stripe = materialFor(STRIPE, 'fabric');
  const cream = materialFor(CREAM, 'fabric');

  const barrel = mesh(sphere(BODY_RADIUS), fur, 0, GARY_CENTRE, 0, [1.2, 0.92, 1.5]);
  const tummy = mesh(sphere(BODY_RADIUS * 0.9), cream, 0, GARY_CENTRE - 0.04, 0.02, [1.02, 0.92, 1.35]);
  const stripes = [-0.13, -0.03, 0.07].map((z) => mesh(sphere(BODY_RADIUS), stripe, 0, GARY_CENTRE + 0.004, z, [1.205, 0.925, 0.13]));
  const { head, ears, closed, open } = buildHead(fur, stripe, cream);
  const collar = mesh(new THREE.TorusGeometry(0.1, 0.014, 6, 18), materialFor('#7b5ea7'), 0, 0.165, 0.2);
  collar.rotation.x = Math.PI / 2 - 0.35;
  const bell = mesh(sphere(0.022), materialFor('#f2c14e', 'metal'), 0, 0.085, 0.262);

  // The tail lies curled along his right side.
  const tail = new THREE.Group();
  tail.position.set(0.1, 0.05, -0.2);
  const tailBase = mesh(new THREE.CylinderGeometry(0.03, 0.04, 0.22, 8), fur, 0.07, 0, 0.09);
  tailBase.rotation.x = Math.PI / 2;
  tail.add(tailBase, mesh(sphere(0.036), cream, 0.07, 0, 0.2));
  const legs = buildLegs(fur);

  body.add(barrel, tummy, ...stripes, head, collar, bell, tail, ...legs);
  group.add(roller);

  const label = new THREE.Sprite(new THREE.SpriteMaterial({ depthTest: false, transparent: true, sizeAttenuation: false }));
  label.scale.set(0.16, 0.05, 1);
  label.position.set(0, 0.58, 0);
  label.renderOrder = 10;
  group.add(label);
  const setLabel = (text, background) => {
    label.material.map?.dispose();
    label.material.map = createLabelTexture(text, background);
    label.material.needsUpdate = true;
  };

  return { group, roller, head, ears, closed, open, tail, legs, label, setLabel };
}

const GIFT_BUILDERS = {
  sock() {
    const wool = materialFor('#d1495b', 'fabric');
    return [
      mesh(new THREE.CapsuleGeometry(0.03, 0.09, 4, 8), wool, 0, 0.03, 0, [1, 1, 1]).rotateX(Math.PI / 2),
      mesh(sphere(0.034), wool, 0, 0.034, 0.075, [1, 0.9, 1.3]),
      mesh(new THREE.CylinderGeometry(0.033, 0.033, 0.03, 10), materialFor('#fffaf0', 'fabric'), 0, 0.03, -0.06).rotateX(Math.PI / 2),
    ];
  },
  duck() {
    const yellow = materialFor('#f6c945');
    const beak = mesh(new THREE.ConeGeometry(0.016, 0.035, 6), materialFor('#f28f3b'), 0, 0.095, 0.075);
    beak.rotation.x = Math.PI / 2;
    return [
      mesh(sphere(0.055), yellow, 0, 0.045, 0, [1, 0.8, 1.25]),
      mesh(sphere(0.036), yellow, 0, 0.1, 0.035),
      beak,
      mesh(sphere(0.007), materialFor('#15151a'), 0.02, 0.11, 0.062),
      mesh(sphere(0.007), materialFor('#15151a'), -0.02, 0.11, 0.062),
    ];
  },
  feather() {
    const quill = mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.2, 5), materialFor('#fffaf0'), 0, 0.02, 0);
    quill.rotation.x = Math.PI / 2;
    return [mesh(sphere(0.05), materialFor('#aeb7c4', 'fabric'), 0, 0.022, 0.02, [0.55, 0.12, 1.5]), quill];
  },
  ribbon() {
    const satin = materialFor('#e8303a', 'fabric');
    const loops = sides((side) => {
      const loop = mesh(new THREE.TorusGeometry(0.04, 0.013, 6, 14), satin, side * 0.045, 0.05, 0);
      loop.rotation.y = side * 0.5;
      return loop;
    });
    const tails = sides((side) => mesh(new THREE.BoxGeometry(0.022, 0.008, 0.11), satin, side * 0.03, 0.008, 0.06));
    return [...loops, ...tails, mesh(sphere(0.018), satin, 0, 0.05, 0)];
  },
  fish() {
    const tail = mesh(new THREE.ConeGeometry(0.04, 0.06, 4), materialFor('#f28f3b'), 0, 0.045, -0.1);
    tail.rotation.x = Math.PI / 2;
    tail.scale.x = 0.35;
    return [
      mesh(sphere(0.05), materialFor('#ff8c42'), 0, 0.045, 0, [0.6, 0.9, 1.7]),
      mesh(sphere(0.051), materialFor('#fffaf0'), 0, 0.045, 0.01, [0.61, 0.91, 0.25]),
      tail,
      mesh(sphere(0.009), materialFor('#15151a'), 0.026, 0.058, 0.055),
    ];
  },
};

let heartTexture = null;

/** A present for Gary, with a pink ring and a floating heart while it waits to be found. */
export function createGiftModel(gift) {
  const group = new THREE.Group();
  const item = new THREE.Group();
  item.add(...GIFT_BUILDERS[gift.id]());
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(0.15, 0.18, 28),
    new THREE.MeshBasicMaterial({ color: '#ff8fb8', transparent: true, opacity: 0.85, side: THREE.DoubleSide }),
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.004;
  heartTexture ??= createGlyphTexture('♥');
  const heart = new THREE.Sprite(new THREE.SpriteMaterial({ map: heartTexture, color: '#ff8fb8', transparent: true, depthWrite: false }));
  heart.scale.setScalar(0.09);
  group.add(item, ring, heart);
  return { group, item, ring, heart };
}
