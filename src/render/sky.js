import * as THREE from 'three';

import { createGlowTexture } from './textures.js';

const DOME_RADIUS = 110;
const GROUND_SIZE = 260;

// The round runs from a bright afternoon to a golden evening. Each key is a moment in that
// journey (t = share of the round gone); everything in between is blended.
const KEYS = [
  { t: 0, top: '#5aa9f0', horizon: '#d9efff', sun: '#fff3d6', sunPower: 1.75, ambient: 1.5, lamps: 1.9, exposure: 1.05, glow: 0.9, height: 9 },
  { t: 0.55, top: '#4d8fe0', horizon: '#ffe6c2', sun: '#ffe2b0', sunPower: 1.6, ambient: 1.38, lamps: 2.4, exposure: 1.04, glow: 1.0, height: 6.5 },
  { t: 1, top: '#4a5fb0', horizon: '#ffb38a', sun: '#ffb070', sunPower: 1.3, ambient: 1.15, lamps: 3.3, exposure: 1.0, glow: 1.35, height: 3.6 },
];

const scratchA = new THREE.Color();
const scratchB = new THREE.Color();

function blendKeys(progress) {
  const t = Math.min(1, Math.max(0, progress));
  const next = KEYS.findIndex((key) => key.t >= t);
  const b = KEYS[Math.max(1, next)];
  const a = KEYS[Math.max(1, next) - 1];
  return { a, b, mix: (t - a.t) / (b.t - a.t) };
}

const lerp = (a, b, mix) => a + (b - a) * mix;
const lerpColor = (target, a, b, mix) => target.copy(scratchA.set(a)).lerp(scratchB.set(b), mix);

function buildDome() {
  const geometry = new THREE.SphereGeometry(DOME_RADIUS, 24, 12);
  const material = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: { top: { value: new THREE.Color() }, horizon: { value: new THREE.Color() } },
    vertexShader: 'varying float h; void main() { h = normalize(position).y; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader:
      'uniform vec3 top; uniform vec3 horizon; varying float h; void main() { float k = pow(clamp(h, 0.0, 1.0), 0.55); gl_FragColor = vec4(mix(horizon, top, k), 1.0); }',
  });
  const dome = new THREE.Mesh(geometry, material);
  dome.renderOrder = -10;
  dome.frustumCulled = false;
  return dome;
}

function buildClouds() {
  const texture = createGlowTexture();
  const puffs = [
    [-30, 26, -60, 34],
    [18, 30, -70, 44],
    [55, 24, -20, 30],
    [-62, 28, 10, 40],
    [-20, 32, 66, 46],
    [40, 27, 58, 32],
    [-70, 22, -40, 28],
  ];
  return puffs.map(([x, y, z, size]) => {
    const sprite = new THREE.Sprite(
      new THREE.SpriteMaterial({ map: texture, color: '#ffffff', transparent: true, opacity: 0.8, depthWrite: false, fog: false }),
    );
    sprite.position.set(x, y, z);
    sprite.scale.set(size, size * 0.42, 1);
    sprite.userData.homeX = x;
    return sprite;
  });
}

/** Sky dome, drifting clouds, a sun disc and the ground beyond the fences. */
export function createSky(scene) {
  const dome = buildDome();
  const clouds = buildClouds();
  const sunDisc = new THREE.Sprite(
    new THREE.SpriteMaterial({ map: createGlowTexture(), color: '#fff6d8', transparent: true, depthWrite: false, fog: false }),
  );
  sunDisc.scale.setScalar(26);
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(GROUND_SIZE, GROUND_SIZE), new THREE.MeshStandardMaterial({ color: '#7fb069', roughness: 1 }));
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = -0.03;
  ground.receiveShadow = true;
  const group = new THREE.Group();
  group.add(dome, sunDisc, ...clouds, ground);
  scene.add(group);
  scene.fog = new THREE.Fog('#d9efff', 26, 120);

  /**
   * Moves the day along. progress: 0 (start of round) to 1 (the humans are nearly home).
   * Returns the lighting for that moment: { sun, sunPower, ambient, lamps, exposure, glow, height }.
   */
  function update(progress, dt, cameraPosition) {
    const { a, b, mix } = blendKeys(progress);
    lerpColor(dome.material.uniforms.top.value, a.top, b.top, mix);
    lerpColor(dome.material.uniforms.horizon.value, a.horizon, b.horizon, mix);
    scene.fog.color.copy(dome.material.uniforms.horizon.value);
    // The dome and sun ride with the camera so the horizon never gets closer.
    dome.position.copy(cameraPosition);
    const height = lerp(a.height, b.height, mix);
    sunDisc.position.set(cameraPosition.x - 62, cameraPosition.y + height * 6.5, cameraPosition.z + 44);
    lerpColor(sunDisc.material.color, a.sun, b.sun, mix);
    for (const cloud of clouds) {
      cloud.position.x += dt * 0.5;
      if (cloud.position.x > 90) cloud.position.x = -90;
      lerpColor(cloud.material.color, '#ffffff', b.horizon, mix * 0.6);
    }
    return {
      sun: lerpColor(new THREE.Color(), a.sun, b.sun, mix),
      sunPower: lerp(a.sunPower, b.sunPower, mix),
      ambient: lerp(a.ambient, b.ambient, mix),
      lamps: lerp(a.lamps, b.lamps, mix),
      exposure: lerp(a.exposure, b.exposure, mix),
      glow: lerp(a.glow, b.glow, mix),
      height,
    };
  }

  return { update };
}
