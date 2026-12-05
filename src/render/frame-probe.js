import * as THREE from 'three';

const SAMPLE_SIZE = 64;

/**
 * Reads back what was drawn, for the browser tests. `draw(game)` must render one still frame.
 */
export function createFrameProbe(canvas, camera, draw) {
  /** Renders a frame and reads it back, scaled down to width × height, as RGBA bytes. */
  function grabFrame(game, width, height) {
    draw(game);
    const probe = document.createElement('canvas');
    probe.width = width;
    probe.height = height;
    const context = probe.getContext('2d');
    // Same task as the render call, so the drawing buffer has not been handed to the compositor yet.
    context.drawImage(canvas, 0, 0, width, height);
    return context.getImageData(0, 0, width, height).data;
  }

  /** Renders a frame and counts the distinct colours in it, to prove the scene drew. */
  function sampleColours(game) {
    const data = grabFrame(game, SAMPLE_SIZE, SAMPLE_SIZE);
    const colours = new Set();
    for (let i = 0; i < data.length; i += 4) colours.add((data[i] << 16) | (data[i + 1] << 8) | data[i + 2]);
    return colours.size;
  }

  /**
   * A small copy of the frame, plus where the given world points [x, y, z] land in it
   * (u, v from the top-left corner, 0..1 when on screen).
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

  return { sampleColours, inspect };
}
