// 3VIA Natural Voice Engine:
// 1) Pre-rendered Premium neural Host reaction MP3 clips (/trivia-voice/*.mp3) — 0ms latency, zero API cost.
// 2) Natural-voice Question & Explanation reader (Web Speech API) with auto-selection of best device voice.

const VOICE_KEY = '3via_voice';
const READ_KEY = '3via_read_aloud';

let hostEnabled = localStorage.getItem(VOICE_KEY) !== 'off';
let readAloudEnabled = localStorage.getItem(READ_KEY) === 'on';
let activeAudio: HTMLAudioElement | null = null;
const audioCache = new Map<string, HTMLAudioElement>();

export type HostClip =
  | 'sharp'
  | 'spot_on'
  | 'correct'
  | 'sabi'
  | 'no_dulling'
  | 'smooth'
  | 'e_choke'
  | 'unstoppable'
  | 'so_close'
  | 'times_up'
  | 'five_sec'
  | 'fifty'
  | 'freeze'
  | 'skip'
  | 'stage_clear'
  | 'champion'
  | 'new_best'
  | 'airtime_ready'
  | 'duel_incoming'
  | 'duel_start'
  | 'duel_win'
  | 'duel_draw'
  | 'duel_opp_answered'
  | 'welcome';

export const isVoiceOn = () => hostEnabled;
export function setVoiceOn(on: boolean) {
  hostEnabled = on;
  try { localStorage.setItem(VOICE_KEY, on ? 'on' : 'off'); } catch { /* ignore */ }
  if (!on) stopHostClip();
  else speakHost('sharp');
}

export const isReadAloudOn = () => readAloudEnabled;
export function setReadAloudOn(on: boolean) {
  readAloudEnabled = on;
  try { localStorage.setItem(READ_KEY, on ? 'on' : 'off'); } catch { /* ignore */ }
  if (!on) stopReading();
}

export function stopHostClip() {
  if (activeAudio) {
    try { activeAudio.pause(); activeAudio.currentTime = 0; } catch { /* ignore */ }
    activeAudio = null;
  }
}

export function speakHost(clip: HostClip) {
  if (!hostEnabled) return;
  try {
    stopHostClip();
    let el = audioCache.get(clip);
    if (!el) {
      el = new Audio(`/trivia-voice/${clip}.mp3`);
      el.preload = 'auto';
      el.volume = 0.92;
      audioCache.set(clip, el);
    } else {
      el.currentTime = 0;
    }
    activeAudio = el;
    void el.play().catch(() => { /* autoplay blocked until gesture */ });
  } catch { /* ignore */ }
}

export function speakPraise(combo: number, level: number) {
  if (!hostEnabled) return;
  if (combo >= 5) {
    speakHost(level % 2 === 0 ? 'e_choke' : 'unstoppable');
  } else if (combo >= 3) {
    const list: HostClip[] = ['sabi', 'no_dulling', 'smooth'];
    speakHost(list[level % list.length]);
  } else {
    const list: HostClip[] = ['sharp', 'spot_on', 'correct'];
    speakHost(list[level % list.length]);
  }
}

// ---------- Question & Fact Aloud Reader ----------

function pickBestVoice(): SpeechSynthesisVoice | null {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return null;
  const voices = window.speechSynthesis.getVoices() || [];
  if (!voices.length) return null;
  const score = (v: SpeechSynthesisVoice) => {
    const lang = (v.lang || '').toLowerCase();
    const name = (v.name || '').toLowerCase();
    let s = 0;
    if (lang.startsWith('en-ng')) s += 50;
    else if (lang.startsWith('en-gb')) s += 30;
    else if (lang.startsWith('en-us')) s += 25;
    else if (lang.startsWith('en')) s += 15;
    else return -100;
    if (/premium|enhanced|natural|neural|google|samantha|daniel|jamie|oliver/.test(name)) s += 25;
    if (/compact|espeak|festival/.test(name)) s -= 20;
    return s;
  };
  return [...voices].sort((a, b) => score(b) - score(a))[0] || null;
}

export function stopReading() {
  try {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
  } catch { /* ignore */ }
}

export function speakTextAloud(text: string) {
  const clean = text.replace(/\s+/g, ' ').trim();
  if (!clean || typeof window === 'undefined' || !('speechSynthesis' in window)) return;
  try {
    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(clean);
    const v = pickBestVoice();
    if (v) u.voice = v;
    u.lang = v?.lang || 'en-GB';
    u.rate = 1.03;
    u.pitch = 1.0;
    window.speechSynthesis.speak(u);
  } catch { /* ignore */ }
}

export function stopAllVoice() {
  stopHostClip();
  stopReading();
}
