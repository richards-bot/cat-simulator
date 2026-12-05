import { describe, expect, it } from 'vitest';

import { LESSONS, createCoach } from '../../src/ui/coach.js';
import { DEFAULT_SETTINGS, LOOK_SPEED, lookSpeedLabel, normalizeSettings, scaleLook } from '../../src/ui/settings.js';

describe('comfort settings', () => {
  it('falls back to the defaults for nothing, junk or the wrong types', () => {
    for (const raw of [undefined, null, 'fast', 7, [], { lookSpeed: 'quick', invertLook: 'yes', leftHanded: 1, tips: 0 }]) {
      expect(normalizeSettings(raw)).toEqual({ ...DEFAULT_SETTINGS });
    }
  });

  it('keeps valid choices, clamps the look speed to its range and snaps it to a step', () => {
    expect(normalizeSettings({ lookSpeed: 1.5, invertLook: true, leftHanded: true, tips: false, cheat: true })).toEqual({
      lookSpeed: 1.5,
      invertLook: true,
      leftHanded: true,
      tips: false,
    });
    expect(normalizeSettings({ lookSpeed: 99 }).lookSpeed).toBe(LOOK_SPEED.max);
    expect(normalizeSettings({ lookSpeed: -3 }).lookSpeed).toBe(LOOK_SPEED.min);
    expect(normalizeSettings({ lookSpeed: 1.234 }).lookSpeed).toBeCloseTo(1.2, 10);
    expect(normalizeSettings({ lookSpeed: '0.7' }).lookSpeed).toBeCloseTo(0.7, 10);
  });

  it('leaves a look gesture untouched by default, so existing muscle memory still works', () => {
    expect(scaleLook(DEFAULT_SETTINGS, 0.3, -0.2)).toEqual([0.3, -0.2]);
  });

  it('scales both axes with look speed and flips only up/down when inverted', () => {
    const [yaw, pitch] = scaleLook(normalizeSettings({ lookSpeed: 2, invertLook: true }), 0.1, 0.05);
    expect(yaw).toBeCloseTo(0.2, 10);
    expect(pitch).toBeCloseTo(-0.1, 10);
    expect(lookSpeedLabel(normalizeSettings({ lookSpeed: 0.5 }))).toBe('0.5×');
    expect(lookSpeedLabel(DEFAULT_SETTINGS)).toBe('1.0×');
  });
});

describe('first-play coach', () => {
  const still = { yaw: 0, vx: 0, vz: 0, onGround: true };

  it('teaches looking, walking, jumping and the action button, one at a time, in words for the device', () => {
    const coach = createCoach();
    expect(coach.tip(false)).toContain('Move the mouse');
    expect(coach.tip(true)).toContain('Drag the view');

    coach.observe(still, [], 0.016);
    coach.observe({ ...still, yaw: 0.3 }, [], 0.016);
    expect(coach.tip(false)).toContain('Move the mouse');
    coach.observe({ ...still, yaw: 0.7 }, [], 0.016);
    expect(coach.tip(false)).toContain('W A S D');
    expect(coach.tip(true)).toContain('stick');

    for (let i = 0; i < 40; i += 1) coach.observe({ ...still, yaw: 0.7, vz: 2.8 }, [], 0.016);
    expect(coach.tip(false)).toContain('Space jumps');
    coach.observe({ ...still, yaw: 0.7 }, [{ type: 'jump' }], 0.016);
    expect(coach.tip(true)).toContain('paw button');
    expect(coach.finished).toBe(false);
    coach.observe({ ...still, yaw: 0.7 }, [{ type: 'land' }, { type: 'pounce' }], 0.016);
    expect(coach.tip(false)).toBe('');
    expect(coach.finished).toBe(true);
  });

  it('does not count distance covered in the air as walking', () => {
    const coach = createCoach();
    coach.observe(still, [], 0.016);
    coach.observe({ ...still, yaw: 1 }, [], 0.016);
    for (let i = 0; i < 100; i += 1) coach.observe({ ...still, yaw: 1, vz: 4, onGround: false }, [], 0.016);
    expect(coach.tip(false)).toContain('W A S D');
  });

  it('skips lessons the player has already shown they know', () => {
    const coach = createCoach();
    coach.observe(still, [{ type: 'jump' }, { type: 'eat' }], 0.016);
    for (let i = 0; i < 40; i += 1) coach.observe({ ...still, vx: 2.8 }, [], 0.016);
    // Walked, jumped and acted — but has still not looked around.
    expect(coach.tip(false)).toContain('Move the mouse');
    coach.observe({ ...still, yaw: 2 }, [], 0.016);
    expect(coach.finished).toBe(true);
  });

  it('says nothing at all when tips are switched off or already learnt', () => {
    const coach = createCoach({ enabled: false });
    expect(coach.finished).toBe(true);
    expect(coach.tip(true)).toBe('');
    coach.observe(still, [{ type: 'jump' }], 0.016);
    expect(coach.tip(false)).toBe('');
  });

  it('has a touch and a keyboard wording for every lesson', () => {
    for (const lesson of LESSONS) {
      expect(lesson.touch.length).toBeGreaterThan(10);
      expect(lesson.keys.length).toBeGreaterThan(10);
      expect(lesson.touch).not.toBe(lesson.keys);
    }
  });
});
