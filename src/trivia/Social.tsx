import { useEffect, useState } from 'react';
import { Sheet, api } from './TriviaApp';
import type { TUser } from './TriviaApp';

const SITE = 'https://yesorno.chillon.top/trivia/';
export const inviteLink = (u: TUser) => `${SITE}?ref=${u.refCode}`;

interface Leader { name: string; avatar: string; best_level: number; total_correct?: number; score?: number }

function useCountdown(endsAt?: number) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 30000); return () => clearInterval(t); }, []);
  if (!endsAt) return '';
  const ms = Math.max(0, endsAt * 1000 - now);
  const d = Math.floor(ms / 86400000), h = Math.floor((ms % 86400000) / 3600000), m = Math.floor((ms % 3600000) / 60000);
  return d > 0 ? `${d}d ${h}h` : `${h}h ${m}m`;
}

export function LeaderboardSheet({ onClose }: { onClose: () => void }) {
  const [period, setPeriod] = useState<'week' | 'all'>('week');
  const [rows, setRows] = useState<Leader[]>([]);
  const [prizes, setPrizes] = useState<number[]>([]);
  const [endsAt, setEndsAt] = useState<number | undefined>();
  const [loading, setLoading] = useState(true);
  const left = useCountdown(endsAt);

  useEffect(() => {
    setLoading(true);
    api<{ leaders: Leader[]; prizes?: number[]; endsAt?: number }>(`leaderboard&period=${period}`)
      .then(r => { setRows(r.leaders); setPrizes(r.prizes || []); setEndsAt(r.endsAt); })
      .catch(() => setRows([])).finally(() => setLoading(false));
  }, [period]);

  return (
    <Sheet title="Leaderboard" onClose={onClose}>
      <div className="grid grid-cols-2 gap-2 mb-3">
        {(['week', 'all'] as const).map(p => (
          <button key={p} onClick={() => setPeriod(p)} className={`min-h-[44px] rounded-xl text-sm font-bold ${period === p ? 'bg-amber-400 text-slate-900' : 'bg-white/10'}`}>{p === 'week' ? 'This week' : 'All time'}</button>
        ))}
      </div>
      {period === 'week' && prizes.length > 0 && (
        <p className="text-xs text-amber-300 mb-2">🎁 Top {prizes.length} win airtime: {prizes.map((p, i) => `${['🥇', '🥈', '🥉'][i] || i + 1}₦${p}`).join('  ')} · resets in {left}</p>
      )}
      {loading && <p className="text-white/50 text-sm">Loading…</p>}
      {!loading && rows.length === 0 && <p className="text-white/60">No players yet. Be the first!</p>}
      {rows.map((l, i) => (
        <div key={i} className="flex items-center gap-3 py-2 border-b border-white/10">
          <span className="w-6 text-white/50">{['🥇', '🥈', '🥉'][i] || i + 1}</span>
          <img src={l.avatar} alt="" className="w-8 h-8 rounded-full bg-white/10" />
          <span className="flex-1 truncate">{l.name}</span>
          <span className="font-bold text-amber-400">{period === 'week' ? `🪙${l.score}` : `L${l.best_level}`}</span>
        </div>
      ))}
    </Sheet>
  );
}

export async function shareText(text: string, url: string, file?: File) {
  try {
    const nav = navigator as Navigator & { canShare?: (d: ShareData) => boolean };
    if (file && nav.canShare?.({ files: [file] })) { await nav.share({ files: [file], text: `${text}\n${url}` }); return 'shared'; }
    if (nav.share) { await nav.share({ text, url }); return 'shared'; }
  } catch { return 'cancelled'; }
  try { await navigator.clipboard.writeText(`${text}\n${url}`); return 'copied'; } catch { /* fall through */ }
  window.open(`https://wa.me/?text=${encodeURIComponent(`${text}\n${url}`)}`, '_blank');
  return 'whatsapp';
}

export function InviteSheet({ user, onClose, flash }: { user: TUser; onClose: () => void; flash: (m: string) => void }) {
  const link = inviteLink(user);
  const msg = `🧠 Join me on 3Via, Nigeria's trivia game. Answer questions, earn coins, win airtime! Sign up with my link and we both get 100 coins.`;
  const share = async () => { const r = await shareText(msg, link); if (r === 'copied') flash('Invite copied!'); };
  const copy = async () => { try { await navigator.clipboard.writeText(link); flash('Link copied!'); } catch { flash(link); } };
  return (
    <Sheet title="Invite friends" onClose={onClose}>
      <p className="text-sm text-white/70">You and your friend each get <b className="text-amber-300">🪙100</b> once they answer {3} questions correctly. Up to 20 friends a day.</p>
      <div className="mt-4 grid grid-cols-2 gap-3 text-center">
        <div className="rounded-2xl bg-white/10 py-3"><div className="text-2xl font-black">{user.referrals}</div><div className="text-xs text-white/50">Friends joined</div></div>
        <div className="rounded-2xl bg-white/10 py-3"><div className="text-2xl font-black">🪙{user.referralCoins}</div><div className="text-xs text-white/50">Earned</div></div>
      </div>
      <div className="mt-4 rounded-xl bg-black/30 px-3 py-3 text-xs break-all text-white/80">{link}</div>
      <div className="mt-3 grid gap-3">
        <button onClick={share} className="min-h-[52px] rounded-2xl bg-amber-400 text-slate-900 font-black">Share invite</button>
        <button onClick={copy} className="min-h-[48px] rounded-2xl bg-white/10 font-bold text-sm">Copy link</button>
      </div>
    </Sheet>
  );
}

/** Draws a 1080x1080 result card and shares it (falls back to text + link). */
export async function shareScore(user: TUser, level: number, flash: (m: string) => void, champion = false) {
  const c = document.createElement('canvas'); c.width = 1080; c.height = 1080;
  const g = c.getContext('2d')!;
  const bg = g.createLinearGradient(0, 0, 1080, 1080); bg.addColorStop(0, '#1e1b4b'); bg.addColorStop(0.5, '#4c1d95'); bg.addColorStop(1, '#831843');
  g.fillStyle = bg; g.fillRect(0, 0, 1080, 1080);
  g.fillStyle = 'rgba(251,191,36,.15)'; g.beginPath(); g.arc(900, 180, 300, 0, 7); g.fill();
  g.fillStyle = 'rgba(52,211,153,.12)'; g.beginPath(); g.arc(150, 950, 280, 0, 7); g.fill();
  g.textAlign = 'center'; g.fillStyle = '#fbbf24'; g.font = '900 120px system-ui, sans-serif'; g.fillText('3Via', 540, 190);
  g.fillStyle = '#fff'; g.font = '700 44px system-ui, sans-serif'; g.fillText(champion ? '🏆 CHAMPION' : `${user.name.split(' ')[0]} reached`, 540, 330);
  g.font = '900 360px system-ui, sans-serif'; g.fillStyle = '#fbbf24'; g.fillText(champion ? '15' : String(level), 540, 650);
  g.fillStyle = '#fff'; g.font = '800 64px system-ui, sans-serif'; g.fillText(`LEVEL ${champion ? '15/15' : `${level} of 15`}`, 540, 760);
  g.fillStyle = 'rgba(255,255,255,.8)'; g.font = '600 46px system-ui, sans-serif'; g.fillText('Can you beat me? 🔥', 540, 860);
  g.fillStyle = 'rgba(255,255,255,.55)'; g.font = '500 34px system-ui, sans-serif'; g.fillText('yesorno.chillon.top/trivia', 540, 990);
  const blob: Blob | null = await new Promise(r => c.toBlob(r, 'image/png'));
  const file = blob ? new File([blob], '3via-score.png', { type: 'image/png' }) : undefined;
  const r = await shareText(`I reached Level ${champion ? '15 and became a 3Via champion' : level} on 3Via! 🧠🔥 Can you beat me? Join with my link and we both get 100 coins.`, inviteLink(user), file);
  if (r === 'copied') flash('Score copied, paste it anywhere!');
}
