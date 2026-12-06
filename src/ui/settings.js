/** Comfort settings: how the game is controlled, never what it scores. Remembered between visits. */
export const LOOK_SPEED = Object.freeze({ min: 0.5, max: 2, step: 0.1 });

export const DEFAULT_SETTINGS = Object.freeze({ lookSpeed: 1, invertLook: false, leftHanded: false, tips: true });

/** Whatever was stored (or nothing), made safe to use: unknown keys dropped, values clamped. */
export function normalizeSettings(raw) {
  const source = raw && typeof raw === 'object' ? raw : {};
  const speed = Number(source.lookSpeed);
  const clamped = Number.isFinite(speed) ? Math.max(LOOK_SPEED.min, Math.min(LOOK_SPEED.max, speed)) : DEFAULT_SETTINGS.lookSpeed;
  return {
    // Snapped to the slider's steps (tenths), without the float dust a multiply would leave.
    lookSpeed: Math.round(clamped * 10) / 10,
    invertLook: source.invertLook === true,
    leftHanded: source.leftHanded === true,
    tips: source.tips !== false,
  };
}

/** A look gesture as the player's settings want it: [yaw change, pitch change]. */
export function scaleLook(settings, dYaw, dPitch) {
  return [dYaw * settings.lookSpeed, dPitch * settings.lookSpeed * (settings.invertLook ? -1 : 1)];
}

export const lookSpeedLabel = (settings) => `${settings.lookSpeed.toFixed(1)}×`;
