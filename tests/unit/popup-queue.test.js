import { describe, expect, it } from 'vitest';
import { createPopupQueue } from '../../src/ui/popup-queue.js';

describe('deferred popup queue', () => {
  it('bounds bursts and keeps recent score feedback over progress', () => {
    const queue = createPopupQueue();
    queue.push('🐾 Scratch! 1/3', 'good', 0);
    queue.push('+10 first', 'good', 0);
    queue.push('🐾 Kick! 1/3', 'good', 0);
    queue.push('+20 second', 'good', 0);
    for (let i = 0; i < 100; i++) queue.push(`progress ${i}`, 'good', 0);
    expect(queue.size).toBeLessThanOrEqual(4);
    const texts = [];
    while (queue.size) texts.push(queue.shift(1).text);
    expect(texts).toContain('+10 first');
    expect(texts).toContain('+20 second');
    expect(texts).toContain('progress 99');
  });

  it('expires stale deferred entries and retains their original age on retry', () => {
    const queue = createPopupQueue();
    queue.push('+10 score', 'good', 0);
    const entry = queue.shift(1);
    queue.restore(entry, 1);
    expect(queue.shift(12)).toBeUndefined();
    queue.push('fresh', 'good', 3);
    expect(queue.shift(3).text).toBe('fresh');
    queue.push('progress', 'good', 0);
    expect(queue.shift(3)).toBeUndefined();
  });

  it('retains important failure feedback through a crowded message, but expires it eventually', () => {
    const queue = createPopupQueue();
    queue.push('🙀 Stage fright!', 'bad', 0);
    for (let i = 0; i < 10; i++) queue.push(`progress ${i}`, 'good', 1);
    expect(queue.shift(4).text).toBe('🙀 Stage fright!');
    queue.push('failure', 'bad', 5);
    expect(queue.shift(17)).toBeUndefined();
  });

  it('bounds an all-score burst and clears pending entries', () => {
    const queue = createPopupQueue();
    for (let i = 0; i < 20; i++) queue.push(`+${i} score`, 'good', 0);
    expect(queue.size).toBe(4);
    expect(queue.shift(0).text).toBe('+16 score');
    queue.clear();
    expect(queue.size).toBe(0);
  });
});
