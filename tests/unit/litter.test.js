import { describe, expect, it } from 'vitest';

import { LITTER, PLAYER, RIVAL, ZOOMIES } from '../../src/game/config.js';
import { createGame, summarize, updateGame } from '../../src/game/game-state.js';
import { buildColliders, foodSpots, giftSpots, knockSpots, litterSpots, napSpots, scratchSpots, zoneAt } from '../../src/game/layout/index.js';
import { interruptLitter, litterOption } from '../../src/game/litter.js';
import { startFight } from '../../src/game/rival.js';
import { DT } from '../helpers/bot.js';
import { IDLE, pressAction, wait } from '../helpers/game-bot.js';
import { litterLine } from '../../src/ui/feedback-litter.js';

const colliders = buildColliders();
const newGame = () => {
  const game = createGame({ seed: 3, rivalDelay: 9999 });
  // No mice underfoot: these tests are about the tray, not about prey.
  game.mice = [];
  return game;
};
const place = (game, x, y, z) => Object.assign(game.player, { x, y, z, vx: 0, vy: 0, vz: 0, dashX: 0, dashZ: 0, onGround: true, pounceCooldown: 0 });
const spotOf = (game, id) => game.litter.spots.find((spot) => spot.id === id);
const onSpot = (game, id) => {
  const spot = spotOf(game, id);
  place(game, spot.x, spot.y, spot.z);
  return spot;
};
const ofType = (events, type) => events.filter((event) => event.type === type);
const types = (events) => events.map((event) => event.type);

/** Eats `count` real snacks, the way a player does: stand at one and press the action button. */
function eat(game, count) {
  const events = [];
  for (let i = 0; i < count; i += 1) {
    const food = game.foods.find((candidate) => !candidate.eaten);
    place(game, food.x, food.y, food.z);
    events.push(...pressAction(game, game.player.yaw, PLAYER.eatDuration + 0.1));
    expect(food.eaten, `${food.id} was not eaten`).toBe(true);
  }
  return events;
}

/** Does the whole business at a spot and returns every event up to the end of the wait. */
function go(game, id) {
  onSpot(game, id);
  return [...pressAction(game), ...wait(game, LITTER.goTime + 0.1)];
}

const bury = (game) => {
  const events = [];
  for (let i = 0; i < LITTER.buryKicks; i += 1) events.push(...pressAction(game));
  return events;
};

describe('litter at the end of a round', () => {
  it('reports a completed trip still awaiting burial honestly', () => {
    const game = newGame();
    game.litter.tummy = LITTER.need;
    go(game, 'tray');
    expect(game.litter.phase).toBe('burying');
    game.remaining = 0.01;
    const summary = ofType(updateGame(game, IDLE, 0.02), 'gameOver')[0].summary;
    expect(summary).toMatchObject({ litterTrips: 1, litterBuried: 0, litterLeft: 0, litterPending: 1 });
    expect(litterLine(summary)).toContain('1 still awaiting burial');
    expect(litterLine(summary)).not.toContain('buried every last one');
    expect(summarize(game)).toEqual(summary);
  });

  it('preserves a completed burial and a normally left trip at game over', () => {
    const game = newGame();
    game.litter.tummy = LITTER.need;
    go(game, 'tray');
    bury(game);
    game.litter.tummy = LITTER.need;
    go(game, 'tray');
    wait(game, LITTER.buryWindow + 0.1);
    game.remaining = 0.01;
    const summary = ofType(updateGame(game, IDLE, 0.02), 'gameOver')[0].summary;
    expect(summary).toMatchObject({ litterTrips: 2, litterBuried: 1, litterLeft: 1, litterPending: 0 });
    expect(litterLine(summary)).toBe('You did your business 2 times: 1 neatly buried, 1 left for the humans to find.');
  });
});

describe('litter spots in the world', () => {
  it('puts a spot in the home flat, the yard and upstairs, each on something to stand on', () => {
    expect(new Set(litterSpots.map((spot) => spot.id)).size).toBe(litterSpots.length);
    expect(litterSpots.map((spot) => zoneAt(spot.x)).sort()).toEqual(['home', 'upper', 'yard']);
    for (const spot of litterSpots) {
      let support = 0;
      for (const c of colliders) if (spot.x > c.x0 && spot.x < c.x1 && spot.z > c.z0 && spot.z < c.z1 && c.y1 <= spot.y + 0.011) support = Math.max(support, c.y1);
      expect(support, `${spot.id} has nothing under it`).toBeCloseTo(spot.y, 2);
      const wedged = colliders.some((c) => spot.x > c.x0 && spot.x < c.x1 && spot.z > c.z0 && spot.z < c.z1 && c.y0 >= spot.y + 0.011 && c.y0 < spot.y + PLAYER.height);
      expect(wedged, `${spot.id} has no headroom`).toBe(false);
    }
  });

  it('keeps every spot clear of the other things the action button does', () => {
    // Standing anywhere in a spot, nothing else may claim the button: snacks, gifts, ledges and posts are all out of reach.
    const far = (spot, thing, reach) => Math.abs(thing.y - spot.y) > 0.5 || Math.hypot(thing.x - spot.x, thing.z - spot.z) > reach + LITTER.reach;
    for (const spot of litterSpots) {
      for (const food of foodSpots) expect(far(spot, food, PLAYER.eatReach), `${spot.id} / ${food.id}`).toBe(true);
      for (const gift of giftSpots) expect(far(spot, gift, 0.7), `${spot.id} / ${gift.id}`).toBe(true);
      for (const item of knockSpots) expect(far(spot, item, 0.7), `${spot.id} / ${item.id}`).toBe(true);
      for (const post of scratchSpots) expect(far(spot, post, 1), `${spot.id} / ${post.id}`).toBe(true);
    }
    // The planter is also a nap spot, on purpose; the trays are not.
    const napIds = litterSpots.filter((spot) => napSpots.some((nap) => Math.hypot(nap.x - spot.x, nap.z - spot.z) < 0.5 && Math.abs(nap.y - spot.y) < 0.2)).map((spot) => spot.id);
    expect(napIds).toEqual(['planter']);
  });

  it('does not block the way: a cat walks straight into the tray', () => {
    const game = newGame();
    const tray = spotOf(game, 'tray');
    place(game, tray.x + 1.2, 0, tray.z);
    for (let i = 0; i < 90; i += 1) updateGame(game, { ...IDLE, yaw: Math.PI / 2, moveZ: 1 }, DT);
    expect(game.player.x).toBeLessThan(tray.x + 0.2);
    expect(game.player.y).toBeCloseTo(0, 2);
  });
});

describe('the tummy', () => {
  it('fills with each snack eaten, and nature calls once when there is enough aboard', () => {
    const game = newGame();
    expect(game.litter.tummy).toBe(0);
    expect(ofType(eat(game, LITTER.need - 1), 'natureCalls')).toHaveLength(0);
    const called = ofType(eat(game, 1), 'natureCalls');
    expect(called).toHaveLength(1);
    expect(called[0].spot.id).toBe('tray');
    expect(game.litter.tummy).toBe(LITTER.need);
    // More snacks do not nag again.
    expect(ofType(eat(game, 2), 'natureCalls')).toHaveLength(0);
    expect(game.litter.tummy).toBe(LITTER.need + 2);
  });

  it('is not filled by a snack Biscuit steals', () => {
    const game = newGame();
    game.foods[0].eaten = true;
    game.foods[0].stolen = true;
    wait(game, 0.5);
    expect(game.litter.tummy).toBe(0);
  });
});

describe('doing the business', () => {
  it('offers nothing but a pointless dig on an empty stomach, and never pays for it', () => {
    const game = newGame();
    const tray = onSpot(game, 'tray');
    expect(litterOption(game)).toEqual({ kind: 'dig', spot: tray });
    const first = pressAction(game);
    expect(ofType(first, 'litterDig')).toMatchObject([{ hint: true, need: LITTER.need }]);
    expect(ofType(first, 'pounce')).toHaveLength(0);
    expect(game.score.total).toBe(0);
    expect(game.litter.phase).toBe('idle');

    // Hammering the button digs at a steady pace, and only explains itself now and then.
    const events = [];
    for (let i = 0; i < 120; i += 1) events.push(...updateGame(game, { ...IDLE, action: true }, DT));
    const digs = ofType(events, 'litterDig');
    expect(digs.length).toBeLessThanOrEqual(Math.ceil(2 / LITTER.digCooldown));
    expect(digs.length).toBeGreaterThan(1);
    expect(digs.filter((dig) => dig.hint)).toHaveLength(0);
    expect(game.score.total).toBe(0);
    expect(summarize(game)).toMatchObject({ litterTrips: 0, litterBuried: 0, litterLeft: 0 });
  });

  it('leaves the flower planter alone until there is a reason to be in it', () => {
    const game = newGame();
    onSpot(game, 'planter');
    expect(litterOption(game)).toBeNull();
    expect(ofType(pressAction(game), 'pounce')).toHaveLength(1);
  });

  it('holds the cat still for a moment, then pays for every snack plus a first-use bonus', () => {
    const game = newGame();
    eat(game, 3);
    const before = game.score.total;
    const tray = onSpot(game, 'tray');
    expect(litterOption(game)).toEqual({ kind: 'go', spot: tray });

    const started = pressAction(game, game.player.yaw, 0);
    expect(types(started)).toContain('litterStart');
    expect(litterOption(game)).toMatchObject({ kind: 'going', spot: tray });
    // Nothing is paid until it is done, and pressing again does not hurry it.
    const waiting = [...wait(game, LITTER.goTime / 2), ...pressAction(game, game.player.yaw, 0)];
    expect(types(waiting)).not.toContain('litterDone');
    expect(ofType(waiting, 'pounce')).toHaveLength(0);
    expect(game.score.total).toBe(before);
    expect(Math.hypot(game.player.x - tray.x, game.player.z - tray.z)).toBeLessThan(0.01);

    const [done] = ofType(wait(game, LITTER.goTime / 2 + 0.1), 'litterDone');
    expect(done).toMatchObject({ spot: tray, snacks: 3, first: true });
    expect(done.award.points).toBe(3 * LITTER.pointsPerSnack + LITTER.firstUsePoints);
    expect(game.score.total).toBe(before + done.award.points);
    expect(game.litter.tummy).toBe(0);
    expect(litterOption(game)).toMatchObject({ kind: 'bury', kicks: 0 });
    expect(summarize(game).litterTrips).toBe(1);
  });

  it('ignores movement while the cat settles, then treats it as stage fright: no points, nothing lost', () => {
    const game = newGame();
    eat(game, 2);
    const before = game.score.total;
    const tray = onSpot(game, 'tray');
    // The stick is still pushed over as the button goes down.
    const start = updateGame(game, { ...IDLE, action: true, moveZ: 1 }, DT);
    expect(types(start)).toContain('litterStart');
    const settling = wait(game, LITTER.settleTime - 0.1, { moveZ: 1 });
    expect(types(settling)).not.toContain('litterInterrupted');
    expect(Math.hypot(game.player.x - tray.x, game.player.z - tray.z)).toBeLessThan(0.02);

    wait(game, 0.3);
    const fled = wait(game, 0.1, { moveZ: 1 });
    expect(ofType(fled, 'litterInterrupted')).toHaveLength(1);
    expect(game.litter.phase).toBe('idle');
    expect(game.litter.tummy).toBe(2);
    expect(game.score.total).toBe(before);
    expect(game.zoomies).toBe(0);
    expect(summarize(game).litterTrips).toBe(0);

    // And it can simply try again.
    expect(types(go(game, 'tray'))).toContain('litterDone');
  });

  it('is put off by a jump, a swipe from Biscuit, and cannot start mid-air, asleep or in a fight', () => {
    const game = newGame();
    eat(game, 2);
    onSpot(game, 'tray');
    pressAction(game, game.player.yaw, LITTER.settleTime + 0.1);
    expect(ofType(wait(game, 0.05, { jump: true }), 'litterInterrupted')).toHaveLength(1);

    wait(game, 1);
    onSpot(game, 'tray');
    pressAction(game, game.player.yaw, 0.5);
    const events = [];
    interruptLitter(game, events);
    interruptLitter(game, events);
    expect(types(events)).toEqual(['litterInterrupted']);

    onSpot(game, 'tray');
    game.player.onGround = false;
    expect(litterOption(game)).toBeNull();
    game.player.onGround = true;
    game.rival.state = 'fight';
    expect(litterOption(game)).toBeNull();
    game.rival.state = 'outside';
    game.naps.active = { spot: null, timer: 1 };
    expect(litterOption(game)).toBeNull();
  });

  it('gives the button back to the fight the moment one starts, mid-business or mid-burial', () => {
    const game = newGame();
    eat(game, 2);
    onSpot(game, 'tray');
    pressAction(game, game.player.yaw, 0.5);
    startFight(game.rival);
    expect(ofType(wait(game, 0.05), 'litterInterrupted')).toHaveLength(1);
    expect(game.litter.tummy).toBe(2);

    game.rival.state = 'outside';
    go(game, 'tray');
    pressAction(game);
    startFight(game.rival);
    const events = wait(game, 0.05);
    expect(ofType(events, 'litterLeft')).toHaveLength(1);
    expect(litterOption(game)).toBeNull();
    game.player.pounceCooldown = 0;
    expect(ofType(pressAction(game), 'pounce')).toHaveLength(1);
  });

  it('cannot be napped through: the nap button does nothing mid-business', () => {
    const game = newGame();
    eat(game, 2);
    onSpot(game, 'tray');
    pressAction(game, game.player.yaw, 0);
    const events = wait(game, 0.5, { nap: true });
    expect(types(events)).not.toContain('napStart');
    expect(game.naps.active).toBeNull();
    expect(game.litter.phase).toBe('going');
  });
});

describe('burying, or not', () => {
  it('takes three kicks for a bonus, leaves a mound, and sets off the zoomies', () => {
    const game = newGame();
    eat(game, 2);
    const tray = spotOf(game, 'tray');
    go(game, 'tray');
    const before = game.score.total;
    const kicks = bury(game);
    expect(ofType(kicks, 'litterKick').map((event) => event.kicks)).toEqual([1, 2, 3]);
    expect(ofType(kicks, 'pounce')).toHaveLength(0);
    const [buried] = ofType(kicks, 'litterBuried');
    expect(buried.award.points).toBe(LITTER.buryPoints);
    expect(game.score.total).toBe(before + LITTER.buryPoints);
    expect(ofType(kicks, 'litterZoomies')).toMatchObject([{ seconds: LITTER.zoomTime }]);
    expect(game.zoomies).toBeGreaterThan(LITTER.zoomTime - 0.5);
    expect(tray.mounds).toBe(1);
    expect(tray.whiff).toBe(0);
    expect(game.litter.phase).toBe('idle');
    expect(summarize(game)).toMatchObject({ litterTrips: 1, litterBuried: 1, litterLeft: 0 });
  });

  it('counts walking off as leaving it: no bonus, zoomies all the same, and the spot needs airing', () => {
    const game = newGame();
    eat(game, 4);
    const tray = spotOf(game, 'tray');
    go(game, 'tray');
    pressAction(game);
    const before = game.score.total;
    place(game, tray.x + 1.5, 0, tray.z);
    const events = wait(game, 0.1);
    expect(ofType(events, 'litterLeft')).toMatchObject([{ spot: tray, count: 1 }]);
    expect(types(events)).toContain('litterZoomies');
    expect(types(events)).not.toContain('litterBuried');
    expect(game.score.total).toBe(before);
    expect(summarize(game)).toMatchObject({ litterTrips: 1, litterBuried: 0, litterLeft: 1 });

    // Out of use while it airs, even with a full tummy; fine again afterwards.
    eat(game, 2);
    onSpot(game, 'tray');
    expect(litterOption(game)).toEqual({ kind: 'whiffy', spot: tray, elsewhere: spotOf(game, 'planter') });
    expect(ofType(pressAction(game), 'pounce')).toHaveLength(1);
    wait(game, LITTER.whiffTime);
    onSpot(game, 'tray');
    expect(litterOption(game)).toEqual({ kind: 'go', spot: tray });
  });

  it('counts dithering past the window as leaving it too', () => {
    const game = newGame();
    eat(game, 2);
    go(game, 'tray');
    pressAction(game);
    const events = wait(game, LITTER.buryWindow);
    expect(ofType(events, 'litterLeft')).toHaveLength(1);
    expect(ofType(events, 'litterZoomies')).toHaveLength(1);
    expect(game.litter.phase).toBe('idle');
  });

  it('never stacks zoomies: a longer burst already running is kept', () => {
    const game = newGame();
    eat(game, 2);
    go(game, 'tray');
    game.zoomies = ZOOMIES.duration + 5;
    bury(game);
    expect(game.zoomies).toBeGreaterThan(ZOOMIES.duration);
    expect(game.zoomies).toBeLessThanOrEqual(ZOOMIES.duration + 5);
  });
});

describe('safeguards against farming', () => {
  it('has nothing to offer straight after a visit: the tummy is empty until more snacks are eaten', () => {
    const game = newGame();
    eat(game, 2);
    go(game, 'tray');
    bury(game);
    const total = game.score.total;
    onSpot(game, 'tray');
    expect(litterOption(game)?.kind).toBe('dig');
    for (let i = 0; i < 600; i += 1) updateGame(game, { ...IDLE, action: true }, DT);
    expect(game.score.total).toBe(total);
    expect(summarize(game).litterTrips).toBe(1);
  });

  it('pays the first-use bonus once per spot, and the all-spots bonus once in a round', () => {
    const game = newGame();
    const paid = [];
    for (const id of ['tray', 'planter', 'gary', 'tray', 'gary']) {
      eat(game, 2);
      const events = go(game, id);
      const [done] = ofType(events, 'litterDone');
      paid.push({ id, first: done.first, points: done.award.points, all: ofType(events, 'allLittered').length });
      bury(game);
      game.zoomies = 0;
    }
    const base = 2 * LITTER.pointsPerSnack;
    expect(paid).toEqual([
      { id: 'tray', first: true, points: base + LITTER.firstUsePoints, all: 0 },
      { id: 'planter', first: true, points: base + LITTER.firstUsePoints, all: 0 },
      { id: 'gary', first: true, points: base + LITTER.firstUsePoints, all: 1 },
      { id: 'tray', first: false, points: base, all: 0 },
      { id: 'gary', first: false, points: base, all: 0 },
    ]);
  });

  it('can never pay more than the snacks in the world allow, however it is played', () => {
    const game = newGame();
    let earned = 0;
    let trips = 0;
    const ids = ['tray', 'planter', 'gary'];
    while (game.foods.some((food) => !food.eaten)) {
      eat(game, Math.min(LITTER.need, game.foods.filter((food) => !food.eaten).length));
      if (game.litter.tummy < LITTER.need) break;
      // Only what the litter itself pays: arriving somewhere new has its own, separate rewards.
      const events = [...go(game, ids[trips % ids.length]), ...bury(game)];
      for (const type of ['litterDone', 'litterBuried', 'allLittered']) earned += ofType(events, type).reduce((sum, event) => sum + event.award.points, 0);
      trips += 1;
    }
    const ceiling =
      foodSpots.length * LITTER.pointsPerSnack +
      Math.floor(foodSpots.length / LITTER.need) * LITTER.buryPoints +
      litterSpots.length * LITTER.firstUsePoints +
      LITTER.allSpotsBonus;
    expect(trips).toBe(Math.floor(foodSpots.length / LITTER.need));
    expect(earned).toBe(ceiling);
    // A whole round of diligent tray use is worth less than winning the fight with Biscuit and a few mice.
    expect(ceiling).toBeLessThan(RIVAL.winPoints + RIVAL.fightHp * RIVAL.hitPoints + 25);

    // With every snack gone there is nothing left to earn here at all.
    const total = game.score.total;
    for (const id of ids) {
      onSpot(game, id);
      for (let i = 0; i < 200; i += 1) updateGame(game, { ...IDLE, action: true }, DT);
    }
    expect(game.score.total).toBe(total);
  });
});

describe('being sent somewhere usable', () => {
  it('points nature’s call at a spot that is not airing', () => {
    const game = newGame();
    spotOf(game, 'tray').whiff = LITTER.whiffTime;
    const [called] = ofType(eat(game, LITTER.need), 'natureCalls');
    expect(called.spot.whiff).toBe(0);
    expect(called.spot.id).not.toBe('tray');
  });

  it('still names the first spot when every one of them is airing', () => {
    const game = newGame();
    for (const spot of game.litter.spots) spot.whiff = LITTER.whiffTime;
    const [called] = ofType(eat(game, LITTER.need), 'natureCalls');
    expect(called.spot.id).toBe(game.litter.spots[0].id);
  });

  it('offers a full cat at an airing spot somewhere else to go, and an empty cat nothing', () => {
    const game = newGame();
    const tray = onSpot(game, 'tray');
    tray.whiff = 10;
    expect(litterOption(game).elsewhere).toBeUndefined();
    game.litter.tummy = LITTER.need;
    const { elsewhere } = litterOption(game);
    expect(elsewhere).not.toBe(tray);
    expect(elsewhere.whiff).toBe(0);
    for (const spot of game.litter.spots) spot.whiff = 10;
    expect(litterOption(game).elsewhere).toBeUndefined();
  });
});
