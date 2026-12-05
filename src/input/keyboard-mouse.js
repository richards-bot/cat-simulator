const MOUSE_SENSITIVITY = 0.0023;
const KEY_TURN_RATE = 2.4;
const KEY_PITCH_RATE = 1.4;
const MAX_MOUSE_DELTA = 120;
const LOCK_SETTLE_MS = 120;

const MOVE_KEYS = {
  KeyW: [0, 1],
  KeyS: [0, -1],
  KeyA: [-1, 0],
  KeyD: [1, 0],
  ArrowUp: [0, 1],
  ArrowDown: [0, -1],
};
const GAME_KEYS = new Set([...Object.keys(MOVE_KEYS), 'ArrowLeft', 'ArrowRight', 'Space', 'PageUp', 'PageDown']);

/**
 * Desktop input: WASD/arrows to move, mouse (pointer lock or drag) to look,
 * Space to jump, E / F / click to act, Q / Z to nap, Shift to sprint.
 * Arrow left/right turn the camera so the game is playable from the keyboard alone.
 */
export function attachKeyboardMouse(canvas, look, signals, isActive) {
  const held = new Set();
  let dragging = false;
  let ignoreMouseUntil = 0;

  const locked = () => document.pointerLockElement === canvas;

  function onKeyDown(event) {
    if (!isActive()) return;
    if (GAME_KEYS.has(event.code)) event.preventDefault();
    if (event.repeat) return;
    held.add(event.code);
    if (event.code === 'Space') signals.jump();
    if (event.code === 'KeyE' || event.code === 'KeyF' || event.code === 'Enter') signals.action();
    if (event.code === 'KeyQ' || event.code === 'KeyZ') signals.nap();
  }

  function onMouseMove(event) {
    if (!isActive() || (!locked() && !dragging)) return;
    // Browsers can report one huge bogus delta as pointer lock engages.
    if (performance.now() < ignoreMouseUntil) return;
    const dx = Math.max(-MAX_MOUSE_DELTA, Math.min(MAX_MOUSE_DELTA, event.movementX));
    const dy = Math.max(-MAX_MOUSE_DELTA, Math.min(MAX_MOUSE_DELTA, event.movementY));
    look.turn(-dx * MOUSE_SENSITIVITY, -dy * MOUSE_SENSITIVITY);
  }

  // Pointer events (not mouse events) so synthetic clicks from touches never grab pointer lock.
  function onPointerDown(event) {
    if (!isActive() || event.pointerType !== 'mouse' || event.button !== 0) return;
    if (locked()) {
      signals.action();
      return;
    }
    dragging = true;
    requestLock();
  }

  function requestLock() {
    if (locked()) return;
    // Pointer lock can be refused (embedded frames, some browsers); dragging still looks around.
    const request = canvas.requestPointerLock?.();
    request?.catch?.(() => {});
  }

  const onPointerUp = () => {
    dragging = false;
  };
  const onBlur = () => {
    held.clear();
    dragging = false;
  };
  const onLockChange = () => {
    ignoreMouseUntil = performance.now() + LOCK_SETTLE_MS;
    if (!locked() && isActive()) signals.lockLost();
  };

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', (event) => held.delete(event.code));
  window.addEventListener('blur', onBlur);
  canvas.addEventListener('pointerdown', onPointerDown);
  window.addEventListener('pointerup', onPointerUp);
  window.addEventListener('mousemove', onMouseMove);
  document.addEventListener('pointerlockchange', onLockChange);

  return {
    /** Applies held keys for this frame and returns the movement axes. */
    poll(dt) {
      let moveX = 0;
      let moveZ = 0;
      for (const [code, [x, z]] of Object.entries(MOVE_KEYS)) {
        if (!held.has(code)) continue;
        moveX += x;
        moveZ += z;
      }
      const turn = (held.has('ArrowLeft') ? 1 : 0) - (held.has('ArrowRight') ? 1 : 0);
      const tilt = (held.has('PageUp') ? 1 : 0) - (held.has('PageDown') ? 1 : 0);
      if (turn || tilt) look.turn(turn * KEY_TURN_RATE * dt, tilt * KEY_PITCH_RATE * dt);
      return { moveX, moveZ, sprint: held.has('ShiftLeft') || held.has('ShiftRight') };
    },
    release() {
      held.clear();
      dragging = false;
    },
    requestLock,
    exitLock() {
      if (locked()) document.exitPointerLock();
    },
  };
}
