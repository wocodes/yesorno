// Subtle musical groove for 3VIA:
// - If /trivia-bgm.mp3 exists on the server, streams & loops it seamlessly.
// - Otherwise plays a warm 96-BPM lo-fi / Afrobeats-inspired groove (Rhodes chords, soft shaker, sub-bass, kalimba plucks).
import { getAudioContext } from './sound';

const ON_KEY = '3via_music';
const VOL_KEY = '3via_music_volume';
const DEFAULT_VOLUME = 0.25;

const clamp = (v: number) => Math.max(0, Math.min(1, Number.isFinite(v) ? v : DEFAULT_VOLUME));

let enabled = localStorage.getItem(ON_KEY) !== 'off';
let volume = clamp(parseFloat(localStorage.getItem(VOL_KEY) || String(DEFAULT_VOLUME)));

let ctx: AudioContext | null = null;
let master: GainNode | null = null;
let noiseBuf: AudioBuffer | null = null;
let timer: number | null = null;
let step = 0;
let started = false;
let gestureArmed = false;

// Optional real MP3 audio element if /trivia-bgm.mp3 is present
let audioEl: HTMLAudioElement | null = null;
let usingMp3 = false;

// 96 BPM -> 16th note = 156.25ms
const STEP_MS = 156.25;

// Warm Afrobeats/lo-fi progression: Fmaj9 -> Em7 -> Dm9 -> Cmaj9 (16 steps per bar = 64-step loop)
const CHORDS = [
  { root: 87.31, notes: [174.61, 220.00, 261.63, 329.63, 392.00] }, // Fmaj9
  { root: 82.41, notes: [164.81, 196.00, 246.94, 293.66, 392.00] }, // Em7
  { root: 73.42, notes: [146.83, 174.61, 220.00, 261.63, 329.63] }, // Dm9
  { root: 65.41, notes: [130.81, 164.81, 196.00, 246.94, 293.66] }, // Cmaj9
];

// Gentle kalimba/marimba melody notes (Hz) mapped to 16th-note steps within each 16-step bar
const MELODY: Record<number, number> = {
  2: 523.25, 6: 659.25, 10: 587.33, 14: 440.00,
  18: 493.88, 22: 587.33, 26: 659.25, 30: 523.25,
  34: 440.00, 38: 523.25, 42: 659.25, 46: 587.33,
  50: 523.25, 54: 392.00, 58: 440.00, 62: 523.25,
};

const targetGain = () => (enabled ? volume * 0.55 : 0);

function getNoiseBuffer(c: AudioContext) {
  if (noiseBuf) return noiseBuf;
  const len = Math.floor(c.sampleRate * 0.08);
  const buf = c.createBuffer(1, len, c.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
  noiseBuf = buf;
  return buf;
}

function playRhodes(c: AudioContext, dest: AudioNode, freqs: number[], now: number, dur = 2.1) {
  freqs.forEach((f, idx) => {
    const osc = c.createOscillator();
    const g = c.createGain();
    osc.type = idx % 2 === 0 ? 'sine' : 'triangle';
    osc.frequency.setValueAtTime(f, now);
    osc.detune.setValueAtTime((idx - 2) * 3, now);
    const peak = 0.075 / (1 + idx * 0.2);
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(peak, now + 0.04);
    g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    osc.connect(g).connect(dest);
    osc.start(now);
    osc.stop(now + dur + 0.05);
  });
}

function playBass(c: AudioContext, dest: AudioNode, freq: number, now: number, dur = 0.45) {
  const osc = c.createOscillator();
  const g = c.createGain();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(freq, now);
  g.gain.setValueAtTime(0.0001, now);
  g.gain.linearRampToValueAtTime(0.18, now + 0.02);
  g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
  osc.connect(g).connect(dest);
  osc.start(now);
  osc.stop(now + dur + 0.05);
}

function playKick(c: AudioContext, dest: AudioNode, now: number) {
  const osc = c.createOscillator();
  const g = c.createGain();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(115, now);
  osc.frequency.exponentialRampToValueAtTime(42, now + 0.11);
  g.gain.setValueAtTime(0.2, now);
  g.gain.exponentialRampToValueAtTime(0.0001, now + 0.16);
  osc.connect(g).connect(dest);
  osc.start(now);
  osc.stop(now + 0.18);
}

function playShaker(c: AudioContext, dest: AudioNode, now: number, accent = false) {
  const src = c.createBufferSource();
  src.buffer = getNoiseBuffer(c);
  const hp = c.createBiquadFilter();
  hp.type = 'highpass';
  hp.frequency.value = 5500;
  const g = c.createGain();
  g.gain.setValueAtTime(accent ? 0.045 : 0.022, now);
  g.gain.exponentialRampToValueAtTime(0.0001, now + 0.045);
  src.connect(hp).connect(g).connect(dest);
  src.start(now);
}

function playKalimba(c: AudioContext, dest: AudioNode, freq: number, now: number) {
  const osc = c.createOscillator();
  const g = c.createGain();
  osc.type = 'triangle';
  osc.frequency.setValueAtTime(freq, now);
  g.gain.setValueAtTime(0.0001, now);
  g.gain.linearRampToValueAtTime(0.065, now + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, now + 0.35);
  osc.connect(g).connect(dest);
  osc.start(now);
  osc.stop(now + 0.4);
}

function tick() {
  if (!ctx || !master || !enabled || ctx.state !== 'running') return;
  const now = ctx.currentTime + 0.02;
  const s = step % 64;
  const barStep = s % 16;
  const bar = Math.floor(s / 16);
  const chord = CHORDS[bar];

  // Rhodes chord on beat 1 and gentle syncopated stab on step 10
  if (barStep === 0) playRhodes(ctx, master, chord.notes, now, 2.2);
  if (barStep === 10) playRhodes(ctx, master, chord.notes.slice(1), now, 0.9);

  // Afrobeats-style pocket kick (steps 0, 6, 12) + bass
  if (barStep === 0 || barStep === 6 || barStep === 12) {
    playKick(ctx, master, now);
    playBass(ctx, master, chord.root, now, barStep === 0 ? 0.6 : 0.35);
  }

  // Soft shaker on every 8th note with light off-beat accent
  if (barStep % 2 === 0) playShaker(ctx, master, now, barStep % 4 === 2);

  // Light kalimba melody
  if (MELODY[s]) playKalimba(ctx, master, MELODY[s], now);

  step = (step + 1) % 64;
}

function armResume(c: AudioContext) {
  if (c.state !== 'suspended' || gestureArmed) return;
  gestureArmed = true;
  const resume = () => { void c.resume().catch(() => undefined); };
  window.addEventListener('pointerdown', resume, { once: true, passive: true });
  window.addEventListener('keydown', resume, { once: true });
  window.addEventListener('touchstart', resume, { once: true, passive: true });
  void c.resume().catch(() => undefined);
}

function startSynth() {
  if (timer !== null) return;
  const c = getAudioContext();
  if (!c) return;
  ctx = c;
  master = c.createGain();
  master.gain.value = 0;

  const lp = c.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.value = 3200;
  master.connect(lp).connect(c.destination);

  master.gain.setTargetAtTime(targetGain(), c.currentTime, 0.6);
  armResume(c);
  timer = window.setInterval(tick, STEP_MS);
}

export const isMusicOn = () => enabled;
export const getMusicVolume = () => volume;

export function startMusic() {
  if (started) {
    if (usingMp3 && audioEl && enabled) void audioEl.play().catch(() => undefined);
    else if (ctx) armResume(ctx);
    return;
  }
  started = true;

  // Check if a custom /trivia-bgm.mp3 track is hosted; otherwise run the musical groove
  fetch('/trivia-bgm.mp3', { method: 'HEAD' })
    .then(r => {
      if (r.ok && (r.headers.get('content-type') || '').includes('audio')) {
        usingMp3 = true;
        audioEl = new Audio('/trivia-bgm.mp3');
        audioEl.loop = true;
        audioEl.volume = enabled ? volume : 0;
        if (enabled) void audioEl.play().catch(() => {
          const playOnce = () => { if (enabled && audioEl) void audioEl.play().catch(() => undefined); };
          window.addEventListener('pointerdown', playOnce, { once: true, passive: true });
        });
      } else {
        startSynth();
      }
    })
    .catch(() => startSynth());
}

export function setMusicOn(on: boolean) {
  enabled = on;
  localStorage.setItem(ON_KEY, on ? 'on' : 'off');
  if (usingMp3 && audioEl) {
    audioEl.volume = on ? volume : 0;
    if (on) void audioEl.play().catch(() => undefined);
    else audioEl.pause();
    return;
  }
  if (on && !started) { startMusic(); return; }
  if (ctx && master) {
    if (on) armResume(ctx);
    master.gain.setTargetAtTime(targetGain(), ctx.currentTime, 0.35);
  }
}

export function setMusicVolume(v: number) {
  volume = clamp(v);
  localStorage.setItem(VOL_KEY, String(volume));
  if (usingMp3 && audioEl) {
    if (enabled) audioEl.volume = volume;
    return;
  }
  if (ctx && master) master.gain.setTargetAtTime(targetGain(), ctx.currentTime, 0.15);
}
