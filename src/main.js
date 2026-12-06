import { createSfx } from './audio/sfx.js';
import { chooseRival, createGame, updateGame } from './game/game-state.js';
import { createControls } from './input/controls.js';
import { createView } from './render/view.js';
import { createCoach } from './ui/coach.js';
import { describeEvent } from './ui/feedback.js';
import { createHud } from './ui/hud.js';
import { createScreens } from './ui/screens.js';
import { createSettingsPanel } from './ui/settings-panel.js';
import { createStorage } from './ui/storage.js';

// Slow devices get up to two simulation steps per frame so game time keeps pace with the clock.
const MAX_STEP = 0.05;
const MAX_FRAME_TIME = MAX_STEP * 2;
const byId = (id) => document.getElementById(id);

/** Optional tuning via the URL, e.g. ?time=60&rival=5&seed=1&quality=low — handy for testing and slow machines. */
function readOptions() {
  const params = new URLSearchParams(window.location.search);
  const number = (name) => {
    const value = Number.parseFloat(params.get(name));
    return Number.isFinite(value) && value >= 0 ? value : undefined;
  };
  return {
    seed: number('seed'),
    duration: number('time'),
    rivalDelay: number('rival'),
    lowestQuality: params.get('quality') === 'low',
  };
}

function boot() {
  const canvas = byId('game-canvas');
  const options = readOptions();
  const storage = createStorage();
  const coarsePointer = window.matchMedia('(pointer: coarse)').matches;
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const lowQuality = coarsePointer || (navigator.hardwareConcurrency ?? 8) <= 4;

  const view = createView(canvas, { lowQuality, startAtLowest: options.lowestQuality, reducedMotion });
  const sfx = createSfx({ muted: storage.get('muted', false) });
  const hud = createHud();
  let game = createGame(options);
  let coach = createCoach({ enabled: false });
  let appState = 'menu';
  let touchMode = false;
  let lastFrame = performance.now();

  const controls = createControls(
    {
      canvas,
      zone: byId('joystick-zone'),
      base: byId('joystick-base'),
      knob: byId('joystick-knob'),
      jumpButton: byId('btn-jump'),
      actionButton: byId('btn-action'),
      napButton: byId('btn-nap'),
    },
    { onLockLost: () => pause(), onTouchUsed: () => setTouchMode(true) },
  );
  const screens = createScreens({
    onPlay: () => startGame(),
    onResume: () => resume(),
    onRestart: () => startGame(),
    onChoice: (choice) => resolveChoice(choice),
  });

  const settings = createSettingsPanel(storage, (comfort) => {
    controls.setComfort(comfort);
    document.body.classList.toggle('is-left-handed', comfort.leftHanded);
    // Ticking the tips box again starts the lessons over; unticking it silences them at once.
    if (comfort.tips === coach.finished) coach = createCoach({ enabled: comfort.tips });
    hud.coach(appState === 'menu' ? '' : coach.tip(touchMode));
    hud.layout();
  });

  /** Shows the current coaching tip. Once every lesson is learnt the tips setting switches itself off. */
  function coachPlayer(events, dt) {
    if (coach.finished) return;
    coach.observe(game.player, events, dt);
    hud.coach(coach.tip(touchMode));
    if (coach.finished) settings.set({ tips: false });
  }

  function setTouchMode(enabled) {
    touchMode = enabled;
    hud.setTouchMode(enabled);
    screens.setTouchMode(enabled);
    byId('touch-controls').hidden = !enabled || appState !== 'playing';
    hud.layout();
  }

  function setState(next) {
    appState = next;
    controls.setActive(next === 'playing');
    screens.show(next);
    byId('hud').hidden = next === 'menu';
    byId('touch-controls').hidden = !touchMode || next !== 'playing';
    hud.layout();
    if (next === 'playing') {
      canvas.focus({ preventScroll: true });
      if (!touchMode) controls.requestLock();
    } else {
      controls.exitLock();
    }
  }

  function startGame() {
    sfx.unlock();
    game = createGame(options);
    coach = createCoach({ enabled: settings.get().tips });
    view.reset(game);
    hud.reset();
    hud.coach(coach.tip(touchMode));
    controls.setView(game.player.yaw, game.player.pitch);
    setState('playing');
    sfx.play('meow');
  }

  function pause() {
    if (appState !== 'playing') return;
    screens.showProgress(game);
    setState('paused');
  }

  function resume() {
    if (appState === 'paused') setState('playing');
  }

  function resolveChoice(choice) {
    if (appState !== 'choice') return;
    const events = chooseRival(game, choice);
    setState('playing');
    react(events);
  }

  function finish(summary) {
    const previousBest = storage.get('best', 0);
    const best = Math.max(previousBest, summary.score);
    storage.set('best', best);
    screens.showSummary(summary, best, summary.score > previousBest);
    screens.setBest(best);
    setState('over');
    sfx.play(summary.goalReached ? 'fanfare' : 'lose');
  }

  /** Turns game events into sound, haptics, HUD messages and screen changes. */
  function react(events) {
    view.handleEvents(events, game);
    for (const event of events) {
      const feedback = describeEvent(event);
      if (feedback.popup) hud.popup(feedback.popup, feedback.tone);
      if (feedback.toast) hud.toast(feedback.toast, feedback.urgent);
      if (feedback.sound) sfx.play(feedback.sound);
      if (feedback.flash) hud.flash();
      if (feedback.paws) hud.paws(feedback.paws);
      if (feedback.vibrate && touchMode && !reducedMotion) navigator.vibrate?.(feedback.vibrate);
      if (event.type === 'rivalChoice') setState('choice');
      if (event.type === 'gameOver') finish(event.summary);
    }
  }

  function frame(now) {
    const dt = Math.min(MAX_FRAME_TIME, (now - lastFrame) / 1000);
    lastFrame = now;
    if (appState === 'menu') {
      view.renderMenu(game, dt);
    } else if (appState === 'playing') {
      const input = controls.read(dt);
      const firstStep = Math.min(dt, MAX_STEP);
      const events = updateGame(game, input, firstStep);
      react(events);
      coachPlayer(events, firstStep);
      // One-shot buttons were consumed by the first step; state may also have changed (pause, choice).
      if (dt > MAX_STEP && appState === 'playing') {
        react(updateGame(game, { ...input, jump: false, action: false, nap: false }, dt - MAX_STEP));
      }
      view.render(game, dt);
      hud.update(game, dt);
    } else {
      view.render(game, dt, false);
    }
    window.requestAnimationFrame(frame);
  }

  function toggleMute() {
    const muted = !sfx.muted;
    sfx.setMuted(muted);
    storage.set('muted', muted);
    const button = byId('btn-mute');
    button.textContent = muted ? '🔇' : '🔊';
    button.setAttribute('aria-pressed', String(muted));
    button.setAttribute('aria-label', muted ? 'Unmute sound' : 'Mute sound');
    // Hand focus back to the game, or the next Space (jump) would press this button again.
    if (appState === 'playing') canvas.focus({ preventScroll: true });
  }

  byId('btn-pause').addEventListener('click', pause);
  byId('btn-mute').addEventListener('click', toggleMute);
  if (sfx.muted) {
    sfx.setMuted(false);
    toggleMute();
  }
  window.addEventListener('resize', view.resize);
  window.addEventListener('orientationchange', view.resize);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) pause();
  });
  window.addEventListener('keydown', (event) => {
    if (event.repeat) return;
    // Pause keys live here, in one place, so a single press can never pause and resume at once.
    // With the mouse captured the on-screen buttons cannot be clicked, so mute needs a key.
    if (event.code === 'KeyM') toggleMute();
    else if (event.code === 'Escape') pause();
    else if (event.code === 'KeyP' && appState === 'playing') pause();
    else if (event.code === 'KeyP' && appState === 'paused') resume();
    else if (appState === 'choice' && event.code === 'KeyB') screens.choose('befriend');
    else if (appState === 'choice' && event.code === 'KeyF') screens.choose('fight');
  });

  setTouchMode(coarsePointer);
  screens.setBest(storage.get('best', 0));
  view.reset(game);
  setState('menu');

  // Expose test controls only in explicitly instrumented browser-test builds.
  if (import.meta.env.VITE_TEST_HOOK === '1') window.__catSim = {
    get game() {
      return game;
    },
    get state() {
      return appState;
    },
    get flapAngle() {
      return view.flapAngle();
    },
    get qualityStep() {
      return view.qualityStep();
    },
    /** How far over Gary is drawn, in radians: 0 loafing, π on his back. */
    get garyRoll() {
      return view.garyRoll();
    },
    /** A small copy of a freshly drawn frame and where the given world points fall in it. */
    inspect: (points = [], width, height) => view.inspect(game, points, width, height),
    /** Angle of a cat flap's swinging panel: 'home' or 'upper'. */
    flapAngleOf: (id) => view.flapAngle(id),
    /** Draws a frame and counts its distinct colours in the same task, so the read cannot race the compositor. */
    sampleColours: () => view.sampleColours(game),
    /** Advance the real simulation in bounded steps, stopping if an event changes app state. */
    advance(seconds) {
      const { yaw, pitch } = game.player;
      const input = { moveX: 0, moveZ: 0, yaw, pitch, jump: false, action: false, nap: false, sprint: false };
      while (seconds > 0 && appState === 'playing') {
        const step = Math.min(seconds, MAX_STEP);
        react(updateGame(game, input, step));
        seconds -= step;
      }
    },
    teleport(x, y, z, yaw = game.player.yaw, pitch = 0) {
      Object.assign(game.player, { x, y, z, vx: 0, vy: 0, vz: 0, dashX: 0, dashZ: 0 });
      controls.setView(yaw, pitch);
    },
  };

  window.requestAnimationFrame(frame);
}

try {
  boot();
} catch (error) {
  // Most likely WebGL is unavailable; tell the player instead of showing a blank page.
  document.getElementById('screen-start').hidden = true;
  document.getElementById('fatal-text').textContent =
    `This game needs WebGL, which did not start in this browser. (${error.message})`;
  document.getElementById('fatal').hidden = false;
  throw error;
}
