import { FLAP, RIVAL } from '../game/config.js';
import { flaps } from '../game/layout/index.js';
import { createGaryActor } from './gary-actor.js';
import { createCatModel, createFlapModel, createFoodModel, createMouseModel } from './models.js';

const FLAP_OPEN_ANGLE = 1.15;
const FLAP_STIFFNESS = 70;
const FLAP_DAMPING = 4.5;
const FLAP_REACH = 0.55;
const LABEL_COLORS = { neutral: '#2b2d42', friend: '#d6457a', fight: '#c0392b' };

function turnTowards(object, heading, dt, rate = 12) {
  const delta = Math.atan2(Math.sin(heading - object.rotation.y), Math.cos(heading - object.rotation.y));
  object.rotation.y += delta * Math.min(1, rate * dt);
}

/** Frees per-instance geometry; materials are shared and stay cached. */
function discard(scene, group) {
  scene.remove(group);
  group.traverse((node) => node.geometry?.dispose());
}

function rivalLabel(rival) {
  if (rival.state === 'friend') return { text: `${RIVAL.name} ♥`, color: LABEL_COLORS.friend };
  if (rival.state === 'fight') {
    const hearts = '♥'.repeat(Math.max(0, rival.hp)) + '♡'.repeat(RIVAL.fightHp - Math.max(0, rival.hp));
    return { text: hearts, color: LABEL_COLORS.fight };
  }
  return { text: RIVAL.name, color: LABEL_COLORS.neutral };
}

/** Keeps the moving things in the scene (food, mice, rival cat, cat flap) in step with game state. */
export function createActors(scene) {
  const foods = new Map();
  const mice = new Map();
  const cat = createCatModel();
  // One swinging panel per cat flap; index 0 is the home flap Biscuit uses.
  const flapDoors = flaps.map((flap) => ({ flap, model: createFlapModel(flap), angle: 0, velocity: 0 }));
  const gary = createGaryActor(scene);
  let labelText = '';
  let sit = 0;
  let stride = 0;
  cat.group.visible = false;
  scene.add(cat.group, ...flapDoors.map((door) => door.model));

  function reset(game) {
    for (const { group } of foods.values()) discard(scene, group);
    for (const { group } of mice.values()) discard(scene, group);
    foods.clear();
    mice.clear();
    for (const food of game.foods) {
      const model = createFoodModel(food);
      foods.set(food.id, model);
      scene.add(model.group);
    }
    cat.group.visible = false;
    labelText = '';
    gary.reset();
    for (const door of flapDoors) Object.assign(door, { angle: 0, velocity: 0 });
  }

  function syncFoods(game, time) {
    for (const food of game.foods) {
      const model = foods.get(food.id);
      model.group.visible = !food.eaten;
      if (food.eaten) continue;
      const phase = time * 2 + food.x;
      model.item.rotation.y = time * 0.6 + food.z;
      model.item.position.y = 0.012 + Math.sin(phase) * 0.008;
      model.ring.scale.setScalar(1 + Math.sin(phase * 1.5) * 0.12);
      model.sparkle.position.y = 0.27 + Math.sin(phase) * 0.03;
      model.sparkle.material.rotation = time;
    }
  }

  function syncMice(game, time, dt) {
    const alive = new Set();
    for (const mouse of game.mice) {
      alive.add(mouse.id);
      let model = mice.get(mouse.id);
      if (!model) {
        model = createMouseModel();
        model.group.rotation.y = mouse.heading;
        mice.set(mouse.id, model);
        scene.add(model.group);
      }
      model.group.position.set(mouse.x, mouse.y, mouse.z);
      turnTowards(model.group, mouse.heading, dt, 16);
      const pace = mouse.moving ? (mouse.state === 'flee' ? 34 : 16) : 3;
      model.body.position.y = 0.045 + Math.abs(Math.sin(time * pace + mouse.id)) * (mouse.moving ? 0.008 : 0.002);
      model.tail.rotation.y = Math.sin(time * pace * 0.5 + mouse.id) * 0.5;
    }
    for (const [id, model] of mice) {
      if (alive.has(id)) continue;
      discard(scene, model.group);
      mice.delete(id);
    }
  }

  function poseRival(rival, time, dt) {
    const resting = !rival.moving && ['waiting', 'choice', 'friend'].includes(rival.state);
    sit += ((resting ? 1 : 0) - sit) * Math.min(1, 6 * dt);
    stride += dt * (rival.moving ? 14 : 0);
    const crouch = rival.phase === 'windup' ? 1 : 0;
    const wobble = crouch ? Math.sin(time * 40) * 0.012 : 0;
    cat.torso.rotation.x = -0.42 * sit + 0.12 * crouch;
    cat.torso.position.set(wobble, 0.015 * sit - 0.05 * crouch, -0.02 * sit);
    cat.torso.scale.setScalar(rival.phase === 'stagger' ? 1 + Math.sin(time * 30) * 0.06 : 1);
    cat.legs.forEach((leg, i) => {
      const swing = rival.moving ? Math.sin(stride + (i % 3 === 0 ? 0 : Math.PI)) * 0.7 : 0;
      const tucked = i >= 2 ? -1.1 * sit : 0;
      leg.rotation.x = swing + tucked;
      leg.position.y = 0.14 - (i >= 2 ? 0.045 * sit : 0) - 0.04 * crouch;
    });
    cat.tail.rotation.z = Math.sin(time * (rival.state === 'fight' ? 9 : 2.2)) * 0.45;
    cat.tail.rotation.x = -0.5 + (rival.state === 'friend' ? 0.35 : 0);
    cat.head.rotation.z = rival.state === 'choice' ? Math.sin(time * 1.6) * 0.18 : 0;
  }

  function syncRival(game, time, dt) {
    const { rival } = game;
    const visible = rival.state !== 'outside' && rival.state !== 'gone';
    if (visible && !cat.group.visible) cat.group.rotation.y = rival.heading;
    cat.group.visible = visible;
    if (!visible) return;
    cat.group.position.set(rival.x, rival.y, rival.z);
    turnTowards(cat.group, rival.heading, dt);
    poseRival(rival, time, dt);
    const label = rivalLabel(rival);
    if (label.text !== labelText) {
      labelText = label.text;
      cat.setLabel(label.text, label.color);
    }
  }

  /** How far something at `x` pushes a flap open: +1 from the west, -1 from the east, 0 when clear. */
  function pushOn(door, x, y, z) {
    const { flap } = door;
    if (Math.abs(z - flap.z) > flap.width / 2 + 0.12 || y < flap.y0 - 0.2 || y > flap.y1) return 0;
    const offset = x - flap.x;
    return Math.abs(offset) < FLAP_REACH ? -Math.sign(offset || 1) : 0;
  }

  function syncFlaps(game, dt) {
    const { rival, player } = game;
    const rivalPassing = (rival.state === 'entering' || rival.state === 'exiting') && Math.abs(rival.x - FLAP.x) < FLAP_REACH;
    const step = Math.min(dt, 1 / 30);
    flapDoors.forEach((door, i) => {
      let push = pushOn(door, player.x, player.y, player.z);
      if (i === 0 && rivalPassing) push = rival.state === 'entering' ? 1 : -1;
      const target = push * FLAP_OPEN_ANGLE;
      door.velocity += (FLAP_STIFFNESS * (target - door.angle) - FLAP_DAMPING * door.velocity) * step;
      door.angle += door.velocity * step;
      door.model.rotation.z = door.angle;
    });
  }

  /** Gives a flap a visible rattle, e.g. when the visitor announces itself. */
  function rattleFlap(strength = 6, id = 'home') {
    const door = flapDoors.find((candidate) => candidate.flap.id === id);
    if (door) door.velocity += strength;
  }

  function sync(game, time, dt) {
    syncFoods(game, time);
    syncMice(game, time, dt);
    syncRival(game, time, dt);
    gary.sync(game, time, dt);
    syncFlaps(game, dt);
  }

  return { reset, sync, rattleFlap, garyRoll: gary.roll, flapAngle: (id = 'home') => flapDoors.find((door) => door.flap.id === id).angle };
}
