export const LOOK_SENSITIVITY = 0.0058;
export const STICK_RADIUS = 52;
export const SPRINT_THRESHOLD = 0.92;
export const DEAD_ZONE = 0.12;

/** Movement for a stick deflection, each axis -1..1: how hard the stick is pushed is how fast the cat walks. */
export function readStick(x, y) {
  const magnitude = Math.hypot(x, y);
  if (magnitude < DEAD_ZONE) return { moveX: 0, moveZ: 0, sprint: false };
  return { moveX: x, moveZ: -y, sprint: magnitude >= SPRINT_THRESHOLD };
}

/**
 * Touch input. Every control tracks its own pointer id, so the left thumb can
 * steer the joystick while the right thumb looks around or taps a button.
 */
export function attachTouch(elements, look, signals, isActive) {
  const { canvas, zone, base, knob, jumpButton, actionButton, napButton } = elements;
  const stick = { pointerId: null, originX: 0, originY: 0, x: 0, y: 0 };
  const lookTouch = { pointerId: null, lastX: 0, lastY: 0 };

  function placeStick(dx, dy) {
    const length = Math.hypot(dx, dy);
    const scale = length > STICK_RADIUS ? STICK_RADIUS / length : 1;
    stick.x = (dx * scale) / STICK_RADIUS;
    stick.y = (dy * scale) / STICK_RADIUS;
    knob.style.transform = `translate(${dx * scale}px, ${dy * scale}px)`;
  }

  function releaseStick() {
    stick.pointerId = null;
    stick.x = 0;
    stick.y = 0;
    knob.style.transform = '';
    base.style.transform = '';
    base.classList.remove('is-active');
  }

  zone.addEventListener('pointerdown', (event) => {
    if (!isActive() || stick.pointerId !== null) return;
    event.preventDefault();
    stick.pointerId = event.pointerId;
    stick.originX = event.clientX;
    stick.originY = event.clientY;
    zone.setPointerCapture(event.pointerId);
    // Floating stick: the base jumps to wherever the thumb lands.
    const rect = base.getBoundingClientRect();
    const currentShift = new DOMMatrixReadOnly(getComputedStyle(base).transform);
    const dx = event.clientX - (rect.left + rect.width / 2) + currentShift.m41;
    const dy = event.clientY - (rect.top + rect.height / 2) + currentShift.m42;
    base.style.transform = `translate(${dx}px, ${dy}px)`;
    base.classList.add('is-active');
    placeStick(0, 0);
  });
  zone.addEventListener('pointermove', (event) => {
    if (event.pointerId !== stick.pointerId) return;
    placeStick(event.clientX - stick.originX, event.clientY - stick.originY);
  });
  const endStick = (event) => {
    if (event.pointerId === stick.pointerId) releaseStick();
  };
  zone.addEventListener('pointerup', endStick);
  zone.addEventListener('pointercancel', endStick);

  canvas.addEventListener('pointerdown', (event) => {
    if (!isActive() || event.pointerType === 'mouse' || lookTouch.pointerId !== null) return;
    event.preventDefault();
    lookTouch.pointerId = event.pointerId;
    lookTouch.lastX = event.clientX;
    lookTouch.lastY = event.clientY;
    canvas.setPointerCapture(event.pointerId);
  });
  canvas.addEventListener('pointermove', (event) => {
    if (event.pointerId !== lookTouch.pointerId) return;
    look.turn(-(event.clientX - lookTouch.lastX) * LOOK_SENSITIVITY, -(event.clientY - lookTouch.lastY) * LOOK_SENSITIVITY);
    lookTouch.lastX = event.clientX;
    lookTouch.lastY = event.clientY;
  });
  const endLook = (event) => {
    if (event.pointerId === lookTouch.pointerId) lookTouch.pointerId = null;
  };
  canvas.addEventListener('pointerup', endLook);
  canvas.addEventListener('pointercancel', endLook);

  function bindButton(button, signal) {
    button.addEventListener('pointerdown', (event) => {
      event.preventDefault();
      if (!isActive()) return;
      button.classList.add('is-pressed');
      signal();
    });
    const lift = () => button.classList.remove('is-pressed');
    button.addEventListener('pointerup', lift);
    button.addEventListener('pointercancel', lift);
    button.addEventListener('pointerleave', lift);
    // Keyboard / switch activation fires click without a pointerdown.
    button.addEventListener('click', (event) => {
      if (event.detail === 0 && isActive()) signal();
    });
    button.addEventListener('contextmenu', (event) => event.preventDefault());
  }
  bindButton(jumpButton, signals.jump);
  bindButton(actionButton, signals.action);
  bindButton(napButton, signals.nap);

  return {
    poll: () => readStick(stick.x, stick.y),
    release() {
      releaseStick();
      lookTouch.pointerId = null;
    },
  };
}
