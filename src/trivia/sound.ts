// Tiny WebAudio synth: no audio files needed.
const KEY = '3via_sound';
let ctx: AudioContext | null = null;
let enabled = localStorage.getItem(KEY) !== 'off';

export const isSoundOn = () => enabled;
export function setSoundOn(on: boolean) { enabled = on; localStorage.setItem(KEY, on ? 'on' : 'off'); if (on) play('click'); }

function ac(): AudioContext | null {
  try {
    const Ctor = window.AudioContext || (window as any).webkitAudioContext;
    if (!ctx) ctx = new Ctor();
    if (ctx.state === 'suspended') void ctx.resume().catch(() => { /* needs a user gesture */ });
    return ctx;
  } catch { return null; }
}

export function getAudioContext(): AudioContext | null { return ac(); }

function tone(freq: number, start: number, dur: number, type: OscillatorType = 'sine', vol = 0.15, slideTo?: number) {
  const c = ac(); if (!c) return;
  const t0 = c.currentTime + start;
  const o = c.createOscillator(), g = c.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, t0);
  if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(vol, t0 + 0.02);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  o.connect(g).connect(c.destination);
  o.start(t0); o.stop(t0 + dur + 0.05);
}

export type Sfx = 'click' | 'start' | 'correct' | 'wrong' | 'tick' | 'win' | 'coin' | 'lifeline';

export function play(s: Sfx, combo = 0) {
  if (!enabled) return;
  switch (s) {
    case 'click': tone(660, 0, 0.07, 'triangle', 0.1); break;
    case 'start': [392, 523, 659, 784].forEach((f, i) => tone(f, i * 0.09, 0.18, 'triangle', 0.14)); break;
    case 'correct': {
      const steps = [0, 2, 4, 5, 7];
      const mult = Math.pow(2, steps[Math.min(steps.length - 1, Math.max(0, combo - 1))] / 12);
      tone(659 * mult, 0, 0.14, 'triangle', 0.18);
      tone(880 * mult, 0.12, 0.22, 'triangle', 0.18);
      break;
    }
    case 'wrong': tone(220, 0, 0.35, 'sawtooth', 0.12, 110); tone(165, 0.15, 0.4, 'sawtooth', 0.1, 80); break;
    case 'tick': tone(1000, 0, 0.05, 'square', 0.05); break;
    case 'coin': tone(988, 0, 0.08, 'square', 0.07); tone(1319, 0.08, 0.18, 'square', 0.07); break;
    case 'lifeline': tone(500, 0, 0.12, 'sine', 0.14, 900); break;
    case 'win': [523, 659, 784, 1047, 784, 1047, 1319].forEach((f, i) => tone(f, i * 0.12, 0.25, 'triangle', 0.17)); break;
  }
}

const COMBO_NOTES = [523.25, 587.33, 659.25, 783.99, 880.00, 1046.50]; // C5 D5 E5 G5 A5 C6
export function playComboCorrect(combo: number) {
  if (!enabled) return;
  const idx = Math.max(0, Math.min(COMBO_NOTES.length - 1, (combo || 1) - 1));
  const f = COMBO_NOTES[idx];
  tone(f, 0, 0.13, 'triangle', 0.17);
  tone(f * 1.25, 0.1, 0.22, 'triangle', 0.17);
}

export function playHeartbeat(intensity = 1) {
  if (!enabled) return;
  const v = Math.min(0.22, 0.1 + intensity * 0.02);
  tone(92, 0, 0.09, 'sine', v, 54);
  tone(78, 0.13, 0.11, 'sine', v * 0.85, 48);
}

export function playIceFreeze() {
  if (!enabled) return;
  [1318.5, 1760, 2093, 2637].forEach((f, i) => tone(f, i * 0.045, 0.2, 'triangle', 0.11));
  tone(3136, 0.14, 0.14, 'sine', 0.07, 1975);
}

export function playZap() {
  if (!enabled) return;
  tone(1180, 0, 0.09, 'sawtooth', 0.1, 240);
  tone(820, 0.05, 0.11, 'square', 0.07, 1760);
}

export function playWhoosh() {
  if (!enabled) return;
  tone(360, 0, 0.18, 'sine', 0.09, 880);
  tone(520, 0.06, 0.16, 'triangle', 0.06, 220);
}
