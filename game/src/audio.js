// audio.js — every sound is synthesized with WebAudio oscillators.
// No audio files, no network: a handful of envelopes per action.

let context = null;
let muted = false;

export function setMuted(value) {
  muted = value;
}

export function isMuted() {
  return muted;
}

function ensureContext() {
  if (!context) {
    const AudioCtor = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtor) return null;
    context = new AudioCtor();
  }
  if (context.state === 'suspended') context.resume();
  return context;
}

function tone({ freq, end, type = 'sine', seconds = 0.18, gain = 0.12, delay = 0 }) {
  const ctx = ensureContext();
  if (!ctx || muted) return;
  const start = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const amp = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, start);
  if (end) osc.frequency.exponentialRampToValueAtTime(end, start + seconds);
  amp.gain.setValueAtTime(gain, start);
  amp.gain.exponentialRampToValueAtTime(0.0001, start + seconds);
  osc.connect(amp).connect(ctx.destination);
  osc.start(start);
  osc.stop(start + seconds + 0.02);
}

function noiseBurst({ seconds = 0.15, gain = 0.1, delay = 0 }) {
  const ctx = ensureContext();
  if (!ctx || muted) return;
  const start = ctx.currentTime + delay;
  const buffer = ctx.createBuffer(1, ctx.sampleRate * seconds, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length);
  const source = ctx.createBufferSource();
  source.buffer = buffer;
  const amp = ctx.createGain();
  amp.gain.value = gain;
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = 900;
  source.connect(filter).connect(amp).connect(ctx.destination);
  source.start(start);
}

export const sounds = {
  deal() { tone({ freq: 520, end: 760, type: 'triangle', seconds: 0.09, gain: 0.05 }); },
  select() { tone({ freq: 880, type: 'triangle', seconds: 0.06, gain: 0.05 }); },
  summon() {
    tone({ freq: 220, end: 440, type: 'triangle', seconds: 0.22, gain: 0.12 });
    tone({ freq: 660, type: 'sine', seconds: 0.18, gain: 0.06, delay: 0.07 });
  },
  spell() {
    tone({ freq: 1200, end: 300, type: 'sawtooth', seconds: 0.25, gain: 0.05 });
    tone({ freq: 1560, type: 'sine', seconds: 0.2, gain: 0.05, delay: 0.05 });
  },
  attack() { noiseBurst({ seconds: 0.12, gain: 0.14 }); tone({ freq: 160, end: 70, type: 'square', seconds: 0.14, gain: 0.08 }); },
  hurt() { tone({ freq: 300, end: 140, type: 'square', seconds: 0.16, gain: 0.07 }); },
  heal() { tone({ freq: 620, end: 930, type: 'sine', seconds: 0.22, gain: 0.07 }); },
  death() { tone({ freq: 420, end: 60, type: 'triangle', seconds: 0.35, gain: 0.1 }); noiseBurst({ seconds: 0.2, gain: 0.06 }); },
  freeze() { tone({ freq: 1800, end: 2400, type: 'sine', seconds: 0.18, gain: 0.05 }); },
  turn() { tone({ freq: 440, type: 'triangle', seconds: 0.1, gain: 0.06 }); tone({ freq: 660, type: 'triangle', seconds: 0.12, gain: 0.06, delay: 0.09 }); },
  victory() {
    [523, 659, 784, 1046].forEach((freq, i) => tone({ freq, type: 'triangle', seconds: 0.4, gain: 0.1, delay: i * 0.13 }));
  },
  defeat() {
    [392, 330, 262, 196].forEach((freq, i) => tone({ freq, type: 'triangle', seconds: 0.45, gain: 0.09, delay: i * 0.16 }));
  },
};
