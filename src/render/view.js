import * as THREE from 'three';

import { PLAYER } from '../game/config.js';
import { lamps, zoneAt } from '../game/layout/index.js';
import { createActors } from './actors.js';
import { createEffects } from './effects.js';
import { buildFlat } from './flat-builder.js';
import { createProps } from './props.js';
import { createSky } from './sky.js';

const MAX_SPRING_STEP = 1 / 30;
const BASE_FOV = 75;
const PORTRAIT_FOV = 92;
// A phone cannot afford a light per lamp, so a small pool is moved to the lamps nearest the cat.
const LAMP_POOL = 4;
const LAMP_RANGE = 6;
const LAMP_REFRESH = 0.35;
const SHADOW_SPAN = 11;
const SHADOW_SNAP = 0.5;
// West of this line in the yard the upstairs flat is the nearer interior; east of it, home.
const YARD_MIDLINE = -9.4;
const ZED_INTERVAL = 0.55;
const CRUMBS = ['#d9a05b', '#f6c945', '#b5533c', '#fffaf0'];
const STARS = ['#ffd166', '#fffaf0', '#ff9f1c'];
const HEARTS = ['#ff5d8f', '#ff8fab', '#ffd166'];
const DREAMS = ['#9ad1ff', '#fffaf0', '#c9b6ff'];
const SAMPLE_SIZE = 64;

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
  const ambient = new THREE.HemisphereLight('#fff6e6', '#a48b6f', 1.5);
  scene.add(ambient);
  const sun = new THREE.DirectionalLight('#fff0d2', 1.7);
  sun.castShadow = true;
  const size = lowQuality ? 1024 : 2048;
  sun.shadow.mapSize.set(size, size);
  Object.assign(sun.shadow.camera, { left: -SHADOW_SPAN, right: SHADOW_SPAN, top: SHADOW_SPAN, bottom: -SHADOW_SPAN, near: 1, far: 40 });
  sun.shadow.bias = -0.0006;
  sun.shadow.normalBias = 0.02;
  scene.add(sun, sun.target);
  const pool = [...Array(LAMP_POOL)].map(() => {
    const lamp = new THREE.PointLight('#ffd9a0', 0, LAMP_RANGE, 1.6);
    scene.add(lamp);
    return lamp;
  });
  return { ambient, sun, pool, refresh: 0 };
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
  const camera = new THREE.PerspectiveCamera(BASE_FOV, 1, 0.03, 260);
  camera.rotation.order = 'YXZ';
  const world = buildFlat();
  scene.add(world.group);
  const sky = createSky(scene);
  const lights = addLights(scene, lowQuality);
  const actors = createActors(scene);
  const props = createProps(scene);
  const effects = createEffects(scene);
  let zedTimer = 0;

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
    lights.sun.castShadow = shadows;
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

  /** Draws only the interiors the cat could possibly see from where it is. */
  function showZones(x) {
    const zone = zoneAt(x);
    const nearHome = zone === 'home' || (zone === 'yard' && x > YARD_MIDLINE);
    world.zones.home.visible = nearHome;
    world.zones.upper.visible = !nearHome;
  }

  /** Moves the day along and keeps the sun, its shadow and the lamp pool centred on the cat. */
  function updateLighting(focus, progress, dt) {
    const mood = sky.update(progress, dt, camera.position);
    renderer.toneMappingExposure = mood.exposure;
    lights.ambient.intensity = mood.ambient;
    lights.sun.color.copy(mood.sun);
    lights.sun.intensity = mood.sunPower;
    // Snapping the shadow's centre to a grid stops its edges crawling as the cat walks.
    const cx = Math.round(focus.x / SHADOW_SNAP) * SHADOW_SNAP;
    const cz = Math.round(focus.z / SHADOW_SNAP) * SHADOW_SNAP;
    const cy = Math.round(focus.y);
    lights.sun.target.position.set(cx, cy, cz);
    lights.sun.position.set(cx + 5, cy + mood.height + 2, cz + 3.5);
    for (const beam of world.sunbeams) {
      const [patch, shaft] = beam.userData.materials;
      patch.opacity = 0.26 * mood.glow;
      shaft.opacity = 0.09 * mood.glow;
    }
    lights.refresh -= dt;
    if (lights.refresh > 0 && dt > 0) return;
    lights.refresh = LAMP_REFRESH;
    const nearest = lamps
      .map((lamp) => ({ lamp, distance: Math.hypot(lamp[0] - focus.x, lamp[1] - focus.y, lamp[2] - focus.z) }))
      .sort((a, b) => a.distance - b.distance);
    lights.pool.forEach((light, i) => {
      const [x, y, z, color] = nearest[i].lamp;
      light.position.set(x, y, z);
      light.color.set(color);
      light.intensity = mood.lamps;
    });
  }

  function reset(game) {
    actors.reset(game);
    props.reset(game);
    effects.clear();
    zedTimer = 0;
    Object.assign(rig, { y: game.player.y, bob: 0, bobAmount: 0, shake: 0, dip: 0, dipVelocity: 0, fovKick: 0 });
  }

  function updateRig(player, dt) {
    const speed = Math.hypot(player.vx, player.vz);
    // Smooth small step-ups (rugs, cushions) but track jumps and falls exactly.
    rig.y = player.onGround ? rig.y + (player.y - rig.y) * Math.min(1, 22 * dt) : player.y;
    const moving = player.onGround && speed > 0.3;
    rig.bobAmount += ((moving ? Math.min(1, speed / PLAYER.walkSpeed) : 0) - rig.bobAmount) * Math.min(1, 10 * dt);
    rig.bob += speed * dt * 3.4;
    // The landing spring blows up if stepped further than about 80 ms at once, which a slow phone can do.
    const springStep = Math.min(dt, MAX_SPRING_STEP);
    rig.dipVelocity += (-180 * rig.dip - 16 * rig.dipVelocity) * springStep;
    rig.dip += rig.dipVelocity * springStep;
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
    showZones(game.player.x);
    updateLighting(game.player, game.elapsed / game.duration, step);
    actors.sync(game, time, step);
    props.sync(game, time, step);
    dream(game, step);
    effects.update(step);
    renderer.render(scene, camera);
    monitorFrameRate();
  }

  /** A sleeping cat drifts a slow stream of Zs. */
  function dream(game, dt) {
    if (!game.naps.active) {
      zedTimer = 0;
      return;
    }
    zedTimer -= dt;
    if (zedTimer > 0) return;
    zedTimer = ZED_INTERVAL;
    const { x, y, z, yaw } = game.player;
    effects.burst(x - Math.sin(yaw) * 0.25, y + 0.3, z - Math.cos(yaw) * 0.25, { glyph: 'zed', colors: DREAMS, count: 1, speed: 0.12, lift: 0.35, gravity: -0.15, life: 1.3, size: 0.09 });
  }

  /** Renders a frame and reads it back, scaled down to width × height, as RGBA bytes. */
  function grabFrame(game, width, height) {
    render(game, 0, false);
    const probe = document.createElement('canvas');
    probe.width = width;
    probe.height = height;
    const context = probe.getContext('2d');
    // Same task as the render call, so the drawing buffer has not been handed to the compositor yet.
    context.drawImage(canvas, 0, 0, width, height);
    return context.getImageData(0, 0, width, height).data;
  }

  /** Renders a frame and counts the distinct colours in it. Used by browser tests to prove the scene drew. */
  function sampleColours(game) {
    const data = grabFrame(game, SAMPLE_SIZE, SAMPLE_SIZE);
    const colours = new Set();
    for (let i = 0; i < data.length; i += 4) colours.add((data[i] << 16) | (data[i + 1] << 8) | data[i + 2]);
    return colours.size;
  }

  /**
   * For browser tests that check what is on screen: a small copy of the frame, plus where the
   * given world points [x, y, z] land in it (u, v from the top-left corner, 0..1 when on screen).
   */
  function inspect(game, points, width = 96, height = 54) {
    const pixels = Array.from(grabFrame(game, width, height));
    const spot = new THREE.Vector3();
    const projected = points.map(([x, y, z]) => {
      spot.set(x, y, z).applyMatrix4(camera.matrixWorldInverse);
      const inFront = spot.z < 0;
      spot.applyMatrix4(camera.projectionMatrix);
      return { u: (spot.x + 1) / 2, v: (1 - spot.y) / 2, inFront };
    });
    return { width, height, pixels, points: projected };
  }

  /** Slow fly-around used behind the title screen. */
  function renderMenu(game, dt) {
    time += dt;
    const angle = time * 0.12;
    camera.position.set(-3 + Math.cos(angle) * 1.6, 1.25, 0.2 + Math.sin(angle) * 1.6);
    camera.rotation.set(-0.32, angle + Math.PI / 2 + 0.9, 0);
    showZones(camera.position.x);
    updateLighting(camera.position, 0.2, dt);
    actors.sync(game, time, dt);
    props.sync(game, time, dt);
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
    flapPass: ({ flap, direction }) => actors.rattleFlap(direction === 'west' ? -3 : 3, flap),
    spotFound: ({ spot }) => {
      effects.burst(spot.x, spot.y + 0.2, spot.z, { glyph: 'spark', colors: STARS, count: 7, speed: 0.6, lift: 1.1, gravity: 1.5, size: 0.07, life: 0.9 });
    },
    napDone: ({ spot, award }, game) => {
      if (!award) return;
      const { x, y, z } = spot ?? game.player;
      effects.burst(x, y + 0.25, z, { glyph: 'heart', colors: HEARTS, count: 10, gravity: -0.5, lift: 0.7, life: 1.3, speed: 0.5, size: 0.08 });
      effects.burst(x, y + 0.2, z, { glyph: 'star', colors: STARS, count: 8, speed: 1, size: 0.06 });
    },
    dotCaught: ({ x, y, z }) => {
      effects.burst(x, y + 0.05, z, { glyph: 'star', colors: ['#ff3030', '#ffd166', '#fffaf0'], count: 12, size: 0.06 });
    },
    mugKnocked: ({ mug }) => {
      effects.burst(mug.x + 0.5, mug.y - 0.85, mug.z, { glyph: 'dot', colors: [mug.hex, '#fffaf0'], count: 12, speed: 1.4, lift: 1.2, size: 0.035, life: 0.7 });
      rig.shake = Math.max(rig.shake, 0.35);
    },
    mugWrong: () => props.wobbleMugs(),
    melodyNote: ({ pad }, game) => {
      props.flashPad(pad.index);
      effects.burst(pad.x, game.puzzles.melody.y + 0.1, pad.z, { glyph: 'note', colors: [pad.hex], count: 2, speed: 0.2, lift: 0.9, gravity: -0.2, life: 0.9, size: 0.09 });
    },
    yarnReset: (_, game) => {
      const { x, y, z } = game.puzzles.yarn;
      effects.burst(x, y + 0.1, z, { glyph: 'puff', colors: ['#ff8fb8', '#fffaf0'], count: 6, lift: 0.4, gravity: 0.5, size: 0.08 });
    },
    garyMet: (_, game) => {
      const { x, y, z } = game.gary;
      effects.burst(x, y + 0.45, z, { glyph: 'zed', colors: DREAMS, count: 2, speed: 0.1, lift: 0.4, gravity: -0.15, life: 1.4, size: 0.09 });
    },
    garyFlop: (_, game) => {
      const { x, y, z } = game.gary;
      effects.burst(x, y + 0.05, z, { glyph: 'puff', colors: ['#fffaf0', '#f2c9a0'], count: 7, lift: 0.4, gravity: 0.5, speed: 0.9, size: 0.09, life: 0.6 });
      effects.burst(x, y + 0.35, z, { glyph: 'star', colors: STARS, count: 6, speed: 0.7, lift: 1.2, size: 0.06 });
    },
    garyUp: (_, game) => {
      const { x, y, z } = game.gary;
      effects.burst(x, y + 0.4, z, { glyph: 'zed', colors: DREAMS, count: 1, speed: 0.05, lift: 0.4, gravity: -0.15, life: 1.3, size: 0.09 });
    },
    giftPicked: ({ gift }) => {
      effects.burst(gift.x, gift.y + 0.12, gift.z, { glyph: 'spark', colors: ['#ff8fb8', '#fffaf0'], count: 8, speed: 0.6, lift: 1.1, gravity: 1.5, size: 0.07, life: 0.8 });
    },
    giftGiven: (_, game) => {
      const { x, y, z } = game.gary;
      effects.burst(x, y + 0.4, z, { glyph: 'heart', colors: HEARTS, count: 12, gravity: -0.6, lift: 0.8, life: 1.4, speed: 0.6, size: 0.09 });
    },
    allGifts: (_, game) => {
      const { x, y, z } = game.gary;
      effects.burst(x, y + 0.3, z, { glyph: 'star', colors: STARS, count: 24, speed: 2, lift: 2.4, size: 0.09, life: 1.1 });
    },
    puzzleSolved: (_, game) => {
      const { x, y, z } = game.player;
      effects.burst(x, y + 0.3, z, { glyph: 'star', colors: STARS, count: 26, speed: 2, lift: 2.6, size: 0.09, life: 1.1 });
    },
  };

  /** Turns game events into particles and camera feedback. */
  function handleEvents(events, game) {
    for (const event of events) reactions[event.type]?.(event, game);
  }

  resize();
  return { render, renderMenu, handleEvents, reset, resize, camera, sampleColours, inspect, garyRoll: actors.garyRoll, flapAngle: actors.flapAngle, qualityStep: () => quality.step };
}
