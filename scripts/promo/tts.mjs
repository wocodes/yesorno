// Generate per-line narration with Gemini TTS -> scripts/promo/out/vo/<video>_<i>.wav
// Usage: node tts.mjs   (reads key from ~/.3via_gemini_key, never committed)
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const KEY = fs.readFileSync(path.join(os.homedir(), '.3via_gemini_key'), 'utf8').trim();
const MODEL = process.env.TTS_MODEL || 'gemini-2.5-flash-preview-tts';
const VOICE = process.env.TTS_VOICE || 'Puck';
const html = fs.readFileSync(new URL('./promo.html', import.meta.url), 'utf8');
const OUT = new URL('./out/vo/', import.meta.url).pathname;
fs.mkdirSync(OUT, { recursive: true });

// Pull the vo arrays out of promo.html so script and video stay in sync
const videos = {};
for (const m of html.matchAll(/^\s{2}(\w+): \{[\s\S]*?vo: \[([\s\S]*?)\n\s*\],/gm)) {
  videos[m[1]] = [...m[2].matchAll(/\[([\d.]+), '((?:[^'\\]|\\.)*)'\]/g)].map(x => [+x[1], x[2]]);
}

const STYLE = 'Read this like an upbeat, warm, charismatic Nigerian radio host hyping a fun trivia game: natural, conversational, smiling, energetic but not shouty. Say only the line:';

async function tts(text) {
  for (let attempt = 0; attempt < 4; attempt++) {
    const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent?key=${KEY}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ parts: [{ text: `${STYLE}\n${text}` }] }],
        generationConfig: { responseModalities: ['AUDIO'], speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: VOICE } } } },
      }),
    });
    const j = await res.json();
    const b64 = j?.candidates?.[0]?.content?.parts?.find(p => p.inlineData)?.inlineData?.data;
    if (b64) return Buffer.from(b64, 'base64');
    console.warn('retry', res.status, JSON.stringify(j).slice(0, 300));
    await new Promise(r => setTimeout(r, 30000));
  }
  throw new Error('TTS failed: ' + text);
}

for (const [id, lines] of Object.entries(videos)) {
  for (let i = 0; i < lines.length; i++) {
    const wav = path.join(OUT, `${id}_${i}.wav`);
    if (fs.existsSync(wav) && !process.env.FORCE) continue;
    const pcm = await tts(lines[i][1]);
    await new Promise(r => setTimeout(r, +(process.env.TTS_GAP_MS || 21000)));
    const raw = wav.replace('.wav', '.pcm');
    fs.writeFileSync(raw, pcm);
    // 24kHz s16le mono -> trimmed 48k wav
    execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-f', 's16le', '-ar', '24000', '-ac', '1', '-i', raw,
      '-af', 'silenceremove=start_periods=1:start_threshold=-45dB,areverse,silenceremove=start_periods=1:start_threshold=-45dB,areverse',
      '-ar', '48000', wav]);
    fs.unlinkSync(raw);
    const dur = execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', wav]).toString().trim();
    console.log(`${id}_${i}  ${(+dur).toFixed(2)}s  "${lines[i][1]}"`);
  }
}
fs.writeFileSync(path.join(OUT, 'lines.json'), JSON.stringify(videos, null, 2));
