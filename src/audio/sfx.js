// Every sound is synthesised with the Web Audio API, so the game ships no audio files.

const MASTER_VOLUME = 0.5;

export function createSfx({ muted = false } = {}) {
  let context = null;
  let master = null;
  let noiseBuffer = null;
  let isMuted = muted;

  /** Must be called from a user gesture: browsers block audio until then. */
  function unlock() {
    const AudioContextClass = window.AudioContext ?? window.webkitAudioContext;
    if (!AudioContextClass) return;
    if (!context) {
      context = new AudioContextClass();
      master = context.createGain();
      master.gain.value = isMuted ? 0 : MASTER_VOLUME;
      master.connect(context.destination);
      noiseBuffer = context.createBuffer(1, context.sampleRate, context.sampleRate);
      const data = noiseBuffer.getChannelData(0);
      for (let i = 0; i < data.length; i += 1) data[i] = Math.random() * 2 - 1;
    }
    if (context.state === 'suspended') context.resume();
  }

  function envelope(volume, start, attack, duration) {
    const gain = context.createGain();
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(volume, start + attack);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    gain.connect(master);
    return gain;
  }

  /** Pitch-sliding oscillator blip. */
  function tone({ type = 'sine', from, to = from, duration = 0.15, volume = 0.3, delay = 0, attack = 0.01 }) {
    const start = context.currentTime + delay;
    const oscillator = context.createOscillator();
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(from, start);
    oscillator.frequency.exponentialRampToValueAtTime(to, start + duration);
    oscillator.connect(envelope(volume, start, attack, duration));
    oscillator.start(start);
    oscillator.stop(start + duration + 0.02);
  }

  /** Filtered noise burst for hisses, whooshes and crunches. */
  function noise({ filter = 'bandpass', frequency = 1000, q = 1, duration = 0.2, volume = 0.3, delay = 0, attack = 0.01 }) {
    const start = context.currentTime + delay;
    const source = context.createBufferSource();
    source.buffer = noiseBuffer;
    const biquad = context.createBiquadFilter();
    biquad.type = filter;
    biquad.frequency.value = frequency;
    biquad.Q.value = q;
    source.connect(biquad);
    biquad.connect(envelope(volume, start, attack, duration));
    source.start(start, Math.random() * 0.5);
    source.stop(start + duration + 0.02);
  }

  const notes = (frequencies, step, options) =>
    frequencies.forEach((from, i) => tone({ from, delay: i * step, ...options }));

  const sounds = {
    jump: () => noise({ filter: 'highpass', frequency: 900, duration: 0.14, volume: 0.12 }),
    land: () => tone({ type: 'sine', from: 140, to: 50, duration: 0.12, volume: 0.35 }),
    pounce: () => noise({ filter: 'bandpass', frequency: 1800, q: 0.8, duration: 0.18, volume: 0.22 }),
    eat: () => {
      [0, 0.11, 0.22].forEach((delay) => noise({ frequency: 2400, q: 2, duration: 0.07, volume: 0.35, delay }));
      tone({ type: 'triangle', from: 520, to: 880, duration: 0.18, volume: 0.2, delay: 0.3 });
    },
    catch: () => {
      tone({ from: 2200, to: 3200, duration: 0.07, volume: 0.25 });
      tone({ from: 2600, to: 1800, duration: 0.1, volume: 0.22, delay: 0.08 });
      notes([660, 880, 1175], 0.07, { type: 'triangle', duration: 0.14, volume: 0.2, delay: 0.16 });
    },
    squeak: () => tone({ from: 2400, to: 3000, duration: 0.06, volume: 0.07 }),
    meow: () => {
      tone({ type: 'sawtooth', from: 520, to: 880, duration: 0.18, volume: 0.12 });
      tone({ type: 'sawtooth', from: 880, to: 440, duration: 0.35, volume: 0.12, delay: 0.16 });
    },
    flap: () => {
      [0, 0.16, 0.3].forEach((delay, i) =>
        tone({ type: 'square', from: 180 - i * 20, to: 90, duration: 0.06, volume: 0.2 - i * 0.05, delay }),
      );
    },
    purr: () => {
      for (let i = 0; i < 16; i += 1) tone({ type: 'sawtooth', from: 55, to: 48, duration: 0.045, volume: 0.2, delay: i * 0.055 });
      notes([523, 659, 784], 0.12, { type: 'triangle', duration: 0.25, volume: 0.16 });
    },
    hiss: () => noise({ filter: 'highpass', frequency: 3200, duration: 0.55, volume: 0.25, attack: 0.08 }),
    lunge: () => noise({ filter: 'bandpass', frequency: 700, q: 0.7, duration: 0.2, volume: 0.25 }),
    swipe: () => {
      noise({ frequency: 1500, q: 0.6, duration: 0.1, volume: 0.4 });
      tone({ type: 'square', from: 300, to: 120, duration: 0.12, volume: 0.2 });
    },
    ouch: () => {
      tone({ type: 'sawtooth', from: 400, to: 110, duration: 0.3, volume: 0.28 });
      noise({ filter: 'lowpass', frequency: 500, duration: 0.2, volume: 0.35 });
    },
    fanfare: () => notes([523, 659, 784, 1047, 1319], 0.11, { type: 'triangle', duration: 0.3, volume: 0.22 }),
    lose: () => notes([440, 392, 330, 262], 0.16, { type: 'triangle', duration: 0.3, volume: 0.2 }),
    tick: () => tone({ type: 'square', from: 1000, duration: 0.04, volume: 0.1 }),
    click: () => tone({ type: 'triangle', from: 700, to: 900, duration: 0.05, volume: 0.15 }),
    discover: () => notes([784, 1047, 1568], 0.07, { type: 'sine', duration: 0.22, volume: 0.16 }),
    snooze: () => {
      for (let i = 0; i < 28; i += 1) tone({ type: 'sawtooth', from: 52, to: 46, duration: 0.05, volume: 0.14, delay: i * 0.085 });
    },
    blip: () => {
      tone({ type: 'square', from: 1400, to: 2100, duration: 0.06, volume: 0.14 });
      tone({ type: 'triangle', from: 1047, to: 1568, duration: 0.14, volume: 0.18, delay: 0.06 });
    },
    smash: () => {
      noise({ filter: 'highpass', frequency: 2600, duration: 0.22, volume: 0.4 });
      [0, 0.05, 0.11].forEach((delay, i) => tone({ type: 'triangle', from: 2400 - i * 500, to: 1200, duration: 0.08, volume: 0.16, delay: 0.12 + delay }));
    },
    scratch: () => {
      [0, 0.07, 0.14].forEach((delay) => noise({ filter: 'bandpass', frequency: 3200, q: 1.4, duration: 0.06, volume: 0.3, delay }));
    },
    zoom: () => {
      noise({ filter: 'bandpass', frequency: 900, q: 0.6, duration: 0.45, volume: 0.2, attack: 0.2 });
      notes([392, 523, 659, 784, 1047], 0.06, { type: 'square', duration: 0.1, volume: 0.1 });
    },
    // A long, wavering effort...
    strain: () => {
      for (let i = 0; i < 9; i += 1) tone({ type: 'triangle', from: 150 + i * 9, to: 138 + i * 9, duration: 0.2, volume: 0.1, delay: i * 0.24 });
    },
    // ...and the slide-whistle of relief, with a polite little chime.
    relief: () => {
      tone({ from: 950, to: 280, duration: 0.38, volume: 0.16 });
      [784, 1047, 1319].forEach((from, i) => tone({ type: 'triangle', from, duration: 0.22, volume: 0.18, delay: 0.42 + i * 0.09 }));
    },
    buzz: () => tone({ type: 'sawtooth', from: 150, to: 95, duration: 0.3, volume: 0.22 }),
    birds: () => {
      [0, 0.16, 0.5, 0.62].forEach((delay, i) => tone({ from: 2600 + (i % 2) * 500, to: 3400 - (i % 2) * 400, duration: 0.09, volume: 0.07, delay }));
    },
    // The dance mat's four pads: C, E, G and the C above.
    note0: () => tone({ type: 'triangle', from: 523, duration: 0.35, volume: 0.24 }),
    note1: () => tone({ type: 'triangle', from: 659, duration: 0.35, volume: 0.24 }),
    note2: () => tone({ type: 'triangle', from: 784, duration: 0.35, volume: 0.24 }),
    note3: () => tone({ type: 'triangle', from: 1047, duration: 0.35, volume: 0.24 }),
  };

  return {
    unlock,
    play(name) {
      if (!context || isMuted || context.state !== 'running') return;
      sounds[name]?.();
    },
    setMuted(value) {
      isMuted = value;
      if (master) master.gain.value = value ? 0 : MASTER_VOLUME;
    },
    get muted() {
      return isMuted;
    },
  };
}
