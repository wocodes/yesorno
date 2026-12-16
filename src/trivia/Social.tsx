import { useEffect, useState } from 'react';
import { Gift, Trophy } from 'lucide-react';
import { Sheet, api } from './TriviaApp';
import type { TUser } from './TriviaApp';
import { PlayerAvatar } from './Presence';
import { FriendButton } from './FriendButton';
import { PlayerProfileSheet, shortPlayerName } from './PlayerProfile';
import type { DuelTarget } from './Duel';
import { useUIV2 } from './motion';

const SITE = 'https://yesorno.chillon.top/trivia/';
export const inviteLink = (u: TUser) => `${SITE}?ref=${u.refCode}`;

interface Leader { id?: string; name: string; avatar?: string; best_level?: number; total_correct?: number; score?: number; players?: number; state?: string; online?: boolean; rank?: { title: string; badge: string }; friendStatus?: string }

function useCountdown(endsAt?: number) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 30000); return () => clearInterval(t); }, []);
  if (!endsAt) return '';
  const ms = Math.max(0, endsAt * 1000 - now);
  const d = Math.floor(ms / 86400000), h = Math.floor((ms % 86400000) / 3600000), m = Math.floor((ms % 3600000) / 60000);
  return d > 0 ? `${d}d ${h}h` : `${h}h ${m}m`;
}

export function LeaderboardSheet({ onClose, token, currentUserId, currentUserName, isV2, onPlay, flash, onChallenge }: {
  onClose: () => void;
  token?: string | null;
  currentUserId?: string;
  currentUserName?: string;
  isV2?: boolean;
  onPlay?: () => void;
  flash?: (m: string) => void;
  onChallenge?: (target: DuelTarget) => void;
}) {
  const v2 = useUIV2();
  const [period, setPeriod] = useState<'week' | 'all' | 'states'>('week');
  const [rows, setRows] = useState<Leader[]>([]);
  const [prizes, setPrizes] = useState<number[]>([]);
  const [endsAt, setEndsAt] = useState<number | undefined>();
  const [loading, setLoading] = useState(true);
  const [profileId, setProfileId] = useState<string | null>(null);
  const left = useCountdown(endsAt);

  useEffect(() => {
    let alive = true;
    setLoading(true);
    api<{ leaders: Leader[]; prizes?: number[]; endsAt?: number }>(`leaderboard&period=${period}`, { token })
      .then(r => { if (!alive) return; setRows(r.leaders); setPrizes(r.prizes || []); setEndsAt(r.endsAt); })
      .catch(() => { if (alive) setRows([]); })
      .finally(() => { if (alive) setLoading(false); });
    return () => { alive = false; };
  }, [period, token]);

  return (
    <Sheet title="Leaderboard" onClose={onClose}>
      <div className="grid grid-cols-3 gap-2 mb-3">
        {([['week', 'This week'], ['states', '🇳🇬 States'], ['all', 'All time']] as const).map(([p, label]) => (
          <button key={p} onClick={() => setPeriod(p)} className={`min-h-[42px] rounded-xl text-xs font-bold ${period === p ? 'bg-amber-400 text-slate-900' : 'bg-white/10'}`}>{label}</button>
        ))}
      </div>
      {period === 'week' && prizes.length > 0 && (
        <p className="text-xs text-amber-300 mb-2">🎁 Top {prizes.length} win airtime: {prizes.map((p, i) => `${['🥇', '🥈', '🥉'][i] || i + 1}₦${p.toLocaleString()}`).join('  ')} · resets in {left}</p>
      )}
      {loading && <p className="text-white/50 text-sm">Loading…</p>}
      {!loading && rows.length === 0 && <p className="text-white/60">No players yet. Be the first!</p>}
      {period === 'states' && <p className="text-xs text-white/60 mb-2">Weekly State Wars · resets in {left}</p>}
      {isV2 ? (
        <div className="grid gap-2">
          {rows.slice(0, 3).map((l, i) => (
            <div key={i} className={`flex items-center justify-between gap-2.5 px-3.5 py-3 rounded-[18px] bg-white/[0.06] border ${i === 0 ? 'border-[#FFC832]/40' : 'border-white/10'}`}>
              <div className="flex items-center gap-2.5 min-w-0 flex-1">
                <span className="text-base shrink-0">{['🥇', '🥈', '🥉'][i]}</span>
                {period !== 'states' && <PlayerAvatar src={l.avatar} name={l.name} online={l.online} className="w-9 h-9 shrink-0" />}
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1 min-w-0">
                    {period === 'states' ? (
                      <span className="font-bold text-sm truncate">{l.name}</span>
                    ) : (
                      <button type="button" onClick={() => l.id && setProfileId(l.id)} className="font-bold text-sm truncate text-left hover:text-[#FFC832] hover:underline">
                        {shortPlayerName(l.name)}{l.rank ? ` ${l.rank.badge}` : ''} <span className="text-[10px] text-white/30">›</span>
                      </button>
                    )}
                    {period !== 'states' && l.id && l.id !== currentUserId && (
                      <FriendButton token={token} userId={l.id} name={shortPlayerName(l.name)} status={l.friendStatus} flash={flash ?? (() => undefined)} />
                    )}
                    {onChallenge && token && l.id && l.id !== currentUserId && (
                      <button type="button" onClick={() => l.id && onChallenge({ id: l.id, name: shortPlayerName(l.name), avatar: l.avatar, online: l.online, bestLevel: l.best_level })} className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-fuchsia-500/20 text-xs text-fuchsia-200 hover:bg-fuchsia-500/30" title="Play against">⚔️</button>
                    )}
                  </div>
                  <div className="text-xs text-[#A69FC9] truncate">{period === 'states' ? `${l.players ?? 0} player${l.players === 1 ? '' : 's'}` : period === 'all' ? `${l.rank?.title || ''}${l.state ? ` · ${l.state}` : ''}` : `${(l.score ?? 0).toLocaleString()} coins`}</div>
                </div>
              </div>
              <span className="v2-font-disp font-extrabold text-[#FFC832] text-base shrink-0">{period === 'week' && prizes[i] ? `₦${prizes[i].toLocaleString()}` : period === 'all' ? `L${l.best_level}` : `🪙${(l.score ?? 0).toLocaleString()}`}</span>
            </div>
          ))}
          {rows.slice(3).map((l, i) => (
            <div key={i + 3} className="flex items-center justify-between gap-2 px-1.5 py-2 text-sm border-b border-white/10">
              <div className="flex items-center gap-2.5 min-w-0 flex-1">
                <span className="w-5 text-xs font-bold text-[#A69FC9] shrink-0">{i + 4}</span>
                {period !== 'states' && <PlayerAvatar src={l.avatar} name={l.name} online={l.online} className="w-7 h-7 shrink-0" />}
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1 min-w-0">
                    {period === 'states' ? (
                      <span className="truncate font-semibold">{l.name}</span>
                    ) : (
                      <button type="button" onClick={() => l.id && setProfileId(l.id)} className="truncate font-semibold text-left hover:text-[#FFC832] hover:underline">
                        {shortPlayerName(l.name)}{l.rank ? ` ${l.rank.badge}` : ''} <span className="text-[10px] text-white/30">›</span>
                      </button>
                    )}
                    {period !== 'states' && l.id && l.id !== currentUserId && (
                      <FriendButton token={token} userId={l.id} name={shortPlayerName(l.name)} status={l.friendStatus} flash={flash ?? (() => undefined)} />
                    )}
                    {onChallenge && token && l.id && l.id !== currentUserId && (
                      <button type="button" onClick={() => l.id && onChallenge({ id: l.id, name: shortPlayerName(l.name), avatar: l.avatar, online: l.online, bestLevel: l.best_level })} className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-fuchsia-500/20 text-xs text-fuchsia-200 hover:bg-fuchsia-500/30" title="Play against">⚔️</button>
                    )}
                  </div>
                </div>
              </div>
              <span className="text-xs font-bold text-[#A69FC9] shrink-0">{period === 'all' ? `L${l.best_level}` : (l.score ?? 0).toLocaleString()}</span>
            </div>
          ))}
          {(() => {
            if (!currentUserName || period === 'states') return null;
            const myIdx = rows.findIndex(r => r.id === currentUserId || r.name === currentUserName);
            const above = myIdx > 0 ? rows[myIdx - 1] : null;
            const me = myIdx >= 0 ? rows[myIdx] : null;
            const gap = above && me ? Math.max(1, (above.score ?? 0) - (me.score ?? 0) + 1) : null;
            return (
              <div className="mt-3">
                <div className="relative overflow-hidden p-4 rounded-[20px] bg-gradient-to-br from-[#FFD447] to-[#FFA62E] text-[#140E2E] shadow-lg shadow-amber-500/20">
                  <Trophy className="pointer-events-none absolute -right-3 -bottom-3 w-20 h-20 text-[#140E2E] opacity-[0.05] -rotate-12" strokeWidth={1.4} />
                  <div className="relative z-10 flex justify-between font-extrabold text-sm">
                    <span>{myIdx >= 0 ? `${myIdx + 1} · You` : 'You'}</span>
                    <span>{me ? (period === 'all' ? `L${me.best_level}` : (me.score ?? 0).toLocaleString()) : '—'}</span>
                  </div>
                  <div className="relative z-10 text-xs font-bold opacity-85 mt-1">
                    {gap && above && period === 'week' ? `${gap.toLocaleString()} more coins to pass ${above.name.split(' ')[0]}` : myIdx === 0 ? '👑 You are #1! Defend your lead.' : 'Play a run to climb higher!'}
                  </div>
                </div>
                {onPlay && <button onClick={onPlay} className="mt-2.5 w-full min-h-[48px] rounded-[16px] bg-gradient-to-r from-[#FFC832] to-[#FFA62E] text-[#140E2E] font-extrabold text-sm">Play to climb</button>}
              </div>
            );
          })()}
        </div>
      ) : rows.map((l, i) => (
        <div key={i} className="flex items-center gap-3 py-2 border-b border-white/10">
          <span className="w-6 text-white/50">{['🥇', '🥈', '🥉'][i] || i + 1}</span>
          {period !== 'states' && <PlayerAvatar src={l.avatar} name={l.name} online={l.online} className="w-8 h-8" />}
          <div className="flex-1 min-w-0">
            <div className="flex min-w-0 items-center gap-1">
              {period === 'states' ? (
                <span className="truncate font-semibold text-sm">{l.name}</span>
              ) : (
                <button
                  type="button"
                  onClick={() => l.id && setProfileId(l.id)}
                  className="min-w-0 truncate text-left font-semibold text-sm underline-offset-2 hover:text-amber-200 hover:underline focus-visible:text-amber-200 focus-visible:underline"
                  aria-label={`View ${shortPlayerName(l.name)}'s profile`}
                  title="View profile"
                >
                  {shortPlayerName(l.name)}{l.rank ? ` ${l.rank.badge}` : ''}
                  <span className="ml-0.5 text-[10px] text-white/25" aria-hidden="true">›</span>
                </button>
              )}
              {period !== 'states' && l.id && l.id !== currentUserId && (
                <FriendButton token={token} userId={l.id} name={shortPlayerName(l.name)} status={l.friendStatus} flash={flash ?? (() => undefined)} />
              )}
              {v2 && onChallenge && token && l.id && l.id !== currentUserId && (
                <button
                  type="button"
                  onClick={() => l.id && onChallenge({ id: l.id, name: shortPlayerName(l.name), avatar: l.avatar, online: l.online, bestLevel: l.best_level })}
                  className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-fuchsia-500/20 text-sm text-fuchsia-200 transition hover:bg-fuchsia-500/30 active:scale-95"
                  aria-label={`Play against ${shortPlayerName(l.name)}`}
                  title="Play against"
                >
                  ⚔️
                </button>
              )}
            </div>
            {period === 'states' ? <div className="text-[11px] text-white/50">{l.players} player{l.players === 1 ? '' : 's'}</div> : (
              <div className="text-[11px] text-white/50 truncate">{l.rank?.title}{l.state ? ` · ${l.state}` : ''}</div>
            )}
          </div>
          <span className="shrink-0 font-bold text-amber-400 text-sm">{period === 'all' ? `L${l.best_level}` : `🪙${l.score}`}</span>
        </div>
      ))}
      {profileId && (
        <PlayerProfileSheet
          userId={profileId}
          token={token}
          onClose={() => setProfileId(null)}
          flash={flash}
        />
      )}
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

export function InviteSheet({ user, isV2, onClose, flash }: { user: TUser; isV2?: boolean; onClose: () => void; flash: (m: string) => void }) {
  const link = inviteLink(user);
  const msg = `🧠 Join me on 3VIA, Nigeria's trivia game. Answer questions, earn coins, win airtime! Sign up with my link and we both get 100 coins.`;
  const share = async () => { const r = await shareText(msg, link); if (r === 'copied') flash('Invite copied!'); };
  const copy = async () => { try { await navigator.clipboard.writeText(link); flash('Link copied!'); } catch { flash(link); } };
  const waMsg = `I dey play 3VIA and winning airtime. You fit beat me? ${link}`;
  if (isV2) {
    return (
      <Sheet title="Invite friends" onClose={onClose}>
        <div className="relative overflow-hidden p-5 rounded-[22px] bg-gradient-to-br from-[#FFD447] via-[#FFB82E] to-[#FF9F38] text-[#140E2E] shadow-lg shadow-amber-500/20">
          <Gift className="pointer-events-none absolute -right-4 -bottom-4 w-28 h-28 text-[#140E2E] opacity-[0.05] -rotate-12" strokeWidth={1.4} />
          <div className="v2-font-disp text-2xl font-extrabold leading-tight">You get 100 coins.<br />So does your friend.</div>
          <p className="mt-2 text-xs font-bold opacity-85">Paid when they answer 3 questions correctly.</p>
        </div>
        <div className="mt-3 grid grid-cols-2 gap-2.5">
          <div className="rounded-[18px] bg-white/[0.06] border border-white/10 p-3.5"><div className="v2-font-disp text-2xl font-extrabold">{user.referrals}</div><div className="text-xs text-[#A69FC9]">Friends joined</div></div>
          <div className="rounded-[18px] bg-white/[0.06] border border-white/10 p-3.5"><div className="v2-font-disp text-2xl font-extrabold">{user.referralCoins.toLocaleString()}</div><div className="text-xs text-[#A69FC9]">Coins earned</div></div>
        </div>
        <div className="mt-3 rounded-[18px] bg-white/[0.06] border border-white/10 p-4">
          <div className="text-[11px] font-bold text-[#A69FC9] mb-1">Your message</div>
          <div className="text-sm font-bold leading-snug">I dey play 3VIA and winning airtime. You fit beat me?</div>
          <div className="mt-2 text-xs font-semibold text-[#2EE6A6] break-all">{link}</div>
        </div>
        <p className="mt-2 text-[11px] text-[#A69FC9]">Up to 20 friends a day.</p>
        <div className="mt-4 grid gap-2.5">
          <button onClick={() => window.open(`https://wa.me/?text=${encodeURIComponent(waMsg)}`, '_blank')} className="min-h-[50px] rounded-[16px] bg-gradient-to-r from-[#FFC832] to-[#FFA62E] text-[#140E2E] font-extrabold text-sm">Share on WhatsApp</button>
          <button onClick={copy} className="min-h-[48px] rounded-[16px] bg-white/[0.06] border border-white/15 font-bold text-sm">Copy link</button>
        </div>
      </Sheet>
    );
  }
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
  g.textAlign = 'center'; g.fillStyle = '#fbbf24'; g.font = '900 120px system-ui, sans-serif'; g.fillText('3VIA', 540, 190);
  g.fillStyle = '#fff'; g.font = '700 44px system-ui, sans-serif'; g.fillText(champion ? '🏆 CHAMPION' : `${user.name.split(' ')[0]} reached`, 540, 330);
  g.font = '900 360px system-ui, sans-serif'; g.fillStyle = '#fbbf24'; g.fillText(champion ? '15' : String(level), 540, 650);
  g.fillStyle = '#fff'; g.font = '800 64px system-ui, sans-serif'; g.fillText(`LEVEL ${champion ? '15/15' : `${level} of 15`}`, 540, 760);
  g.fillStyle = 'rgba(255,255,255,.8)'; g.font = '600 46px system-ui, sans-serif'; g.fillText('Can you beat me? 🔥', 540, 860);
  g.fillStyle = 'rgba(255,255,255,.55)'; g.font = '500 34px system-ui, sans-serif'; g.fillText('yesorno.chillon.top/trivia', 540, 990);
  const blob: Blob | null = await new Promise(r => c.toBlob(r, 'image/png'));
  const file = blob ? new File([blob], '3VIA-score.png', { type: 'image/png' }) : undefined;
  const r = await shareText(`I reached Level ${champion ? '15 and became a 3VIA champion' : level} on 3VIA! 🧠🔥 Can you beat me? Join with my link and we both get 100 coins.`, inviteLink(user), file);
  if (r === 'copied') flash('Score copied, paste it anywhere!');
}

// ---------- Answer / question share cards ----------
export interface AnswerShareData {
  user: TUser;
  category: string;
  text: string;
  options: { text: string; removed?: boolean }[];
  correctIndex: number;
  picked: number | null;
  correct: boolean;
  timedOut?: boolean;
  explanation?: string;
  source?: string;
  sourceUrl?: string;
  context?: string;
}

function wrapText(g: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const words = String(text || '').split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let line = '';
  for (const word of words) {
    const test = line ? `${line} ${word}` : word;
    if (line && g.measureText(test).width > maxWidth) { lines.push(line); line = word; }
    else line = test;
  }
  if (line) lines.push(line);
  return lines.length ? lines : [''];
}

function clippedLines(g: CanvasRenderingContext2D, text: string, maxWidth: number, maxLines: number): string[] {
  const all = wrapText(g, text, maxWidth);
  if (all.length <= maxLines) return all;
  const out = all.slice(0, maxLines);
  let last = out[maxLines - 1];
  while (last.length > 1 && g.measureText(`${last}…`).width > maxWidth) last = last.slice(0, -1);
  out[maxLines - 1] = `${last.trimEnd()}…`;
  return out;
}

/** Creates a 1080x1700 learning card: question, answer reveal, explanation and source. */
export async function drawQuestionCard(data: AnswerShareData): Promise<Blob | null> {
  const W = 1080, H = 1700;
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d')!;
  const bg = g.createLinearGradient(0, 0, W, H); bg.addColorStop(0, '#0b0820'); bg.addColorStop(0.5, '#3b0764'); bg.addColorStop(1, '#7c2d12');
  g.fillStyle = bg; g.fillRect(0, 0, W, H);
  const blob = (x: number, y: number, r: number, col: string) => { const rg = g.createRadialGradient(x, y, 0, x, y, r); rg.addColorStop(0, col); rg.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = rg; g.fillRect(0, 0, W, H); };
  blob(920, 180, 550, 'rgba(251,191,36,.28)'); blob(80, 1500, 620, 'rgba(236,72,153,.24)'); blob(540, 850, 500, 'rgba(52,211,153,.10)');

  g.textAlign = 'left';
  g.fillStyle = '#fbbf24'; g.font = '900 76px system-ui, sans-serif'; g.fillText('3VIA', 80, 120);
  g.fillStyle = 'rgba(255,255,255,.55)'; g.font = '600 25px system-ui, sans-serif'; g.fillText("NIGERIA'S TRIVIA CHALLENGE", 80, 160);

  const badge = data.correct ? '✓ GOT IT RIGHT' : data.timedOut ? '⏰ TIME UP' : '✕ MISSED IT';
  g.textAlign = 'right'; g.font = '800 27px system-ui, sans-serif';
  g.fillStyle = data.correct ? '#6ee7b7' : data.timedOut ? '#fcd34d' : '#fca5a5'; g.fillText(badge, 1000, 118);

  g.font = '700 27px system-ui, sans-serif';
  const catText = clippedLines(g, `${data.category}${data.context ? ` · ${data.context}` : ''}`, 860, 1)[0];
  const cw = Math.min(900, g.measureText(catText).width + 56);
  rr(g, 80, 192, cw, 54, 27); g.fillStyle = 'rgba(255,255,255,.10)'; g.fill(); g.lineWidth = 2; g.strokeStyle = 'rgba(255,255,255,.18)'; g.stroke();
  g.textAlign = 'left'; g.fillStyle = '#fbbf24'; g.fillText(catText, 108, 228);

  g.fillStyle = '#fff'; g.font = '800 50px system-ui, sans-serif';
  const qLines = clippedLines(g, data.text, 920, 4);
  let y = 320;
  for (const line of qLines) { g.fillText(line, 80, y); y += 61; }
  y += 24;

  data.options.slice(0, 4).forEach((o, i) => {
    const isCorrect = i === data.correctIndex;
    const isPicked = i === data.picked && !isCorrect;
    const fill = isCorrect ? 'rgba(52,211,153,.22)' : isPicked ? 'rgba(248,113,113,.20)' : 'rgba(255,255,255,.06)';
    const stroke = isCorrect ? '#34d399' : isPicked ? '#f87171' : 'rgba(255,255,255,.16)';
    rr(g, 70, y, 940, 96, 28); g.fillStyle = fill; g.fill(); g.lineWidth = isCorrect || isPicked ? 3 : 2; g.strokeStyle = stroke; g.stroke();
    g.beginPath(); g.arc(122, y + 48, 25, 0, Math.PI * 2); g.fillStyle = isCorrect ? '#34d399' : isPicked ? '#f87171' : 'rgba(255,255,255,.12)'; g.fill();
    g.textAlign = 'center'; g.fillStyle = isCorrect || isPicked ? '#0b0820' : '#fff'; g.font = '900 24px system-ui, sans-serif'; g.fillText(String.fromCharCode(65 + i), 122, y + 57);
    g.textAlign = 'left'; g.fillStyle = isCorrect ? '#ecfdf5' : isPicked ? '#fef2f2' : 'rgba(255,255,255,.84)'; g.font = '600 30px system-ui, sans-serif';
    const optLines = clippedLines(g, o.text || '—', 730, 2);
    const startY = y + (optLines.length === 1 ? 57 : 38);
    optLines.forEach((line, li) => g.fillText(line, 170, startY + li * 35));
    if (isCorrect) { g.textAlign = 'right'; g.fillStyle = '#34d399'; g.font = '900 34px system-ui, sans-serif'; g.fillText('✓', 988, y + 60); }
    else if (isPicked) { g.textAlign = 'right'; g.fillStyle = '#f87171'; g.font = '900 34px system-ui, sans-serif'; g.fillText('✕', 988, y + 60); }
    y += 112;
  });

  const panelY = y + 30;
  const panelH = 330;
  rr(g, 70, panelY, 940, panelH, 34); g.fillStyle = 'rgba(255,255,255,.07)'; g.fill(); g.lineWidth = 2; g.strokeStyle = 'rgba(255,255,255,.14)'; g.stroke();
  g.textAlign = 'left'; g.fillStyle = '#fbbf24'; g.font = '800 24px system-ui, sans-serif'; g.fillText('WHY THIS IS THE ANSWER', 110, panelY + 50);
  g.fillStyle = 'rgba(255,255,255,.88)'; g.font = '500 29px system-ui, sans-serif';
  const why = clippedLines(g, data.explanation || 'The correct answer is highlighted above.', 860, 5);
  why.forEach((line, i) => g.fillText(line, 110, panelY + 96 + i * 38));
  if (data.source) {
    g.fillStyle = 'rgba(255,255,255,.42)'; g.font = '500 22px system-ui, sans-serif';
    const source = clippedLines(g, `Source: ${data.source}`, 850, 1)[0];
    g.fillText(source, 110, panelY + panelH - 28);
  }

  g.textAlign = 'center'; g.fillStyle = '#fff'; g.font = '800 34px system-ui, sans-serif'; g.fillText('Learn something new every day.', 540, 1570);
  rr(g, 290, 1602, 500, 62, 31); g.fillStyle = '#fbbf24'; g.fill();
  g.fillStyle = '#1e1b4b'; g.font = '800 27px system-ui, sans-serif'; g.fillText('yesorno.chillon.top/trivia', 540, 1643);
  return new Promise(r => c.toBlob(r, 'image/png'));
}

export function QuestionShareButton({ data, flash }: { data: AnswerShareData; flash: (m: string) => void }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} aria-label="Share this question" title="Share this question"
        className="grid h-9 w-9 place-items-center rounded-full bg-white/10 text-white/60 transition-colors hover:bg-white/20 hover:text-white">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M4 12v7a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-7" /><path d="M12 16V3" /><path d="m8 7 4-4 4 4" />
        </svg>
      </button>
      {open && <QuestionShareSheet data={data} onClose={() => setOpen(false)} flash={flash} />}
    </>
  );
}

function QuestionShareSheet({ data, onClose, flash }: { data: AnswerShareData; onClose: () => void; flash: (m: string) => void }) {
  const [blob, setBlob] = useState<Blob | null>(null);
  const [url, setUrl] = useState('');
  const cardKey = JSON.stringify(data);
  const link = inviteLink(data.user);
  const text = data.correct
    ? 'I got this 3VIA question right! 🧠 Can you? I just learned something new.'
    : data.timedOut
      ? 'This 3VIA question stumped me — can you get it? 🧠 I just learned something new.'
      : 'I missed this one on 3VIA — can you get it? 🧠 I just learned something new.';

  useEffect(() => {
    let u = '';
    setBlob(null); setUrl('');
    drawQuestionCard(data)
      .then(b => { if (b) { setBlob(b); u = URL.createObjectURL(b); setUrl(u); } else flash('Could not create the card'); })
      .catch(e => { console.error('Question card generation failed', e); flash('Could not create the card'); });
    return () => { if (u) URL.revokeObjectURL(u); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cardKey]);

  const file = blob ? new File([blob], '3VIA-question.png', { type: 'image/png' }) : undefined;
  const share = async () => { const r = await shareText(text, link, file); if (r === 'copied') flash('Text and link copied'); };
  const download = () => { if (!url) return; const a = document.createElement('a'); a.href = url; a.download = '3VIA-question.png'; a.click(); };
  const copyImage = async () => {
    try { await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob! })]); flash('Image copied'); return; }
    catch { /* try the text fallback below */ }
    try { await navigator.clipboard.writeText(`${text} ${link}`); flash('Image copy unsupported, link copied instead'); }
    catch { flash('Copy not supported in this browser'); }
  };
  const wa = () => window.open(`https://wa.me/?text=${encodeURIComponent(`${text} ${link}`)}`, '_blank');
  const fb = () => window.open(`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(link)}&quote=${encodeURIComponent(text)}`, '_blank');

  return (
    <Sheet title="Share & learn 🧠" onClose={onClose}>
      <div className="flex justify-center">
        {url ? <img src={url} alt="Question card" className="rounded-2xl max-h-[46vh] w-auto shadow-xl" /> : <div className="h-64 grid place-items-center text-white/50 text-sm">Making your card…</div>}
      </div>
      <button disabled={!blob} onClick={share} className="mt-4 w-full min-h-[52px] rounded-2xl bg-amber-400 text-slate-900 font-black disabled:opacity-40">📤 Share card</button>
      <div className="mt-3 grid grid-cols-2 gap-3 text-sm font-bold">
        <button onClick={wa} className="min-h-[48px] rounded-xl bg-emerald-600">WhatsApp</button>
        <button onClick={fb} className="min-h-[48px] rounded-xl bg-blue-600">Facebook</button>
        <button disabled={!blob} onClick={download} className="min-h-[48px] rounded-xl bg-white/10 disabled:opacity-40">⬇️ Download</button>
        <button disabled={!blob} onClick={copyImage} className="min-h-[48px] rounded-xl bg-white/10 disabled:opacity-40">📋 Copy image</button>
      </div>
      <p className="mt-3 text-[11px] text-white/40">The card shows the question, the correct answer and the explanation. Share it so others can learn too.</p>
    </Sheet>
  );
}

// ---------- Reward cards ----------
export interface RewardInfo { naira: number; network: string }

function rr(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath();
}

export async function drawRewardCard(user: TUser, reward: RewardInfo): Promise<Blob | null> {
  const W = 1080, H = 1920;
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d')!;
  const bg = g.createLinearGradient(0, 0, W, H); bg.addColorStop(0, '#0b0820'); bg.addColorStop(0.45, '#3b0764'); bg.addColorStop(1, '#7c2d12');
  g.fillStyle = bg; g.fillRect(0, 0, W, H);
  const blob = (x: number, y: number, r: number, col: string) => { const rg = g.createRadialGradient(x, y, 0, x, y, r); rg.addColorStop(0, col); rg.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = rg; g.fillRect(0, 0, W, H); };
  blob(900, 250, 600, 'rgba(251,191,36,.35)'); blob(100, 1500, 650, 'rgba(236,72,153,.30)'); blob(540, 1000, 500, 'rgba(52,211,153,.12)');
  // confetti dots
  const rnd = (i: number) => { const x = Math.sin(i * 999) * 10000; return x - Math.floor(x); };
  const cols = ['#fbbf24', '#34d399', '#f472b6', '#a78bfa', '#60a5fa'];
  for (let i = 0; i < 70; i++) { g.fillStyle = cols[i % 5]; g.globalAlpha = 0.5; g.fillRect(rnd(i) * W, rnd(i + 100) * H, 10 + rnd(i + 200) * 14, 10 + rnd(i + 300) * 14); }
  g.globalAlpha = 1; g.textAlign = 'center';

  g.fillStyle = '#fbbf24'; g.font = '900 130px system-ui, sans-serif'; g.fillText('3VIA', 540, 230);
  g.fillStyle = 'rgba(255,255,255,.7)'; g.font = '600 38px system-ui, sans-serif'; g.fillText("NIGERIA'S TRIVIA CHALLENGE", 540, 295);

  // glass ticket
  rr(g, 90, 420, 900, 880, 70); g.fillStyle = 'rgba(255,255,255,.10)'; g.fill(); g.lineWidth = 3; g.strokeStyle = 'rgba(255,255,255,.28)'; g.stroke();
  g.fillStyle = '#fff'; g.font = '700 54px system-ui, sans-serif'; g.fillText('🎉 I JUST EARNED', 540, 560);
  const grad = g.createLinearGradient(200, 600, 880, 900); grad.addColorStop(0, '#fde68a'); grad.addColorStop(1, '#fb923c');
  g.fillStyle = grad; g.font = '900 300px system-ui, sans-serif'; g.fillText(`₦${reward.naira.toLocaleString()}`, 540, 850);
  g.fillStyle = '#fff'; g.font = '800 80px system-ui, sans-serif'; g.fillText('FREE AIRTIME', 540, 960);
  // network pill
  g.font = '800 44px system-ui, sans-serif'; const tw = g.measureText(reward.network).width + 90;
  rr(g, 540 - tw / 2, 1010, tw, 84, 42); g.fillStyle = 'rgba(251,191,36,.95)'; g.fill();
  g.fillStyle = '#1e1b4b'; g.fillText(reward.network, 540, 1070);
  // dashed divider
  g.setLineDash([16, 14]); g.strokeStyle = 'rgba(255,255,255,.35)'; g.lineWidth = 3; g.beginPath(); g.moveTo(160, 1150); g.lineTo(920, 1150); g.stroke(); g.setLineDash([]);
  g.fillStyle = 'rgba(255,255,255,.85)'; g.font = '600 46px system-ui, sans-serif'; g.fillText(`by ${user.name.split(' ')[0]} · Level ${user.bestLevel}`, 540, 1235);

  g.fillStyle = '#fff'; g.font = '800 64px system-ui, sans-serif'; g.fillText('Play trivia. Win airtime. 🧠', 540, 1500);
  g.fillStyle = 'rgba(255,255,255,.75)'; g.font = '600 44px system-ui, sans-serif'; g.fillText('Join with my link and we both get 100 coins', 540, 1580);
  rr(g, 190, 1650, 700, 110, 55); g.fillStyle = '#fbbf24'; g.fill();
  g.fillStyle = '#1e1b4b'; g.font = '900 46px system-ui, sans-serif'; g.fillText('yesorno.chillon.top/trivia', 540, 1722);
  return new Promise(r => c.toBlob(r, 'image/png'));
}

export function RewardCardSheet({ user, reward, onClose, flash }: { user: TUser; reward: RewardInfo; onClose: () => void; flash: (m: string) => void }) {
  const [blob, setBlob] = useState<Blob | null>(null);
  const [url, setUrl] = useState('');
  const link = inviteLink(user);
  const text = `🎉 I just earned ₦${reward.naira} free ${reward.network} airtime playing 3VIA! 🧠 Play trivia, win airtime. Join with my link and we both get 100 coins:`;

  useEffect(() => {
    let u = '';
    drawRewardCard(user, reward).then(b => { if (b) { setBlob(b); u = URL.createObjectURL(b); setUrl(u); } });
    return () => { if (u) URL.revokeObjectURL(u); };
  }, [user, reward]);

  const file = blob ? new File([blob], `3VIA-${reward.naira}-airtime.png`, { type: 'image/png' }) : undefined;
  const share = async () => { const r = await shareText(text, link, file); if (r === 'copied') flash('Text and link copied'); };
  const download = () => { if (!url) return; const a = document.createElement('a'); a.href = url; a.download = `3VIA-${reward.naira}-airtime.png`; a.click(); };
  const copyImage = async () => {
    try { await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob! })]); flash('Image copied'); return; }
    catch { /* try the text fallback below */ }
    try { await navigator.clipboard.writeText(`${text} ${link}`); flash('Image copy unsupported, link copied instead'); }
    catch { flash('Copy not supported in this browser'); }
  };
  const wa = () => window.open(`https://wa.me/?text=${encodeURIComponent(`${text} ${link}`)}`, '_blank');
  const fb = () => window.open(`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(link)}&quote=${encodeURIComponent(text)}`, '_blank');

  return (
    <Sheet title="Share your win 🎉" onClose={onClose}>
      <div className="flex justify-center">
        {url ? <img src={url} alt="Reward card" className="rounded-2xl max-h-[46vh] w-auto shadow-xl" /> : <div className="h-64 grid place-items-center text-white/50 text-sm">Making your card…</div>}
      </div>
      <button disabled={!blob} onClick={share} className="mt-4 w-full min-h-[52px] rounded-2xl bg-amber-400 text-slate-900 font-black disabled:opacity-40">📤 Share card</button>
      <div className="mt-3 grid grid-cols-2 gap-3 text-sm font-bold">
        <button onClick={wa} className="min-h-[48px] rounded-xl bg-emerald-600">WhatsApp</button>
        <button onClick={fb} className="min-h-[48px] rounded-xl bg-blue-600">Facebook</button>
        <button disabled={!blob} onClick={download} className="min-h-[48px] rounded-xl bg-white/10 disabled:opacity-40">⬇️ Download</button>
        <button disabled={!blob} onClick={copyImage} className="min-h-[48px] rounded-xl bg-white/10 disabled:opacity-40">📋 Copy image</button>
      </div>
      <p className="mt-3 text-[11px] text-white/40">Tip: download the card, then post it to your WhatsApp Status or Facebook story. Your phone number isn't shown.</p>
    </Sheet>
  );
}

export const NG_STATES = ['Abia','Adamawa','Akwa Ibom','Anambra','Bauchi','Bayelsa','Benue','Borno','Cross River','Delta','Ebonyi','Edo','Ekiti','Enugu','FCT Abuja','Gombe','Imo','Jigawa','Kaduna','Kano','Katsina','Kebbi','Kogi','Kwara','Lagos','Nasarawa','Niger','Ogun','Ondo','Osun','Oyo','Plateau','Rivers','Sokoto','Taraba','Yobe','Zamfara','Diaspora'];

export function StatePickerSheet({ token, current, onSaved, onClose, flash }: { token: string; current: string; onSaved: (u: TUser) => void; onClose: () => void; flash: (m: string) => void }) {
  const [val, setVal] = useState(current || 'Lagos');
  const [busy, setBusy] = useState(false);
  const save = async () => {
    setBusy(true);
    try {
      const r = await api<{ user: TUser }>('set_state', { token, body: { state: val } });
      onSaved(r.user); flash(`Repping ${val} 🇳🇬`); onClose();
    } catch (e: any) { flash(e.message); }
    setBusy(false);
  };
  return (
    <Sheet title="🇳🇬 Rep Your State" onClose={onClose}>
      <p className="text-sm text-white/70 mb-3">Every coin you earn from answers lifts your state on the weekly State Wars leaderboard.</p>
      <select value={val} onChange={e => setVal(e.target.value)} className="w-full min-h-[48px] rounded-xl bg-slate-800 px-3 text-sm">
        {NG_STATES.map(st => <option key={st} value={st}>{st}</option>)}
      </select>
      <button disabled={busy} onClick={save} className="mt-4 w-full min-h-[50px] rounded-2xl bg-amber-400 text-slate-900 font-black disabled:opacity-50">Save State</button>
    </Sheet>
  );
}

interface RewardRow { id: number; phone: string; network: string; coins: number; naira: number; status: string; created_at: number; kind?: string; week_start?: string | null; week_rank?: number | null }

export function RewardsHistorySheet({ token, onShare, onClose }: { token: string; onShare: (r: RewardInfo) => void; onClose: () => void }) {
  const [rows, setRows] = useState<RewardRow[]>([]);
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    api<{ rewards: RewardRow[] }>('my_rewards', { token }).then(r => setRows(r.rewards)).catch(() => setRows([])).finally(() => setLoading(false));
  }, [token]);
  return (
    <Sheet title="My Rewards" onClose={onClose}>
      {loading && <p className="text-sm text-white/50">Loading…</p>}
      {!loading && rows.length === 0 && <p className="text-sm text-white/60">No rewards yet. Earn 500 coins to redeem ₦100 airtime, or finish in the weekly top 3!</p>}
      <div className="grid gap-2.5">
        {rows.map(r => {
          const weekly = r.kind === 'weekly';
          const duel = r.kind === 'duel';
          return (
            <div key={r.id} className="rounded-2xl bg-white/5 p-3 flex items-center justify-between gap-2">
              <div className="min-w-0">
                <div className="font-bold text-sm">{weekly ? '🏆 Weekly prize · ' : duel ? '⚔️ Duel prize · ' : ''}₦{r.naira.toLocaleString()} · {r.network}</div>
                <div className="text-xs text-white/50">{new Date(r.created_at * 1000).toLocaleDateString()} · {weekly ? `Week of ${r.week_start} · Finished #${r.week_rank}` : duel ? '5-round duel' : `${r.coins} coins`}</div>
                <div className="text-[10px] text-white/40">{r.phone}</div>
              </div>
              <div className="flex shrink-0 items-center gap-2">
                <span className={`text-[11px] px-2 py-0.5 rounded-full font-bold ${r.status === 'paid' ? 'bg-emerald-500/20 text-emerald-300' : r.status === 'rejected' ? 'bg-red-500/20 text-red-300' : 'bg-amber-500/20 text-amber-300'}`}>{r.status}</span>
                {r.status !== 'rejected' && (
                  <button onClick={() => onShare({ naira: r.naira, network: r.network })} className="px-2.5 py-1.5 rounded-xl bg-amber-400/20 text-amber-300 text-xs font-bold">📤 Share</button>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </Sheet>
  );
}

const FB_CATS = [
  { id: 'Suggestion', label: '💡 Suggestion' },
  { id: 'Commendation', label: '👏 Commendation' },
  { id: 'Complaint', label: '⚠️ Complaint' },
  { id: 'Enquiry', label: '❓ Enquiry' }
] as const;

export function FeedbackSheet({ token, user, initialRating = 0, onUser, onClose, flash }: {
  token: string; user: TUser; initialRating?: number; onUser: (u: TUser) => void; onClose: () => void; flash: (m: string) => void;
}) {
  const [rating, setRating] = useState<number>(initialRating || user.appRating || 0);
  const [category, setCategory] = useState<string>(initialRating >= 4 ? 'Commendation' : 'Suggestion');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [doneHigh, setDoneHigh] = useState(false);

  const submit = async () => {
    if (rating === 0 && message.trim().length < 3) { setErr('Tap a star rating or write a short message.'); return; }
    setBusy(true); setErr('');
    try {
      const r = await api<{ user: TUser }>('submit_feedback', { token, body: { category: message.trim() ? category : 'Rating', message: message.trim(), rating } });
      onUser(r.user);
      if (rating >= 4) { setDoneHigh(true); }
      else { flash('Thank you! Your feedback has been received 💜'); onClose(); }
    } catch (e: any) { setErr(e.message); }
    setBusy(false);
  };

  if (doneHigh) {
    return (
      <Sheet title="Thank you! 💜" onClose={onClose}>
        <div className="text-center py-2">
          <div className="text-3xl">{'⭐'.repeat(rating)}</div>
          <p className="mt-2 text-sm font-bold">We’re glad you’re loving 3VIA!</p>
          <p className="mt-1 text-xs text-white/70">Help your friends & family learn and win airtime too — you both earn 🪙100 coins!</p>
          <button
            onClick={() => {
              const link = inviteLink(user);
              const msg = "🧠 I'm loving 3VIA — Nigeria's trivia game where you learn and win real airtime! Join with my link and we both get 100 coins:";
              void shareText(msg, link).then(r => { if (r === 'copied') flash('Invite link copied!'); });
              onClose();
            }}
            className="mt-4 w-full min-h-[48px] rounded-2xl bg-amber-400 text-slate-900 font-black text-sm"
          >
            📤 Share 3VIA with Friends & Family
          </button>
        </div>
      </Sheet>
    );
  }

  return (
    <Sheet title="⭐ Rate & Feedback" onClose={onClose}>
      <div className="text-center mb-3">
        <p className="text-xs text-white/70 mb-1.5">How are you enjoying 3VIA?</p>
        <div className="flex justify-center gap-2">
          {[1, 2, 3, 4, 5].map(n => (
            <button key={n} type="button" onClick={() => setRating(n)} aria-label={`Rate ${n} stars`}
              className={`text-3xl transition active:scale-90 ${n <= rating ? 'text-amber-400' : 'text-white/20 hover:text-white/50'}`}>
              ★
            </button>
          ))}
        </div>
        {rating > 0 && (
          <p className="mt-1 text-[11px] text-amber-300 font-bold">
            {rating >= 4 ? 'Awesome! Tell us what you love (optional)' : 'Sorry to hear that — tell us what we can improve!'}
          </p>
        )}
      </div>

      <div className="grid grid-cols-2 gap-2 mb-3">
        {FB_CATS.map(c => (
          <button key={c.id} type="button" onClick={() => setCategory(c.id)}
            className={`min-h-[40px] rounded-xl text-xs font-bold ${category === c.id ? 'bg-amber-400 text-slate-900' : 'bg-white/10 text-white/80'}`}>
            {c.label}
          </button>
        ))}
      </div>
      <textarea
        value={message}
        onChange={e => setMessage(e.target.value)}
        rows={3}
        maxLength={1000}
        placeholder="Complaints, enquiries, commendations, or suggestions…"
        className="w-full rounded-xl bg-white/10 p-3 text-sm outline-none placeholder:text-white/40 resize-none"
      />
      {err && <p className="mt-2 text-xs text-red-400">{err}</p>}
      <button disabled={busy} onClick={submit} className="mt-3 w-full min-h-[48px] rounded-2xl bg-amber-400 text-slate-900 font-black disabled:opacity-50">
        {busy ? 'Sending…' : rating > 0 && !message.trim() ? `Submit ${rating}-Star Rating` : 'Submit Feedback'}
      </button>
    </Sheet>
  );
}

export function HeartsSheet({ token, user, onUser, onClose, flash }: { token: string; user: TUser; onUser: (u: TUser) => void; onClose: () => void; flash: (m: string) => void }) {
  const [busy, setBusy] = useState(false);
  const hearts = user.hearts ?? 5;
  const max = user.maxHearts ?? 5;
  const mins = Math.ceil((user.nextHeartIn ?? 0) / 60);

  const refillCoins = async () => {
    setBusy(true);
    try {
      const r = await api<{ user: TUser }>('refill_hearts', { token, body: { method: 'coins' } });
      onUser(r.user); flash('❤️❤️❤️❤️❤️ Hearts refilled!'); onClose();
    } catch (e: any) { flash(e.message); }
    setBusy(false);
  };

  const refillShare = async () => {
    setBusy(true);
    const link = inviteLink(user);
    const msg = "🧠 I'm playing 3VIA — Nigeria's trivia game where you win real airtime! Join with my link and we both get 100 coins:";
    await shareText(msg, link);
    try {
      const r = await api<{ user: TUser; added?: number }>('refill_hearts', { token, body: { method: 'share' } });
      onUser(r.user); flash(`+${r.added ?? 2} ❤️ added! Thanks for sharing!`); onClose();
    } catch (e: any) { flash(e.message); }
    setBusy(false);
  };

  return (
    <Sheet title="❤️ Your Hearts" onClose={onClose}>
      <div className="text-center py-2">
        <div className="text-3xl tracking-widest">
          {Array.from({ length: max }).map((_, i) => <span key={i}>{i < hearts ? '❤️' : '🤍'}</span>)}
        </div>
        <p className="mt-2 text-sm font-bold">{hearts} / {max} Hearts</p>
        {hearts < max ? (
          <p className="text-xs text-white/60 mt-1">Next free heart refills in ~{mins} min{mins === 1 ? '' : 's'} (1 every 30 mins).</p>
        ) : (
          <p className="text-xs text-emerald-300 mt-1">Your hearts are full! Missing a question costs 1 heart.</p>
        )}
      </div>

      {hearts < max && (
        <div className="mt-4 grid gap-2.5">
          <button disabled={busy || user.coins < 40} onClick={refillCoins} className="min-h-[50px] rounded-2xl bg-amber-400 text-slate-900 font-black text-sm disabled:opacity-40">
            🪙 Refill Full (5 ❤️) · 40 coins
          </button>
          <button disabled={busy} onClick={refillShare} className="min-h-[50px] rounded-2xl bg-emerald-500 text-slate-900 font-black text-sm disabled:opacity-40">
            📤 Share with a Friend · +2 ❤️ Free
          </button>
        </div>
      )}
    </Sheet>
  );
}
