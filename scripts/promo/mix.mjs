// Mix narration (per-line OR single full wav) + synthesized music bed -> public/trivia-promo/promo-*.mp4 + thumbs
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const dir = path.dirname(new URL(import.meta.url).pathname);
const OUT = path.join(dir, 'out');
const DEST = path.resolve(dir, '../../public/trivia-promo');
const lines = JSON.parse(fs.readFileSync(path.join(OUT, 'vo/lines.json'), 'utf8'));

const META = {
  ng_ranks: { dur: 24, name: 'promo-ng-ranks', thumbAt: '9.8' },
  ng_duel:  { dur: 24, name: 'promo-ng-duel',  thumbAt: '4.8' },
  ng_how:   { dur: 19, name: 'promo-ng-how',   thumbAt: '6.2' },
  gl_ranks: { dur: 24, name: 'promo-global-ranks', thumbAt: '14.5' },
  gl_duel:  { dur: 24, name: 'promo-global-duel',  thumbAt: '4.8' },
  gl_how:   { dur: 19, name: 'promo-global-how',   thumbAt: '12.5' },
};

const probe = f => +execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', f]).toString();

function music(id, dur) {
  const f = path.join(OUT, `${id}_music.wav`);
  const bpm = id.startsWith('gl_') ? 116 : 112;
  const beat = 60 / bpm;
  const chords = [[220, 277.18, 329.63], [196, 246.94, 293.66], [174.61, 220, 261.63], [196, 246.94, 329.63]];
  const bar = beat * 4;
  const pad = chords.map((c, i) => c.map(fr => `(between(mod(t,${bar * 4}),${bar * i},${bar * (i + 1)})*sin(2*PI*${fr}*t)*(0.6+0.4*sin(2*PI*0.5*t)))`).join('+')).join('+');
  const kick = `0.9*exp(-mod(t,${beat})*18)*sin(2*PI*(48+90*exp(-mod(t,${beat})*30))*mod(t,${beat}))`;
  const shaker = `0.12*exp(-mod(t+${beat / 2},${beat})*40)*(random(0)*2-1)`;
  const expr = `0.045*(${pad})+0.32*(${kick})+${shaker}`;
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'lavfi', '-i', `aevalsrc='${expr}':s=48000:d=${dur}`,
    '-af', `lowpass=f=5200,afade=t=in:d=0.8,afade=t=out:st=${dur - 1.6}:d=1.6,aecho=0.6:0.3:60:0.25`, '-ac', '2', f]);
  return f;
}

fs.mkdirSync(DEST, { recursive: true });
for (const [id, cfg] of Object.entries(META)) {
  const silent = path.join(OUT, `${id}_silent.mp4`);
  if (!fs.existsSync(silent)) { console.log('skip (no render)', id); continue; }
  const dur = cfg.dur;
  const vo = lines[id] || [];
  const allPerLine = vo.length > 0 && vo.every((_, i) => fs.existsSync(path.join(OUT, `vo/${id}_${i}.wav`)));
  const fullWav = path.join(OUT, `vo/${id}_full.wav`);

  const inputs = [], filters = [];
  let prevEnd = 0;

  if (allPerLine) {
    vo.forEach(([at], i) => {
      const wav = path.join(OUT, `vo/${id}_${i}.wav`);
      const len = probe(wav);
      const start = Math.max(at, prevEnd + 0.12);
      const limit = (vo[i + 1] ? vo[i + 1][0] + 0.35 : dur - 0.4) - start;
      const tempo = Math.min(1.15, Math.max(1, len / Math.max(0.5, limit)));
      prevEnd = start + len / tempo;
      inputs.push('-i', wav);
      filters.push(`[${i + 2}:a]atempo=${tempo.toFixed(3)},adelay=${Math.round(start * 1000)}|${Math.round(start * 1000)},aformat=channel_layouts=stereo[v${i}]`);
    });
    const vmix = vo.map((_, i) => `[v${i}]`).join('');
    filters.push(`${vmix}amix=inputs=${vo.length}:normalize=0,acompressor=threshold=-18dB:ratio=3,volume=1.6,asplit=2[voice][vsc]`);
  } else if (fs.existsSync(fullWav)) {
    const len = probe(fullWav);
    const start = 0.35;
    const targetLen = dur - 0.8;
    const tempo = Math.min(1.18, Math.max(0.92, len / Math.max(4, targetLen)));
    prevEnd = start + len / tempo;
    inputs.push('-i', fullWav);
    filters.push(`[2:a]atempo=${tempo.toFixed(3)},adelay=${Math.round(start * 1000)}|${Math.round(start * 1000)},aformat=channel_layouts=stereo,acompressor=threshold=-18dB:ratio=3,volume=1.6,asplit=2[voice][vsc]`);
  } else {
    console.log('skip (no vo yet)', id);
    continue;
  }

  const totalDur = Math.max(dur, Math.ceil((prevEnd + 0.7) * 10) / 10);
  const padSec = Math.max(0, totalDur - dur);
  filters.push(`[1:a]volume=0.55[bed]`);
  filters.push(`[bed][vsc]sidechaincompress=threshold=0.05:ratio=6:attack=20:release=400[duck]`);
  filters.push(`[duck][voice]amix=inputs=2:normalize=0,loudnorm=I=-15:TP=-1.5:LRA=9[aout]`);
  if (padSec > 0.05) filters.push(`[0:v]tpad=stop_mode=clone:stop_duration=${padSec.toFixed(2)}[vout]`);

  const dest = path.join(DEST, `${cfg.name}.mp4`);
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', silent, '-i', music(id, totalDur), ...inputs,
    '-filter_complex', filters.join(';'),
    '-map', padSec > 0.05 ? '[vout]' : '0:v', '-map', '[aout]',
    '-c:v', 'libx264', '-preset', 'medium', '-crf', '23', '-pix_fmt', 'yuv420p',
    '-c:a', 'aac', '-b:a', '160k', '-ar', '48000', '-t', totalDur.toFixed(2), '-movflags', '+faststart', dest]);

  const thumb = path.join(DEST, `${cfg.name}-thumb.jpg`);
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-ss', cfg.thumbAt, '-i', dest, '-vframes', '1', '-q:v', '3', '-vf', 'scale=540:-1', thumb]);
  console.log('wrote', dest, `${totalDur.toFixed(1)}s`, (fs.statSync(dest).size / 1e6).toFixed(2) + ' MB');
}
