import * as THREE from 'three';

import { materialFor } from './materials.js';
import { createGlowTexture, createGlyphTexture } from './textures.js';

const HINT_RANGE = 5;
const MUG_FALL_TIME = 0.55;
const rollAxis = new THREE.Vector3();

function buildDot() {
  const group = new THREE.Group();
  const core = new THREE.Mesh(new THREE.CircleGeometry(0.045, 20), new THREE.MeshBasicMaterial({ color: '#ff2a2a' }));
  core.rotation.x = -Math.PI / 2;
  const halo = new THREE.Sprite(
    new THREE.SpriteMaterial({ map: createGlowTexture(), color: '#ff3030', transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }),
  );
  halo.scale.setScalar(0.34);
  halo.position.y = 0.03;
  group.add(core, halo);
  return { group, halo };
}

function buildMug(mug) {
  const group = new THREE.Group();
  const material = materialFor(mug.hex);
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.043, 0.1, 16), material);
  body.position.y = 0.05;
  body.castShadow = true;
  const handle = new THREE.Mesh(new THREE.TorusGeometry(0.03, 0.009, 6, 12), material);
  handle.position.set(0, 0.05, 0.055);
  handle.rotation.y = Math.PI / 2;
  group.add(body, handle);
  return { group, fall: 0, wobble: 0 };
}

function buildMat(melody) {
  const group = new THREE.Group();
  const span = 0.75 + melody.size + 0.2;
  const base = new THREE.Mesh(new THREE.BoxGeometry(span, 0.012, span), materialFor('#2b2d42', 'fabric'));
  base.position.set(melody.x, melody.y + 0.006, melody.z);
  base.receiveShadow = true;
  group.add(base);
  const pads = melody.pads.map((pad) => {
    const material = new THREE.MeshStandardMaterial({ color: pad.hex, emissive: pad.hex, emissiveIntensity: 0.12, roughness: 0.6 });
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(melody.size, 0.012, melody.size), material);
    mesh.position.set(pad.x, melody.y + 0.018, pad.z);
    group.add(mesh);
    return { mesh, material, glow: 0 };
  });
  return { group, pads };
}

function buildYarn() {
  const group = new THREE.Group();
  const ball = new THREE.Group();
  const wool = materialFor('#e84a8a', 'fabric');
  const core = new THREE.Mesh(new THREE.SphereGeometry(0.09, 16, 12), wool);
  core.castShadow = true;
  ball.add(core);
  [0, 1, 2].forEach((i) => {
    const strand = new THREE.Mesh(new THREE.TorusGeometry(0.088, 0.008, 5, 18), materialFor('#ff8fb8', 'fabric'));
    strand.rotation.set(i * 1.1, i * 0.9, 0);
    ball.add(strand);
  });
  ball.position.y = 0.09;
  group.add(ball);
  return { group, ball };
}

function buildMarker(texture, color, size) {
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: texture, color, transparent: true, depthWrite: false }));
  sprite.scale.setScalar(size);
  sprite.visible = false;
  return sprite;
}

/** The moving parts of the puzzles, and the markers that hint at nap spots. */
export function createProps(scene) {
  const root = new THREE.Group();
  scene.add(root);
  const zedTexture = createGlyphTexture('Z');
  const glintTexture = createGlyphTexture('✦');
  const dot = buildDot();
  const yarn = buildYarn();
  root.add(dot.group, yarn.group);
  let mugs = [];
  let mat = null;
  let markers = [];
  let dynamic = new THREE.Group();
  root.add(dynamic);

  function reset(game) {
    root.remove(dynamic);
    dynamic.traverse((node) => {
      if (node.isMesh && node.geometry) node.geometry.dispose();
    });
    dynamic = new THREE.Group();
    root.add(dynamic);
    mugs = game.puzzles.mugs.mugs.map((mug) => {
      const model = buildMug(mug);
      dynamic.add(model.group);
      return model;
    });
    mat = buildMat(game.puzzles.melody);
    dynamic.add(mat.group);
    markers = game.naps.spots.map(() => {
      const glint = buildMarker(glintTexture, '#ffe08a', 0.1);
      const zed = buildMarker(zedTexture, '#9ad1ff', 0.16);
      dynamic.add(glint, zed);
      return { glint, zed };
    });
  }

  function syncDot(game, time) {
    const state = game.puzzles.dot;
    dot.group.visible = !state.solved;
    if (state.solved) return;
    // A laser dot is never quite still.
    dot.group.position.set(state.x + Math.sin(time * 7.3) * 0.012, state.y + 0.016, state.z + Math.cos(time * 9.1) * 0.012);
    dot.halo.scale.setScalar(0.3 + Math.sin(time * 6) * 0.05);
  }

  function syncMugs(game, time, dt) {
    const state = game.puzzles.mugs;
    state.mugs.forEach((mug, i) => {
      const model = mugs[i];
      model.fall = mug.down ? Math.min(1, model.fall + dt / MUG_FALL_TIME) : 0;
      model.wobble = Math.max(0, model.wobble - dt * 2.5);
      const t = model.fall;
      model.group.visible = t < 1;
      model.group.position.set(mug.x + t * 0.55, mug.y - t * t * 0.9, mug.z);
      model.group.rotation.z = -t * 2.6 + Math.sin(time * 38) * 0.22 * model.wobble;
    });
  }

  function syncMat(game, time, dt) {
    const { melody } = game.puzzles;
    const waiting = melody.phase === 'input';
    mat.pads.forEach((pad, i) => {
      pad.glow = Math.max(0, pad.glow - dt * 2.2);
      const idle = melody.solved ? 0.5 + Math.sin(time * 5 + i) * 0.3 : waiting ? 0.2 + Math.sin(time * 3) * 0.05 : 0.1;
      pad.material.emissiveIntensity = idle + pad.glow * 1.6;
      pad.mesh.position.y = melody.y + 0.018 - (melody.standing === i ? 0.006 : 0);
    });
  }

  function syncYarn(game, dt) {
    const state = game.puzzles.yarn;
    yarn.group.position.set(state.x, state.y + (state.solved ? 0.06 : 0), state.z);
    const speed = Math.hypot(state.vx, state.vz);
    if (speed > 0.01) yarn.ball.rotateOnWorldAxis(rollAxis.set(state.vz / speed, 0, -state.vx / speed), (speed / 0.09) * dt);
  }

  function syncMarkers(game, time) {
    const { player } = game;
    game.naps.spots.forEach((spot, i) => {
      const { glint, zed } = markers[i];
      const near = Math.hypot(spot.x - player.x, spot.z - player.z) < HINT_RANGE && Math.abs(spot.y - player.y) < 2.4;
      // Unfound spots twinkle when the cat is close; found ones wear a Z until they have been slept in.
      glint.visible = !spot.found && near;
      zed.visible = spot.found && !spot.napped;
      const bob = Math.sin(time * 2 + i) * 0.03;
      glint.position.set(spot.x, spot.y + 0.3 + bob, spot.z);
      glint.material.rotation = time * 0.8;
      glint.material.opacity = 0.55 + Math.sin(time * 4 + i) * 0.35;
      zed.position.set(spot.x, spot.y + 0.42 + bob, spot.z);
    });
  }

  function sync(game, time, dt) {
    syncDot(game, time);
    syncMugs(game, time, dt);
    syncMat(game, time, dt);
    syncYarn(game, dt);
    syncMarkers(game, time);
  }

  return {
    reset,
    sync,
    flashPad(index) {
      if (mat) mat.pads[index].glow = 1;
    },
    wobbleMugs() {
      for (const model of mugs) model.wobble = 1;
    },
  };
}
