import * as THREE from 'three';

import { PLAYER } from '../game/config.js';
import { createActors } from './actors.js';
import { createEffects } from './effects.js';
import { buildFlat } from './flat-builder.js';

const BASE_FOV = 75;
const PORTRAIT_FOV = 92;
const LAMPS = [
  [-1.45, 0.9, 2.6, '#ffd9a0'],
  [0.45, 1.6, 4.5, '#ffd9a0'],
  [6.7, 0.85, 2.1, '#ffc6e0'],
  [4, 2.3, -2.2, '#fff4e0'],
];
const CRUMBS = ['#d9a05b', '#f6c945', '#b5533c', '#fffaf0'];
const STARS = ['#ffd166', '#fffaf0', '#ff9f1c'];
const HEARTS = ['#ff5d8f', '#ff8fab', '#ffd166'];

// Quality steps tried in order when the frame rate stays low: [pixel-ratio cap, shadows].
const QUALITY_STEPS = [
  [2, true],
  [1.5, true],
  [1, true],
  [0.75, false],
  [0.5, false],
];
const SLOW_FPS = 24;
const FPS_SAMPLE_SECONDS = 1.5;
const WARM_UP_MS = 2500;

function addLights(scene, lowQuality) {
  scene.add(new THREE.HemisphereLight('#fff6e6', '#a48b6f', 1.5));
  const sun = new THREE.DirectionalLight('#fff0d2', 1.7);
  sun.position.set(5, 9, 3.5);
  sun.castShadow = true;
  const size = lowQuality ? 1024 : 2048;
  sun.shadow.mapSize.set(size, size);
  Object.assign(sun.shadow.camera, { left: -9, right: 9, top: 7, bottom: -7, near: 1, far: 20 });
  sun.shadow.bias = -0.0006;
  sun.shadow.normalBias = 0.02;
  scene.add(sun);
  scene.userData.sun = sun;
  for (const [x, y, z, color] of LAMPS) {
    const lamp = new THREE.PointLight(color, 2.2, 6, 1.6);
    lamp.position.set(x, y, z);
    scene.add(lamp);
  }
}

/** Owns the Three.js renderer, scene and first-person camera. */
export function createView(canvas, { lowQuality = false, startAtLowest = false, reducedMotion = false } = {}) {
  const antialias = !lowQuality && !startAtLowest;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias, powerPreference: 'high-performance' });
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#bfe6ff');
  const camera = new THREE.PerspectiveCamera(BASE_FOV, 1, 0.03, 60);
  camera.rotation.order = 'YXZ';
  scene.add(buildFlat());
  addLights(scene, lowQuality);
  const actors = createActors(scene);
  const effects = createEffects(scene);

  const rig = { y: 0, bob: 0, bobAmount: 0, shake: 0, dip: 0, dipVelocity: 0, fovKick: 0, baseFov: BASE_FOV };
  const quality = {
    step: startAtLowest ? QUALITY_STEPS.length - 1 : lowQuality ? 1 : 0,
    frames: 0,
    since: performance.now() + WARM_UP_MS,
  };
  let time = 0;

  function resize() {
    const width = canvas.clientWidth || window.innerWidth;
    const height = canvas.clientHeight || window.innerHeight;
    const [ratioCap, shadows] = QUALITY_STEPS[quality.step];
    scene.userData.sun.castShadow = shadows;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, ratioCap));
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    rig.baseFov = height > width ? PORTRAIT_FOV : BASE_FOV;
    camera.fov = rig.baseFov;
    camera.updateProjectionMatrix();
  }

  const effectiveQuality = (step) => {
    const [ratioCap, shadows] = QUALITY_STEPS[step];
    return `${Math.min(window.devicePixelRatio || 1, ratioCap)}|${shadows}`;
  };

  /** Steps quality down (never back up) while the measured frame rate stays poor. */
  function monitorFrameRate() {
    const now = performance.now();
    // Shader compilation makes the first moments slow on any device; do not judge those.
    if (now < quality.since) return;
    quality.frames += 1;
    const seconds = (now - quality.since) / 1000;
    if (seconds < FPS_SAMPLE_SECONDS) return;
    const fps = quality.frames / seconds;
    quality.frames = 0;
    quality.since = now;
    const last = QUALITY_STEPS.length - 1;
    if (fps >= SLOW_FPS || quality.step >= last) return;
    // Skip steps that change nothing on this screen (e.g. a ratio cap above the device's own).
    const before = effectiveQuality(quality.step);
    do quality.step += 1;
    while (quality.step < last && effectiveQuality(quality.step) === before);
    resize();
  }

  function reset(game) {
    actors.reset(game);
    effects.clear();
    Object.assign(rig, { y: game.player.y, bob: 0, bobAmount: 0, shake: 0, dip: 0, dipVelocity: 0, fovKick: 0 });
  }

  function updateRig(player, dt) {
    const speed = Math.hypot(player.vx, player.vz);
    // Smooth small step-ups (rugs, cushions) but track jumps and falls exactly.
    rig.y = player.onGround ? rig.y + (player.y - rig.y) * Math.min(1, 22 * dt) : player.y;
    const moving = player.onGround && speed > 0.3;
    rig.bobAmount += ((moving ? Math.min(1, speed / PLAYER.walkSpeed) : 0) - rig.bobAmount) * Math.min(1, 10 * dt);
    rig.bob += speed * dt * 3.4;
    rig.dipVelocity += (-180 * rig.dip - 16 * rig.dipVelocity) * dt;
    rig.dip += rig.dipVelocity * dt;
    rig.shake = Math.max(0, rig.shake - dt * 2.4);
    rig.fovKick += ((player.pounceTimer > 0 ? 9 : 0) - rig.fovKick) * Math.min(1, 9 * dt);
  }

  function placeCamera(player) {
    const motion = reducedMotion ? 0 : 1;
    const bobY = Math.sin(rig.bob * 2) * 0.011 * rig.bobAmount * motion;
    const bobX = Math.cos(rig.bob) * 0.008 * rig.bobAmount * motion;
    const shake = rig.shake * rig.shake * 0.05 * motion;
    const munch = player.eatTimer > 0 ? Math.sin(player.eatTimer * 28) * 0.05 + 0.18 : 0;
    camera.position.set(
      player.x + Math.cos(player.yaw) * bobX,
      rig.y + PLAYER.eyeHeight + bobY + rig.dip * motion,
      player.z - Math.sin(player.yaw) * bobX,
    );
    camera.rotation.set(
      player.pitch - munch + (Math.random() - 0.5) * shake,
      player.yaw + (Math.random() - 0.5) * shake,
      (Math.random() - 0.5) * shake,
    );
    const fov = rig.baseFov + rig.fovKick * motion;
    if (Math.abs(camera.fov - fov) > 0.01) {
      camera.fov = fov;
      camera.updateProjectionMatrix();
    }
  }

  /** Draws one frame of gameplay. `animate` is false while paused so the world holds still. */
  function render(game, dt, animate = true) {
    const step = animate ? dt : 0;
    time += step;
    updateRig(game.player, step);
    placeCamera(game.player);
    actors.sync(game, time, step);
    effects.update(step);
    renderer.render(scene, camera);
    monitorFrameRate();
  }

  /** Slow fly-around used behind the title screen. */
  function renderMenu(game, dt) {
    time += dt;
    const angle = time * 0.12;
    camera.position.set(-3 + Math.cos(angle) * 1.6, 1.25, 0.2 + Math.sin(angle) * 1.6);
    camera.rotation.set(-0.32, angle + Math.PI / 2 + 0.9, 0);
    actors.sync(game, time, dt);
    effects.update(dt);
    renderer.render(scene, camera);
    monitorFrameRate();
  }

  const reactions = {
    eat: ({ food }) => {
      effects.burst(food.x, food.y + 0.08, food.z, { glyph: 'dot', colors: CRUMBS, count: 14, size: 0.03, life: 0.6 });
      effects.burst(food.x, food.y + 0.15, food.z, { glyph: 'spark', colors: STARS, count: 5, lift: 2, size: 0.07 });
    },
    catch: ({ mouse, aerial }) => {
      effects.burst(mouse.x, 0.08, mouse.z, { glyph: 'star', colors: STARS, count: aerial ? 18 : 12, size: 0.07 });
      rig.shake = Math.max(rig.shake, 0.5);
    },
    friendCatch: ({ mouse }) => {
      effects.burst(mouse.x, 0.08, mouse.z, { glyph: 'star', colors: STARS, count: 8, size: 0.06 });
      effects.burst(mouse.x, 0.3, mouse.z, { glyph: 'heart', colors: HEARTS, count: 3, gravity: -0.5, lift: 0.6 });
    },
    befriended: (_, game) => {
      const { x, z } = game.rival;
      effects.burst(x, 0.4, z, { glyph: 'heart', colors: HEARTS, count: 16, gravity: -0.6, lift: 0.8, life: 1.4, speed: 0.6, size: 0.09 });
    },
    rivalHit: (_, game) => {
      const { x, z } = game.rival;
      effects.burst(x, 0.25, z, { glyph: 'star', colors: STARS, count: 12, size: 0.08 });
      effects.burst(x, 0.2, z, { glyph: 'puff', colors: ['#e8943a', '#fff3e0'], count: 6, gravity: 1, size: 0.1 });
      rig.shake = Math.max(rig.shake, 0.6);
    },
    playerHit: () => {
      rig.shake = 1;
    },
    land: ({ impact }, game) => {
      rig.dipVelocity -= Math.min(impact, 7) * 0.12;
      if (impact < 3.5) return;
      const { x, y, z } = game.player;
      effects.burst(x, y + 0.02, z, { glyph: 'puff', colors: ['#fffaf0'], count: 5, lift: 0.3, gravity: 0.5, speed: 0.8, size: 0.08, life: 0.45 });
    },
    mouseAlert: ({ mouse }) => {
      effects.burst(mouse.x, 0.16, mouse.z, { glyph: 'spark', colors: ['#fffaf0'], count: 1, speed: 0, lift: 0.5, gravity: 0, life: 0.5 });
    },
    mouseSpawn: ({ mouse }) => {
      effects.burst(mouse.x, 0.05, mouse.z, { glyph: 'puff', colors: ['#d9c7a3'], count: 4, lift: 0.3, gravity: 0.5, size: 0.06 });
    },
    fightLost: ({ food }) => {
      if (food) effects.burst(food.x, food.y + 0.1, food.z, { glyph: 'puff', colors: ['#fffaf0', '#e8943a'], count: 10, gravity: 0.5 });
    },
    fightWon: (_, game) => {
      const { x, z } = game.rival;
      effects.burst(x, 0.3, z, { glyph: 'star', colors: STARS, count: 24, speed: 2, lift: 2.4, size: 0.09, life: 1 });
    },
    rivalEnter: () => actors.rattleFlap(4),
    rivalGone: () => actors.rattleFlap(-5),
  };

  /** Turns game events into particles and camera feedback. */
  function handleEvents(events, game) {
    for (const event of events) reactions[event.type]?.(event, game);
  }

  resize();
  return { render, renderMenu, handleEvents, reset, resize, camera, flapAngle: actors.flapAngle, qualityStep: () => quality.step };
}
