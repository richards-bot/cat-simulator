import { attachKeyboardMouse } from './keyboard-mouse.js';
import { attachTouch } from './touch.js';
import { DEFAULT_SETTINGS, scaleLook } from '../ui/settings.js';

const MAX_PITCH = 1.45;

/**
 * Merges desktop and touch input into one per-frame snapshot:
 * { moveX, moveZ, yaw, pitch, sprint, jump, action, nap }.
 * handlers: { onLockLost, onTouchUsed }.
 */
export function createControls(elements, handlers) {
  const state = { yaw: 0, pitch: 0, jump: false, action: false, nap: false, active: false };
  let comfort = DEFAULT_SETTINGS;
  const look = {
    turn(dYaw, dPitch) {
      const [yaw, pitch] = scaleLook(comfort, dYaw, dPitch);
      state.yaw += yaw;
      state.pitch = Math.max(-MAX_PITCH, Math.min(MAX_PITCH, state.pitch + pitch));
    },
  };
  const signals = {
    jump: () => {
      state.jump = true;
    },
    action: () => {
      state.action = true;
    },
    nap: () => {
      state.nap = true;
    },
    lockLost: () => handlers.onLockLost(),
  };
  const isActive = () => state.active;
  const desktop = attachKeyboardMouse(elements.canvas, look, signals, isActive);
  const touch = attachTouch(elements, look, signals, isActive);

  window.addEventListener('touchstart', () => handlers.onTouchUsed(), { once: true, passive: true });

  return {
    /** Returns this frame's input and clears one-shot buttons. */
    read(dt) {
      const keys = desktop.poll(dt);
      const stick = touch.poll();
      const snapshot = {
        moveX: Math.max(-1, Math.min(1, keys.moveX + stick.moveX)),
        moveZ: Math.max(-1, Math.min(1, keys.moveZ + stick.moveZ)),
        sprint: keys.sprint || stick.sprint,
        yaw: state.yaw,
        pitch: state.pitch,
        jump: state.jump,
        action: state.action,
        nap: state.nap,
      };
      state.jump = false;
      state.action = false;
      state.nap = false;
      return snapshot;
    },
    setView(yaw, pitch) {
      state.yaw = yaw;
      state.pitch = pitch;
    },
    /** Look speed and inversion from the comfort settings. */
    setComfort(settings) {
      comfort = settings;
    },
    setActive(active) {
      state.active = active;
      state.jump = false;
      state.action = false;
      state.nap = false;
      if (!active) {
        desktop.release();
        touch.release();
      }
    },
    requestLock: desktop.requestLock,
    exitLock: desktop.exitLock,
  };
}
