// Generate narration with Gemini TTS -> scripts/promo/out/vo/
// Smart quota mode:
// - If all per-line wavs exist -> skip
// - If only 1-2 per-line wavs are missing (e.g. updated outro line) -> generate ONLY those missing lines
// - Otherwise -> generate 1 single full-script wav (<id>_full.wav) per video
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const KEY = fs.readFileSync(path.join(os.homedir(), '.3via_gemini_key'), 'utf8').trim();
const MODEL = process.env.TTS_MODEL || 'gemini-2.5-flash-preview-tts';
const html = fs.readFileSync(new URL('./promo.html', import.meta.url), 'utf8');
const OUT = new URL('./out/vo/', import.meta.url).pathname;
fs.mkdirSync(OUT, { recursive: true });

const videos = {};
for (const m of html.matchAll(/^\s{2}(\w+): \{[\s\S]*?vo: \[([\s\S]*?)\n\s*\],/gm)) {
  videos[m[1]] = [...m[2].matchAll(/\[([\d.]+), '((?:[^'\\]|\\.)*)'\]/g)].map(x => [+x[1], x[2]]);
}
fs.writeFileSync(path.join(OUT, 'lines.json'), JSON.stringify(videos, null, 2));

const STYLE_NG = 'Read this like an upbeat, warm, charismatic Nigerian radio host hyping a fun trivia game: natural, conversational, smiling, energetic, with brief natural pauses between sentences. Say only the script:';
const STYLE_GL = 'Read this like an upbeat, warm, charismatic international game-show host hyping a global trivia app: crisp, natural, smiling, energetic, with brief natural pauses between sentences. Say only the script:';

async function tts(text, isGlobal) {
  const style = isGlobal ? STYLE_GL : STYLE_NG;
  const voice = isGlobal ? (process.env.TTS_VOICE_GL || 'Zephyr') : (process.env.TTS_VOICE_NG || 'Puck');
  for (let attempt = 0; attempt < 4; attempt++) {
    const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent?key=${KEY}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ parts: [{ text: `${style}\n${text}` }] }],
        generationConfig: { responseModalities: ['AUDIO'], speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: voice } } } },
      }),
    });
    const j = await res.json();
    const b64 = j?.candidates?.[0]?.content?.parts?.find(p => p.inlineData)?.inlineData?.data;
    if (b64) return Buffer.from(b64, 'base64');
    console.warn('retry', res.status, JSON.stringify(j).slice(0, 260));
    await new Promise(r => setTimeout(r, 25000));
  }
  throw new Error('TTS failed: ' + text.slice(0, 80));
}

function saveWav(pcm, wavPath) {
  const raw = wavPath.replace('.wav', '.pcm');
  fs.writeFileSync(raw, pcm);
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-f', 's16le', '-ar', '24000', '-ac', '1', '-i', raw,
    '-af', 'silenceremove=start_periods=1:start_threshold=-45dB,areverse,silenceremove=start_periods=1:start_threshold=-45dB,areverse',
    '-ar', '48000', wavPath]);
  fs.unlinkSync(raw);
  return +execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', wavPath]).toString().trim();
}

const filterIds = process.argv.slice(2);
for (const [id, lines] of Object.entries(videos)) {
  if (filterIds.length && !filterIds.includes(id)) continue;
  const missingIdx = lines.map((_, i) => i).filter(i => !fs.existsSync(path.join(OUT, `${id}_${i}.wav`)));
  const fullWav = path.join(OUT, `${id}_full.wav`);
  if ((missingIdx.length === 0 || fs.existsSync(fullWav)) && !process.env.FORCE) {
    console.log(`${id} already complete, skipping`);
    continue;
  }
  const isGlobal = id.startsWith('gl_');
  if (missingIdx.length <= 2 && missingIdx.length < lines.length && !process.env.FORCE) {
    for (const i of missingIdx) {
      const wav = path.join(OUT, `${id}_${i}.wav`);
      const pcm = await tts(lines[i][1], isGlobal);
      const dur = saveWav(pcm, wav);
      console.log(`${id}_${i} (${isGlobal ? 'GL' : 'NG'})  ${dur.toFixed(2)}s`);
      await new Promise(r => setTimeout(r, +(process.env.TTS_GAP_MS || 21000)));
    }
  } else {
    const script = lines.map(l => l[1]).join('  ');
    const pcm = await tts(script, isGlobal);
    const dur = saveWav(pcm, fullWav);
    console.log(`${id}_full (${isGlobal ? 'GL' : 'NG'})  ${dur.toFixed(2)}s`);
    await new Promise(r => setTimeout(r, +(process.env.TTS_GAP_MS || 21000)));
  }
}
