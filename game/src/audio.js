// audio.js — every sound is synthesized with WebAudio: soft spore plucks for
// cards, thumps for combat, a little fanfare for victory. No audio files.
let ctx = null;
let muted = false;

export function setMuted(value) { muted = value; }
export function isMuted() { return muted; }

function ensureContext() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

// One enveloped oscillator note; the building block of every effect.
function tone(freq, { type = 'sine', dur = 0.18, gain = 0.12, delay = 0, slide = 0 } = {}) {
  if (muted) return;
  const ac = ensureContext();
  if (!ac) return;
  const t0 = ac.currentTime + delay;
  const osc = ac.createOscillator();
  const amp = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t0 + dur);
  amp.gain.setValueAtTime(0, t0);
  amp.gain.linearRampToValueAtTime(gain, t0 + 0.012);
  amp.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(amp).connect(ac.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.05);
}

const SUIT_PITCH = { ember: 392, thorn: 330, void: 262, frost: 494 };

export const sfx = {
  draw() { tone(660, { type: 'triangle', dur: 0.09, gain: 0.05, slide: 220 }); },
  playCard(suit) {
    const base = SUIT_PITCH[suit] || 392;
    tone(base, { type: 'triangle', dur: 0.16, gain: 0.1 });
    tone(base * 1.5, { type: 'triangle', dur: 0.2, gain: 0.08, delay: 0.06 });
  },
  spell(suit) {
    const base = SUIT_PITCH[suit] || 392;
    tone(base * 2, { type: 'sawtooth', dur: 0.22, gain: 0.045, slide: -base });
    tone(base * 3, { type: 'sine', dur: 0.3, gain: 0.06, delay: 0.05 });
  },
  resonance() { [523, 659, 784].forEach((f, i) => tone(f, { type: 'triangle', dur: 0.22, gain: 0.09, delay: i * 0.07 })); },
  attack() { tone(180, { type: 'square', dur: 0.14, gain: 0.07, slide: -110 }); },
  hurt() { tone(120, { type: 'sawtooth', dur: 0.2, gain: 0.08, slide: -60 }); },
  death() { tone(300, { type: 'triangle', dur: 0.35, gain: 0.09, slide: -220 }); },
  heal() { tone(523, { dur: 0.25, gain: 0.07 }); tone(784, { dur: 0.3, gain: 0.06, delay: 0.09 }); },
  freeze() { tone(1175, { dur: 0.3, gain: 0.06, slide: -500 }); },
  refused() { tone(160, { type: 'square', dur: 0.1, gain: 0.05 }); },
  turn() { tone(440, { type: 'triangle', dur: 0.12, gain: 0.06 }); },
  victory() { [392, 523, 659, 784, 1047].forEach((f, i) => tone(f, { type: 'triangle', dur: 0.45, gain: 0.11, delay: i * 0.13 })); },
  defeat() { [392, 330, 262, 196].forEach((f, i) => tone(f, { type: 'triangle', dur: 0.5, gain: 0.1, delay: i * 0.18 })); },
};
