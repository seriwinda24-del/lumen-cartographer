// Tiny synthesized sound: footsteps, ink chimes, gate clunks and shade dread. No assets.
let context = null;
let muted = false;

export function setMuted(value) { muted = value; }
export function isMuted() { return muted; }

function ensureContext() {
  if (!context) {
    const AudioCtor = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtor) return null;
    context = new AudioCtor();
  }
  if (context.state === 'suspended') context.resume();
  return context;
}

function tone(freq, seconds, { type = 'sine', gain = 0.08, slideTo = null, delay = 0 } = {}) {
  if (muted) return;
  const ctx = ensureContext();
  if (!ctx) return;
  const start = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const amp = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, start);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, start + seconds);
  amp.gain.setValueAtTime(gain, start);
  amp.gain.exponentialRampToValueAtTime(0.0001, start + seconds);
  osc.connect(amp).connect(ctx.destination);
  osc.start(start);
  osc.stop(start + seconds + 0.02);
}

export const sfx = {
  step() { tone(180 + Math.random() * 40, 0.05, { type: 'triangle', gain: 0.015 }); },
  bump() { tone(90, 0.09, { type: 'square', gain: 0.03, slideTo: 60 }); },
  ink() { tone(880, 0.16, { gain: 0.06 }); tone(1318, 0.22, { gain: 0.05, delay: 0.07 }); },
  key() { tone(1174, 0.12, { type: 'triangle', gain: 0.07 }); tone(1568, 0.2, { type: 'triangle', gain: 0.06, delay: 0.08 }); },
  gate() { tone(140, 0.35, { type: 'sawtooth', gain: 0.05, slideTo: 70 }); tone(523, 0.25, { gain: 0.05, delay: 0.18 }); },
  brazier() { tone(392, 0.4, { gain: 0.05, slideTo: 784 }); },
  shadeHit() { tone(620, 0.45, { type: 'sawtooth', gain: 0.07, slideTo: 110 }); },
  locked() { tone(220, 0.12, { type: 'square', gain: 0.04 }); tone(208, 0.16, { type: 'square', gain: 0.04, delay: 0.1 }); },
  clear() { [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.35, { gain: 0.07, delay: i * 0.11 })); },
  click() { tone(660, 0.06, { type: 'triangle', gain: 0.04 }); },
};
