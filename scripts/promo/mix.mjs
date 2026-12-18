// Mix narration + synthesized music bed onto silent renders -> public/trivia-promo/promo-<id>.mp4
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const dir = path.dirname(new URL(import.meta.url).pathname);
const OUT = path.join(dir, 'out');
const DEST = path.resolve(dir, '../../public/trivia-promo');
const lines = JSON.parse(fs.readFileSync(path.join(OUT, 'vo/lines.json'), 'utf8'));
const DUR = { airtime: 22, duel: 22, how: 16 };
const NAME = { airtime: 'promo-airtime', duel: 'promo-duel', how: 'promo-how' };
const probe = f => +execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', f]).toString();

// Music bed: warm chord pad + soft four-on-the-floor kick + offbeat shaker (Afro-pop-ish, 112 BPM)
function music(id, dur) {
  const f = path.join(OUT, `${id}_music.wav`);
  const bpm = 112, beat = 60 / bpm;
  const chords = [[220, 277.18, 329.63], [196, 246.94, 293.66], [174.61, 220, 261.63], [196, 246.94, 329.63]]; // A, G, F, G-ish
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
for (const id of Object.keys(DUR)) {
  const silent = path.join(OUT, `${id}_silent.mp4`);
  if (!fs.existsSync(silent)) { console.log('skip (no render)', id); continue; }
  const dur = DUR[id];
  const vo = lines[id];
  const inputs = [], filters = [];
  let prevEnd = 0;
  vo.forEach(([at], i) => {
    const wav = path.join(OUT, `vo/${id}_${i}.wav`);
    const len = probe(wav);
    const start = Math.max(at, prevEnd + 0.12);
    const limit = (vo[i + 1] ? vo[i + 1][0] + 0.35 : dur - 0.4) - start;
    const tempo = Math.min(1.15, Math.max(1, len / Math.max(0.5, limit)));
    prevEnd = start + len / tempo;
    inputs.push('-i', wav);
    filters.push(`[${i + 2}:a]atempo=${tempo.toFixed(3)},adelay=${Math.round(start * 1000)}|${Math.round(start * 1000)},aformat=channel_layouts=stereo[v${i}]`);
    console.log(`${id}_${i} start ${start.toFixed(2)} len ${len.toFixed(2)} tempo ${tempo.toFixed(2)} end ${prevEnd.toFixed(2)}`);
  });
  const totalDur = Math.max(dur, Math.ceil((prevEnd + 0.7) * 10) / 10);
  const padSec = Math.max(0, totalDur - dur);
  const vmix = vo.map((_, i) => `[v${i}]`).join('');
  filters.push(`${vmix}amix=inputs=${vo.length}:normalize=0,acompressor=threshold=-18dB:ratio=3,volume=1.6,asplit=2[voice][vsc]`);
  filters.push(`[1:a]volume=0.55[bed]`);
  filters.push(`[bed][vsc]sidechaincompress=threshold=0.05:ratio=6:attack=20:release=400[duck]`);
  filters.push(`[duck][voice]amix=inputs=2:normalize=0,loudnorm=I=-15:TP=-1.5:LRA=9[aout]`);
  if (padSec > 0.05) filters.push(`[0:v]tpad=stop_mode=clone:stop_duration=${padSec.toFixed(2)}[vout]`);
  const dest = path.join(DEST, `${NAME[id]}.mp4`);
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', silent, '-i', music(id, totalDur), ...inputs,
    '-filter_complex', filters.join(';'),
    '-map', padSec > 0.05 ? '[vout]' : '0:v', '-map', '[aout]',
    '-c:v', 'libx264', '-preset', 'medium', '-crf', '23', '-pix_fmt', 'yuv420p',
    '-c:a', 'aac', '-b:a', '160k', '-ar', '48000', '-t', totalDur.toFixed(2), '-movflags', '+faststart', dest]);
  console.log('wrote', dest, `${totalDur.toFixed(1)}s`, (fs.statSync(dest).size / 1e6).toFixed(2) + ' MB');
}
