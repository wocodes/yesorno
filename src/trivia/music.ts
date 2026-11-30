// Subtle synthesized ambient background music for 3Via. No audio files needed.
import { getAudioContext } from './sound';

const ON_KEY = '3via_music';
const VOL_KEY = '3via_music_volume';
const DEFAULT_VOLUME = 0.18;

const clamp = (v: number) => Math.max(0, Math.min(1, Number.isFinite(v) ? v : DEFAULT_VOLUME));

let enabled = localStorage.getItem(ON_KEY) !== 'off';
let volume = clamp(parseFloat(localStorage.getItem(VOL_KEY) || String(DEFAULT_VOLUME)));
let ctx: AudioContext | null = null;
let master: GainNode | null = null;
let filter: BiquadFilterNode | null = null;
let voices: OscillatorNode[] = [];
let lfo: OscillatorNode | null = null;
let timer: number | null = null;
let chordIndex = 0;
let started = false;
let gestureArmed = false;

// Soft, slow-moving seventh chords. Kept low and filtered so it sits under the game.
const CHORDS = [
  [130.81, 164.81, 196.00, 246.94], // Cmaj7
  [110.00, 130.81, 164.81, 196.00], // Am7
  [87.31, 110.00, 130.81, 164.81],  // Fmaj7
  [98.00, 123.47, 146.83, 196.00],  // G
];

const targetGain = () => (enabled ? volume * 0.6 : 0);

function armResume(c: AudioContext) {
  if (c.state !== 'suspended' || gestureArmed) return;
  gestureArmed = true;
  const resume = () => { void c.resume().catch(() => { /* needs a user gesture */ }); };
  window.addEventListener('pointerdown', resume, { once: true, passive: true });
  window.addEventListener('keydown', resume, { once: true });
  window.addEventListener('touchstart', resume, { once: true, passive: true });
  // Try immediately too; browsers that allow it will start right away.
  void c.resume().catch(() => { /* needs a user gesture */ });
}

function advance(c: AudioContext) {
  chordIndex = (chordIndex + 1) % CHORDS.length;
  const chord = CHORDS[chordIndex];
  const now = c.currentTime;
  voices.forEach((osc, i) => {
    if (chord[i]) osc.frequency.exponentialRampToValueAtTime(chord[i], now + 3.5);
  });
  if (filter) filter.frequency.setTargetAtTime(800 + (chordIndex % 2) * 260, now, 2.5);
}

function build(c: AudioContext) {
  master = c.createGain();
  master.gain.value = 0;
  master.connect(c.destination);

  filter = c.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = 950;
  filter.Q.value = 0.6;
  filter.connect(master);

  voices = CHORDS[0].map((freq, i) => {
    const osc = c.createOscillator();
    osc.type = i === 0 ? 'sine' : 'triangle';
    osc.frequency.value = freq;
    osc.detune.value = i % 2 === 0 ? -4 : 4;
    const gain = c.createGain();
    gain.gain.value = 0.1 / (1 + i * 0.18);
    osc.connect(gain).connect(filter!);
    osc.start();
    return osc;
  });

  lfo = c.createOscillator();
  lfo.frequency.value = 0.06;
  const lfoDepth = c.createGain();
  lfoDepth.gain.value = 180;
  lfo.connect(lfoDepth).connect(filter.frequency);
  lfo.start();

  chordIndex = 0;
  timer = window.setInterval(() => advance(c), 12000);
  master.gain.setTargetAtTime(targetGain(), c.currentTime, 1.8);
}

export const isMusicOn = () => enabled;
export const getMusicVolume = () => volume;

export function setMusicOn(on: boolean) {
  enabled = on;
  localStorage.setItem(ON_KEY, on ? 'on' : 'off');
  if (on) startMusic();
  else stopMusic();
}

export function setMusicVolume(v: number) {
  volume = clamp(v);
  localStorage.setItem(VOL_KEY, String(volume));
  if (ctx && master) master.gain.setTargetAtTime(targetGain(), ctx.currentTime, 0.25);
}

export function startMusic() {
  if (!enabled) return;
  if (started) {
    if (ctx?.state === 'suspended') armResume(ctx);
    return;
  }
  const c = getAudioContext();
  if (!c) return;
  ctx = c;
  started = true;
  build(c);
  armResume(c);
}

export function stopMusic() {
  if (!started || !ctx) return;
  const c = ctx;
  const oldVoices = voices;
  const oldLfo = lfo;
  const oldTimer = timer;
  const oldMaster = master;
  const oldFilter = filter;

  started = false;
  voices = [];
  lfo = null;
  timer = null;
  master = null;
  filter = null;
  gestureArmed = false;
  if (oldTimer !== null) window.clearInterval(oldTimer);

  if (oldMaster) {
    oldMaster.gain.cancelScheduledValues(c.currentTime);
    oldMaster.gain.setTargetAtTime(0, c.currentTime, 0.35);
  }

  window.setTimeout(() => {
    oldVoices.forEach(osc => { try { osc.stop(); } catch { /* already stopped */ } });
    try { oldLfo?.stop(); } catch { /* already stopped */ }
    try { oldMaster?.disconnect(); } catch { /* ignore */ }
    try { oldFilter?.disconnect(); } catch { /* ignore */ }
  }, 1400);
}
