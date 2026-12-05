import { GARY } from '../game/config.js';
import { UPPER_ROOMS, giftSpots } from '../game/layout/index.js';
import { GARY_CENTRE, GARY_LEG_OUT, GARY_LEG_TUCKED, createGaryModel, createGiftModel } from './gary-model.js';

const LABEL_PLAIN = '#b3500f';
const LABEL_FOND = '#d6457a';
const HEAD_TURN_LIMIT = 0.8;
// He does turn to look at the cat. Eventually.
const HEAD_TURN_RATE = 1.4;
const ROLL_SLIDE = 0.12;
// Gary can only be seen from his own storey, and from no further east than his bedroom's east
// wall: every sightline from beyond it is blocked. He is not drawn from anywhere else, which
// keeps his model's cost (and its first-draw shader compile) out of rooms he cannot be seen from.
const SIGHT_EAST_LIMIT = UPPER_ROOMS.bedroom2.x1;
const SIGHT_HEIGHT = 2;
// The name tag is drawn over everything, so it is only shown from nearby;
// otherwise it would hang in the air on the far side of walls.
const LABEL_RANGE = 6;
const GIFT_SCALE = 1.25;
// Small in the mouth, so it does not hide where the cat is going.
const CARRIED_SCALE = 0.7;

const smooth = (t) => t * t * (3 - 2 * t);
const wrap = (angle) => Math.atan2(Math.sin(angle), Math.cos(angle));

/** Draws Gary and his presents from game state: loafing, rolling over, paddling, recovering. */
export function createGaryActor(scene) {
  const cat = createGaryModel();
  const gifts = giftSpots.map((gift) => createGiftModel(gift));
  let labelText = '';
  scene.add(cat.group, ...gifts.map((gift) => gift.group));

  function poseGary(gary, player, time, dt) {
    cat.group.visible = player.x < SIGHT_EAST_LIMIT && Math.abs(player.y - gary.y) < SIGHT_HEIGHT;
    if (!cat.group.visible) return;
    const turned = smooth(gary.roll);
    const onBack = gary.state === 'belly' ? 1 : 0;
    cat.group.position.set(gary.x, gary.y, gary.z);
    cat.group.rotation.y = gary.heading;
    cat.roller.rotation.z = turned * Math.PI + Math.sin(time * 5) * 0.07 * onBack;
    // A round cat does not roll on the spot: he trundles sideways and rides up over his own middle.
    cat.roller.position.set(turned * ROLL_SLIDE, GARY_CENTRE + Math.sin(turned * Math.PI) * 0.03, 0);
    cat.roller.scale.setScalar(1 + Math.sin(time * 1.3) * 0.02);

    cat.legs.forEach((leg, i) => {
      leg.position.y = GARY_LEG_TUCKED + (GARY_LEG_OUT - GARY_LEG_TUCKED) * turned;
      leg.rotation.x = Math.sin(time * 7 + i * 1.7) * 0.5 * turned;
    });
    const startled = gary.roll > 0.12;
    for (const eye of cat.open) eye.visible = startled;
    for (const lid of cat.closed) lid.visible = !startled;
    cat.tail.rotation.y = Math.sin(time * (0.8 + 4 * turned)) * (0.18 + 0.3 * turned);
    cat.ears[0].rotation.z = Math.sin(time * 0.9) > 0.96 ? Math.sin(time * 40) * 0.3 : 0;

    const bearing = wrap(Math.atan2(player.x - gary.x, player.z - gary.z) - gary.heading);
    const distance = Math.hypot(player.x - gary.x, player.z - gary.z);
    const near = distance < GARY.meetRadius * 1.5;
    cat.label.visible = distance < LABEL_RANGE;
    const wanted = near && gary.state === 'loaf' ? Math.max(-HEAD_TURN_LIMIT, Math.min(HEAD_TURN_LIMIT, bearing)) : 0;
    cat.head.rotation.y += (wanted - cat.head.rotation.y) * Math.min(1, HEAD_TURN_RATE * dt);

    const text = `${GARY.name}${gary.given ? ` ${'♥'.repeat(gary.given)}` : ''}`;
    if (text !== labelText) {
      labelText = text;
      cat.setLabel(text, gary.given ? LABEL_FOND : LABEL_PLAIN);
    }
  }

  function poseGifts(gary, player, time) {
    gary.gifts.forEach((gift, i) => {
      const model = gifts[i];
      const waiting = gift.state === 'waiting';
      model.group.position.set(gift.x, gift.y, gift.z);
      model.ring.visible = waiting;
      model.heart.visible = waiting;
      model.item.scale.setScalar(gift.state === 'carried' ? CARRIED_SCALE : GIFT_SCALE);
      if (waiting) {
        const phase = time * 2 + i;
        model.item.rotation.y = time * 0.7 + i;
        model.item.position.y = 0.02 + Math.sin(phase) * 0.012;
        model.ring.scale.setScalar(1 + Math.sin(phase * 1.5) * 0.12);
        model.heart.position.y = 0.3 + Math.sin(phase) * 0.03;
      } else {
        // In the mouth it points the way the cat is going; given, it lies where Gary put it.
        model.item.rotation.y = gift.state === 'carried' ? player.yaw + Math.PI : gary.heading + i * 1.3;
        model.item.position.y = gift.state === 'carried' ? Math.sin(time * 9) * 0.004 : 0;
      }
    });
  }

  return {
    reset() {
      labelText = '';
      cat.head.rotation.y = 0;
    },
    sync(game, time, dt) {
      poseGary(game.gary, game.player, time, dt);
      poseGifts(game.gary, game.player, time);
    },
    /** How far over he is actually drawn, in radians: 0 upright, π on his back. */
    roll: () => cat.roller.rotation.z,
  };
}
