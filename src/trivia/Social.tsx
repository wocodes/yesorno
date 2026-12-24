import { useCallback, useEffect, useState } from 'react';
import { Gift, Trophy, RefreshCw } from 'lucide-react';
import { motion } from 'framer-motion';
import { Sheet, api } from './TriviaApp';
import type { TUser } from './TriviaApp';
import { PlayerAvatar } from './Presence';
import { FriendButton } from './FriendButton';
import { PlayerProfileSheet, shortPlayerName } from './PlayerProfile';
import type { DuelTarget } from './Duel';
import { useUIV2 } from './motion';
import { isAndroidApp, nativeShare, nativeShareFile } from './nativeBridge';
import { getCountry, isNigeria, isoToFlag } from './countries';
import { GemIcon, resolveStoneId } from './GemRank';

const SITE = typeof window !== 'undefined' && window.location.hostname.includes('3viago.com')
  ? 'https://3viago.com/'
  : 'https://yesorno.chillon.top/trivia/';
export const inviteLink = (u: TUser) => `${SITE}?ref=${u.refCode}`;

interface Leader { id?: string; name: string; avatar?: string; best_level?: number; total_correct?: number; score?: number; totalPoints?: number; players?: number; state?: string; countryCode?: string; online?: boolean; inDuel?: boolean; rank?: { title: string; badge: string; stone?: string; tier?: string | null; isMythic?: boolean }; friendStatus?: string }

export const SWORD_CLASH_CSS = `
@keyframes lb-sword-l {
  0%, 100% { transform: rotate(0deg); }
  22% { transform: rotate(-20deg); }
  46% { transform: rotate(13deg); }
  58% { transform: rotate(-4deg); }
  72% { transform: rotate(2deg); }
}
@keyframes lb-sword-r {
  0%, 100% { transform: rotate(0deg); }
  22% { transform: rotate(20deg); }
  46% { transform: rotate(-13deg); }
  58% { transform: rotate(4deg); }
  72% { transform: rotate(-2deg); }
}
@keyframes lb-sword-spark {
  0%, 38%, 68%, 100% { opacity: 0; transform: scale(0.35); }
  48% { opacity: 1; transform: scale(1.2); }
  60% { opacity: 0.7; transform: scale(0.9); }
}
.lb-sword-l { transform-origin: 7px 21px; animation: lb-sword-l 1.15s cubic-bezier(.4,0,.2,1) infinite; }
.lb-sword-r { transform-origin: 21px 21px; animation: lb-sword-r 1.15s cubic-bezier(.4,0,.2,1) infinite; }
.lb-sword-spark { transform-origin: 14px 12px; animation: lb-sword-spark 1.15s ease-out infinite; }
`;

export function ClashingSwords({ size = 14 }: { size?: number }) {
  const box = Math.round(size * 1.42);
  return (
    <span
      title="In a live 1v1 duel!"
      aria-label="In a live duel"
      style={{ width: box, height: box }}
      className="shrink-0 inline-flex items-center justify-center rounded-full bg-[#FF5C7A]/20 border border-[#FFC832]/50 shadow-[0_0_10px_rgba(255,122,89,0.45)]"
    >
      <svg width={size} height={size} viewBox="0 0 28 28" fill="none" aria-hidden="true">
        <g className="lb-sword-l">
          <path d="M6 22L20 6L22 5L21 8L8 23Z" fill="#E2E8F0" stroke="#94A3B8" strokeWidth="0.9" strokeLinejoin="round" />
          <path d="M5 19L10 24" stroke="#FFC832" strokeWidth="2.2" strokeLinecap="round" />
          <path d="M4.5 23.5L7.5 20.5" stroke="#FF7A59" strokeWidth="2.4" strokeLinecap="round" />
        </g>
        <g className="lb-sword-r">
          <path d="M22 22L8 6L6 5L7 8L20 23Z" fill="#F8FAFC" stroke="#94A3B8" strokeWidth="0.9" strokeLinejoin="round" />
          <path d="M23 19L18 24" stroke="#FFC832" strokeWidth="2.2" strokeLinecap="round" />
          <path d="M23.5 23.5L20.5 20.5" stroke="#FF7A59" strokeWidth="2.4" strokeLinecap="round" />
        </g>
        <path className="lb-sword-spark" d="M14 5L15.1 9.8L19.5 11L15.1 12.2L14 17L12.9 12.2L8.5 11L12.9 9.8Z" fill="#FFD447" />
      </svg>
    </span>
  );
}

function useCountdown(endsAt?: number) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 30000); return () => clearInterval(t); }, []);
  if (!endsAt) return '';
  const ms = Math.max(0, endsAt * 1000 - now);
  const d = Math.floor(ms / 86400000), h = Math.floor((ms % 86400000) / 3600000), m = Math.floor((ms % 3600000) / 60000);
  return d > 0 ? `${d}d ${h}h` : `${h}h ${m}m`;
}

function RankDelta({ delta }: { delta?: number }) {
  if (!delta) return null;
  if (delta > 0) {
    return (
      <span
        title={`Moved up ${delta}`}
        className="inline-flex items-center text-[10px] font-extrabold text-[#2EE6A6] leading-none"
      >
        ▲{delta > 1 ? delta : ''}
      </span>
    );
  }
  return (
    <span
      title={`Moved down ${Math.abs(delta)}`}
      className="inline-flex items-center text-[10px] font-extrabold text-[#FF6B6B] leading-none"
    >
      ▼{Math.abs(delta) > 1 ? Math.abs(delta) : ''}
    </span>
  );
}

export function LeaderboardSheet({ onClose, token, currentUserId, currentUserName, currentUserCountry, isV2, onPlay, flash, onChallenge }: {
  onClose: () => void;
  token?: string | null;
  currentUserId?: string;
  currentUserName?: string;
  currentUserCountry?: string;
  isV2?: boolean;
  onPlay?: () => void;
  flash?: (m: string) => void;
  onChallenge?: (target: DuelTarget) => void;
}) {
  const v2 = useUIV2();
  const ng = isNigeria(currentUserCountry);
  const myCountry = getCountry(currentUserCountry);
  const unit = 'pts';
  const [period, setPeriod] = useState<'week' | 'all' | 'states'>('week');
  const [scope, setScope] = useState<'country' | 'global'>('country');
  const [rows, setRows] = useState<Leader[]>([]);
  const [prizes, setPrizes] = useState<number[]>([]);
  const [endsAt, setEndsAt] = useState<number | undefined>();
  const [myWeeklyRefs, setMyWeeklyRefs] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [deltas, setDeltas] = useState<Record<string, number>>({});
  const [justMoved, setJustMoved] = useState<Record<string, number>>({});
  const [profileId, setProfileId] = useState<string | null>(null);
  const left = useCountdown(endsAt);

  const loadLeaders = useCallback(async (p: 'week' | 'all' | 'states', s: 'country' | 'global', isManual = false) => {
    if (isManual) setRefreshing(true);
    try {
      const r = await api<{ leaders: Leader[]; prizes?: number[]; endsAt?: number; myWeeklyReferrals?: number }>(`leaderboard&period=${p}&scope=${s}`, { token });
      const list = r.leaders || [];

      // Compare against previous stored ranks to compute green ▲ / red ▼ last-move arrows
      const rankKey = `3via_lb_ranks_${p}_${s}`;
      const deltaKey = `3via_lb_deltas_${p}_${s}`;
      let prevRanks: Record<string, number> = {};
      let lastDeltas: Record<string, number> = {};
      try {
        prevRanks = JSON.parse(localStorage.getItem(rankKey) || '{}') || {};
        lastDeltas = JSON.parse(localStorage.getItem(deltaKey) || '{}') || {};
      } catch { /* ignore */ }

      const nextRanks: Record<string, number> = {};
      const freshMoves: Record<string, number> = {};
      list.forEach((row, idx) => {
        const k = String(row.id || row.name);
        const rank = idx + 1;
        nextRanks[k] = rank;
        if (typeof prevRanks[k] === 'number' && prevRanks[k] !== rank) {
          const diff = prevRanks[k] - rank; // positive = moved UP, negative = moved DOWN
          lastDeltas[k] = diff;
          freshMoves[k] = diff;
        }
      });

      try {
        localStorage.setItem(rankKey, JSON.stringify(nextRanks));
        localStorage.setItem(deltaKey, JSON.stringify(lastDeltas));
      } catch { /* ignore */ }

      setRows(list);
      setPrizes(r.prizes || []);
      setEndsAt(r.endsAt);
      if (typeof r.myWeeklyReferrals === 'number') setMyWeeklyRefs(r.myWeeklyReferrals);
      setDeltas(lastDeltas);
      if (Object.keys(freshMoves).length > 0) {
        setJustMoved(freshMoves);
        window.setTimeout(() => setJustMoved({}), 2200);
      }
    } catch {
      if (!isManual) setRows([]);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [token]);

  useEffect(() => {
    setLoading(true);
    void loadLeaders(period, scope, false);
    const poll = window.setInterval(() => {
      if (document.visibilityState === 'visible') void loadLeaders(period, scope, false);
    }, 15000);
    return () => clearInterval(poll);
  }, [period, scope, loadLeaders]);

  const periodTabs = ng
    ? ([['week', 'This week'], ['states', '🇳🇬 States'], ['all', 'All time']] as const)
    : ([['week', 'This week'], ['all', 'All time']] as const);

  return (
    <Sheet title="Leaderboard" onClose={onClose}>
      {period !== 'states' && (
        <div className="mb-2.5 inline-flex w-full rounded-xl bg-white/[0.06] p-1 border border-white/10">
          <button
            type="button"
            onClick={() => setScope('country')}
            className={`flex-1 min-h-[34px] rounded-lg text-xs font-extrabold transition ${scope === 'country' ? 'bg-white/15 text-white shadow' : 'text-white/55 hover:text-white/80'}`}
          >
            {myCountry.flag} {myCountry.name}
          </button>
          <button
            type="button"
            onClick={() => setScope('global')}
            className={`flex-1 min-h-[34px] rounded-lg text-xs font-extrabold transition ${scope === 'global' ? 'bg-white/15 text-white shadow' : 'text-white/55 hover:text-white/80'}`}
          >
            🌍 Global
          </button>
        </div>
      )}
      <style>{SWORD_CLASH_CSS}</style>
      <div className="flex items-center gap-1.5 mb-3">
        <div className={`grid ${ng ? 'grid-cols-3' : 'grid-cols-2'} gap-1.5 flex-1`}>
          {periodTabs.map(([p, label]) => (
            <button key={p} onClick={() => setPeriod(p)} className={`min-h-[40px] rounded-xl text-xs font-bold transition ${period === p ? 'bg-amber-400 text-slate-900' : 'bg-white/10'}`}>{label}</button>
          ))}
        </div>
        <button
          type="button"
          onClick={() => void loadLeaders(period, scope, true)}
          disabled={refreshing}
          aria-label="Refresh leaderboard"
          title="Refresh rankings"
          className="w-10 h-10 shrink-0 rounded-xl bg-white/10 hover:bg-white/15 grid place-items-center text-amber-300 active:scale-90 transition disabled:opacity-60"
        >
          <RefreshCw className={`w-4 h-4 ${refreshing ? 'animate-spin' : ''}`} />
        </button>
      </div>
      {period === 'week' && ng && scope === 'country' && prizes.length > 0 && (
        <div className="mb-2.5 grid gap-1.5">
          <p className="text-xs text-amber-300">🎁 Top {prizes.length} win airtime: {prizes.map((p, i) => `${['🥇', '🥈', '🥉'][i] || i + 1}₦${p.toLocaleString()}`).join('  ')} · resets in {left}</p>
          {token && myWeeklyRefs !== null && (
            <div className={`rounded-xl px-3 py-1.5 text-[11px] font-bold flex items-center justify-between gap-2 ${myWeeklyRefs >= 1
              ? 'bg-emerald-500/15 border border-emerald-400/25 text-emerald-300'
              : 'bg-amber-400/10 border border-amber-400/25 text-amber-200'
              }`}>
              <span>
                {myWeeklyRefs >= 1
                  ? `✅ Weekly prize claim unlocked (${myWeeklyRefs} friend${myWeeklyRefs === 1 ? '' : 's'} referred this week)`
                  : '🔒 Refer 1 new friend this week to unlock Top 3 prize claims'}
              </span>
            </div>
          )}
        </div>
      )}
      {loading && <p className="text-white/50 text-sm">Loading…</p>}
      {!loading && rows.length === 0 && <p className="text-white/60">No players yet. Be the first!</p>}
      {period === 'states' && <p className="text-xs text-white/60 mb-2">Weekly State Wars · resets in {left}</p>}
      {isV2 ? (
        <div className="grid gap-2">
          {rows.map((l, i) => {
            const rowKey = String(l.id || l.name || i);
            const delta = deltas[rowKey];
            const moved = justMoved[rowKey];
            const isTop3 = i < 3;
            const moveRing = moved > 0
              ? 'ring-1 ring-[#2EE6A6]/70 bg-[#2EE6A6]/10'
              : moved < 0
                ? 'ring-1 ring-[#FF6B6B]/60 bg-[#FF6B6B]/10'
                : '';

            if (isTop3) {
              return (
                <motion.div
                  key={rowKey}
                  layout
                  transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                  className={`flex items-center justify-between gap-2.5 px-3.5 py-3 rounded-[18px] bg-white/[0.06] border ${i === 0 ? 'border-[#FFC832]/40' : 'border-white/10'} ${moveRing}`}
                >
                  <div className="flex items-center gap-2.5 min-w-0 flex-1">
                    <div className="flex flex-col items-center shrink-0 w-7">
                      <span className="text-base leading-none">{['🥇', '🥈', '🥉'][i]}</span>
                      <RankDelta delta={delta} />
                    </div>
                    {period !== 'states' && <PlayerAvatar src={l.avatar} name={l.name} online={l.online} className="w-9 h-9 shrink-0" />}
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1 min-w-0">
                        {period === 'states' ? (
                          <span className="font-bold text-sm truncate">{l.name}</span>
                        ) : (
                          <button type="button" onClick={() => l.id && setProfileId(l.id)} className="font-bold text-sm truncate text-left hover:text-[#FFC832] hover:underline inline-flex items-center gap-1 max-w-full">
                            <span className="truncate">{shortPlayerName(l.name)}</span>
                            <span className="shrink-0 text-[10px] leading-none opacity-80" aria-label={getCountry(l.countryCode).name}>{isoToFlag(l.countryCode)}</span>
                            {l.rank && <span className="shrink-0 inline-flex items-center" title={l.rank.title}><GemIcon stone={resolveStoneId(l.rank.stone, l.rank.title)} size={14} /></span>}
                            {l.inDuel && <ClashingSwords />}
                            <span className="shrink-0 text-[10px] text-white/30">›</span>
                          </button>
                        )}
                        {period !== 'states' && l.id && l.id !== currentUserId && (
                          <FriendButton token={token} userId={l.id} name={shortPlayerName(l.name)} status={l.friendStatus} flash={flash ?? (() => undefined)} />
                        )}
                      </div>
                      <div className="text-xs text-[#A69FC9] truncate">{period === 'states' ? `${l.players ?? 0} player${l.players === 1 ? '' : 's'}` : period === 'all' ? `${l.rank?.title || ''}${l.state ? ` · ${l.state}` : ''}` : `${(l.score ?? 0).toLocaleString()} ${unit}`}</div>
                    </div>
                  </div>
                  <span className="v2-font-disp font-extrabold text-[#FFC832] text-base shrink-0 inline-flex items-center gap-1">{period === 'week' && ng && scope === 'country' && prizes[i] ? `₦${prizes[i].toLocaleString()}` : period === 'all' ? <>⭐{(l.totalPoints ?? l.score ?? 0).toLocaleString()}</> : <>⭐{(l.score ?? 0).toLocaleString()}</>}</span>
                </motion.div>
              );
            }

            return (
              <motion.div
                key={rowKey}
                layout
                transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                className={`flex items-center justify-between gap-2 px-1.5 py-2 text-sm border-b border-white/10 rounded-xl ${moveRing}`}
              >
                <div className="flex items-center gap-2 min-w-0 flex-1">
                  <div className="flex flex-col items-center w-6 shrink-0">
                    <span className="text-xs font-bold text-[#A69FC9] leading-none">{i + 1}</span>
                    <RankDelta delta={delta} />
                  </div>
                  {period !== 'states' && <PlayerAvatar src={l.avatar} name={l.name} online={l.online} className="w-7 h-7 shrink-0" />}
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1 min-w-0">
                      {period === 'states' ? (
                        <span className="truncate font-semibold">{l.name}</span>
                      ) : (
                        <button type="button" onClick={() => l.id && setProfileId(l.id)} className="truncate font-semibold text-left hover:text-[#FFC832] hover:underline inline-flex items-center gap-1 max-w-full">
                          <span className="truncate">{shortPlayerName(l.name)}</span>
                          <span className="shrink-0 text-[10px] leading-none opacity-80" aria-label={getCountry(l.countryCode).name}>{isoToFlag(l.countryCode)}</span>
                          {l.rank && <span className="shrink-0 inline-flex items-center" title={l.rank.title}><GemIcon stone={resolveStoneId(l.rank.stone, l.rank.title)} size={13} /></span>}
                          {l.inDuel && <ClashingSwords />}
                          <span className="shrink-0 text-[10px] text-white/30">›</span>
                        </button>
                      )}
                      {period !== 'states' && l.id && l.id !== currentUserId && (
                        <FriendButton token={token} userId={l.id} name={shortPlayerName(l.name)} status={l.friendStatus} flash={flash ?? (() => undefined)} />
                      )}
                    </div>
                  </div>
                </div>
                <span className="text-xs font-bold text-[#A69FC9] shrink-0">{period === 'all' ? `${(l.totalPoints ?? l.score ?? 0).toLocaleString()} pts` : (l.score ?? 0).toLocaleString()}</span>
              </motion.div>
            );
          })}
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
                    <span>{me ? (period === 'all' ? `${(me.totalPoints ?? me.score ?? 0).toLocaleString()} pts` : (me.score ?? 0).toLocaleString()) : '—'}</span>
                  </div>
                  <div className="relative z-10 text-xs font-bold opacity-85 mt-1">
                    {gap && above ? `${gap.toLocaleString()} more ${unit} to pass ${above.name.split(' ')[0]}` : myIdx === 0 ? '👑 You are #1! Defend your lead.' : 'Play a run to climb higher!'}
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
                  {shortPlayerName(l.name)} <span className="ml-0.5 align-middle text-[10px] leading-none opacity-80" aria-label={getCountry(l.countryCode).name}>{isoToFlag(l.countryCode)}</span>{l.rank && <span className="ml-0.5 align-middle text-[10px] leading-none" title={l.rank.title}>{l.rank.badge}</span>} {l.inDuel && <ClashingSwords />}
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
          <span className="shrink-0 font-bold text-amber-400 text-sm">{period === 'all' ? `L${l.best_level}` : `⭐${l.score}`}</span>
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
  if (isAndroidApp()) {
    if (file && (await nativeShareFile(file, text, url))) return 'shared';
    if (nativeShare(text, url)) return 'shared';
  }
  try {
    const nav = navigator as Navigator & { canShare?: (d: ShareData) => boolean };
    if (file && nav.canShare?.({ files: [file] })) { await nav.share({ files: [file], text: `${text}\n${url}` }); return 'shared'; }
    if (nav.share) { await nav.share({ text, url }); return 'shared'; }
  } catch { return 'cancelled'; }
  try { await navigator.clipboard.writeText(`${text}\n${url}`); return 'copied'; } catch { /* fall through */ }
  window.open(`https://wa.me/?text=${encodeURIComponent(`${text}\n${url}`)}`, '_blank');
  return 'whatsapp';
}

export function InviteSheet({ user, isV2, onOpenPromo, onClose, flash }: { user: TUser; isV2?: boolean; onOpenPromo?: () => void; onClose: () => void; flash: (m: string) => void }) {
  const ng = isNigeria(user.countryCode);
  const unit = 'points';
  const link = inviteLink(user);
  const msg = ng
    ? `🧠 Join me on 3VIA-GO! Answer questions, earn points, climb the leaderboards, and win weekly airtime prizes. Sign up with my link and we both get 50 points.`
    : `🧠 Join me on 3VIA-GO, fast-paced global trivia! Answer questions, earn points, and climb the leaderboards. Sign up with my link and we both get 50 points.`;
  const share = async () => { const r = await shareText(msg, link); if (r === 'copied') flash('Invite copied!'); };
  const copy = async () => { try { await navigator.clipboard.writeText(link); flash('Link copied!'); } catch { flash(link); } };
  const waMsg = ng
    ? `I dey play 3VIA-GO and climbing the weekly airtime leaderboard. You fit beat me? ${link}`
    : `I'm playing 3VIA-GO trivia! Think you can beat my score? ${link}`;
  if (isV2) {
    return (
      <Sheet title="Invite friends" onClose={onClose}>
        <div className="relative overflow-hidden p-5 rounded-[22px] bg-gradient-to-br from-[#FFD447] via-[#FFB82E] to-[#FF9F38] text-[#140E2E] shadow-lg shadow-amber-500/20">
          <Gift className="pointer-events-none absolute -right-4 -bottom-4 w-28 h-28 text-[#140E2E] opacity-[0.05] -rotate-12" strokeWidth={1.4} />
          <div className="v2-font-disp text-2xl font-extrabold leading-tight">You get 50 {unit}.<br />So does your friend.</div>
          <p className="mt-2 text-xs font-bold opacity-85">Awarded when they answer 3 questions correctly.</p>
        </div>
        <div className="mt-3 grid grid-cols-2 gap-2.5">
          <div className="rounded-[18px] bg-white/[0.06] border border-white/10 p-3.5"><div className="v2-font-disp text-2xl font-extrabold">{user.referrals}</div><div className="text-xs text-[#A69FC9]">Friends joined</div></div>
          <div className="rounded-[18px] bg-white/[0.06] border border-white/10 p-3.5"><div className="v2-font-disp text-2xl font-extrabold">{user.referralCoins.toLocaleString()}</div><div className="text-xs text-[#A69FC9]">Points earned</div></div>
        </div>
        <div className="mt-3 rounded-[18px] bg-white/[0.06] border border-white/10 p-4">
          <div className="text-[11px] font-bold text-[#A69FC9] mb-1">Your message</div>
          <div className="text-sm font-bold leading-snug">{ng ? 'I dey play 3VIA-GO and winning airtime. You fit beat me?' : "I'm playing 3VIA-GO trivia! Think you can beat my score?"}</div>
          <div className="mt-2 text-xs font-semibold text-[#2EE6A6] break-all">{link}</div>
        </div>
        <p className="mt-2 text-[11px] text-[#A69FC9]">Up to 20 friends a day.</p>
        <div className="mt-4 grid gap-2.5">
          <button onClick={() => window.open(`https://wa.me/?text=${encodeURIComponent(waMsg)}`, '_blank')} className="min-h-[50px] rounded-[16px] bg-gradient-to-r from-[#FFC832] to-[#FFA62E] text-[#140E2E] font-extrabold text-sm">Share on WhatsApp</button>
          <button onClick={copy} className="min-h-[48px] rounded-[16px] bg-white/[0.06] border border-white/15 font-bold text-sm">Copy link</button>
          {onOpenPromo && (
            <button onClick={onOpenPromo} className="min-h-[48px] rounded-[16px] bg-[#7C5CFF]/20 border border-[#7C5CFF]/45 text-[#DDD7FA] font-extrabold text-xs">
              📣 Get Promo Videos &amp; Posters →
            </button>
          )}
        </div>
      </Sheet>
    );
  }
  return (
    <Sheet title="Invite friends" onClose={onClose}>
      <p className="text-sm text-white/70">You and your friend each get <b className="text-amber-300">⭐50 pts</b> once they answer {3} questions correctly. Up to 20 friends a day.</p>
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

const DISP_FONT = `'Bricolage Grotesque', Inter, system-ui, -apple-system, sans-serif`;

function drawAuroraBg(g: CanvasRenderingContext2D, W: number, H: number) {
  g.fillStyle = '#09061A';
  g.fillRect(0, 0, W, H);
  const glow = (x: number, y: number, r: number, col: string) => {
    const rg = g.createRadialGradient(x, y, 0, x, y, r);
    rg.addColorStop(0, col);
    rg.addColorStop(1, 'rgba(9,6,26,0)');
    g.fillStyle = rg;
    g.fillRect(0, 0, W, H);
  };
  glow(W * 0.9, H * 0.04, W * 0.72, 'rgba(124,92,255,0.42)');
  glow(W * 0.04, H * 0.44, W * 0.62, 'rgba(255,122,89,0.22)');
  glow(W * 0.82, H * 0.94, W * 0.66, 'rgba(46,230,166,0.18)');
}

function drawWordmark(g: CanvasRenderingContext2D, x: number, y: number, size: number, align: 'left' | 'center' = 'center') {
  g.save();
  g.font = `900 ${size}px ${DISP_FONT}`;
  const w3 = g.measureText('3').width;
  const wVia = g.measureText('VIA').width;
  const total = w3 + wVia;
  const startX = align === 'center' ? x - total / 2 : x;
  g.textAlign = 'left';
  g.fillStyle = '#F7F5FF';
  g.fillText('3', startX, y);
  const grad = g.createLinearGradient(startX + w3, y - size, startX + total, y);
  grad.addColorStop(0, '#FFC832');
  grad.addColorStop(1, '#FF7A59');
  g.fillStyle = grad;
  g.fillText('VIA', startX + w3, y);
  g.restore();
}

/** Draws a 1080x1080 Aurora Hybrid score/stage/champion card and shares it. */
export async function shareScore(user: TUser, level: number, flash: (m: string) => void, champion = false) {
  const W = 1080, H = 1080;
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d')!;
  drawAuroraBg(g, W, H);

  // Subtle celebratory sparkles
  const rnd = (i: number) => { const x = Math.sin(i * 777) * 10000; return x - Math.floor(x); };
  const spCols = ['#FFC832', '#2EE6A6', '#7C5CFF', '#FF7A59'];
  for (let i = 0; i < 36; i++) {
    g.fillStyle = spCols[i % 4];
    g.globalAlpha = 0.28 + rnd(i + 50) * 0.32;
    g.beginPath();
    g.arc(rnd(i) * W, rnd(i + 100) * H, 3 + rnd(i + 200) * 5, 0, Math.PI * 2);
    g.fill();
  }
  g.globalAlpha = 1;

  drawWordmark(g, 540, 148, 108, 'center');
  g.textAlign = 'center';
  g.fillStyle = '#A69FC9';
  g.font = `700 28px Inter, system-ui, sans-serif`;
  g.fillText('GLOBAL TRIVIA CHALLENGE', 540, 196);

  // Frosted glass center showcase card
  rr(g, 90, 248, 900, 560, 48);
  g.fillStyle = 'rgba(255,255,255,0.065)';
  g.fill();
  g.lineWidth = 2.5;
  g.strokeStyle = champion ? 'rgba(255,200,50,0.55)' : 'rgba(255,255,255,0.14)';
  g.stroke();

  // Golden radial halo behind level number
  const halo = g.createRadialGradient(540, 520, 10, 540, 520, 240);
  halo.addColorStop(0, 'rgba(255,200,50,0.22)');
  halo.addColorStop(1, 'rgba(255,200,50,0)');
  g.fillStyle = halo;
  g.fillRect(90, 248, 900, 560);

  const stage = Math.max(1, Math.ceil(level / 5));
  const step = ((Math.max(1, level) - 1) % 5) + 1;
  const badgeTxt = champion ? '👑 3VIA-GO CHAMPION' : `🔥 STAGE ${stage} · ${user.name.split(' ')[0].toUpperCase()}`;
  g.font = `800 30px Inter, system-ui, sans-serif`;
  const bw = Math.min(760, g.measureText(badgeTxt).width + 72);
  rr(g, 540 - bw / 2, 294, bw, 62, 31);
  g.fillStyle = champion ? 'rgba(255,200,50,0.22)' : 'rgba(124,92,255,0.24)';
  g.fill();
  g.lineWidth = 2;
  g.strokeStyle = champion ? 'rgba(255,200,50,0.65)' : 'rgba(184,166,255,0.45)';
  g.stroke();
  g.fillStyle = champion ? '#FFC832' : '#DDD7FA';
  g.fillText(badgeTxt, 540, 336);

  // Giant display level number
  const numGrad = g.createLinearGradient(320, 380, 760, 650);
  numGrad.addColorStop(0, '#FFE26A');
  numGrad.addColorStop(0.55, '#FFC832');
  numGrad.addColorStop(1, '#FF7A59');
  g.fillStyle = numGrad;
  g.font = `900 265px ${DISP_FONT}`;
  g.fillText(String(champion ? Math.max(15, level) : level), 540, 618);

  g.fillStyle = '#F7F5FF';
  g.font = `800 44px ${DISP_FONT}`;
  g.fillText(champion ? 'LEVEL 15 CONQUERED!' : `LEVEL ${level} REACHED`, 540, 692);

  // 5-pill stage bar
  const barW = 540, gap = 14, pillW = (barW - gap * 4) / 5, startX = 540 - barW / 2;
  for (let i = 1; i <= 5; i++) {
    const filled = champion || i <= step;
    rr(g, startX + (i - 1) * (pillW + gap), 732, pillW, 16, 8);
    g.fillStyle = filled ? (i === step && !champion ? '#FFC832' : '#2EE6A6') : 'rgba(255,255,255,0.16)';
    g.fill();
  }

  g.fillStyle = '#DDD7FA';
  g.font = `700 38px Inter, system-ui, sans-serif`;
  g.fillText('Can you beat my score? Think fast. Climb the ranks.', 540, 886);

  const ctaGrad = g.createLinearGradient(250, 926, 830, 1004);
  ctaGrad.addColorStop(0, '#FFC832');
  ctaGrad.addColorStop(1, '#FFA62E');
  rr(g, 250, 926, 580, 82, 41);
  g.fillStyle = ctaGrad;
  g.fill();
  g.fillStyle = '#140E2E';
  g.font = `900 34px ${DISP_FONT}`;
  g.fillText('3viago.com', 540, 979);

  const blob: Blob | null = await new Promise(r => c.toBlob(r, 'image/png'));
  const file = blob ? new File([blob], '3VIA-GO-score.png', { type: 'image/png' }) : undefined;
  const r = await shareText(`I reached Level ${champion ? Math.max(15, level) + ' and became a 3VIA-GO Champion' : level} on 3VIA-GO! 🧠🔥 Can you beat me? Join with my link and we both get 100 coins.`, inviteLink(user), file);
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

/** Creates a 1080x1700 Aurora Hybrid learning card: question, answer reveal, explanation and source. */
export async function drawQuestionCard(data: AnswerShareData): Promise<Blob | null> {
  const W = 1080, H = 1700;
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d')!;
  drawAuroraBg(g, W, H);

  // Header wordmark + status pill
  drawWordmark(g, 72, 126, 78, 'left');
  g.textAlign = 'left';
  g.fillStyle = '#A69FC9';
  g.font = `600 24px Inter, system-ui, sans-serif`;
  g.fillText('GLOBAL TRIVIA CHALLENGE', 72, 162);

  const badge = data.correct ? '✓ GOT IT RIGHT' : data.timedOut ? '⏰ TIME UP' : '✕ SO CLOSE';
  const badgeCol = data.correct ? '#2EE6A6' : data.timedOut ? '#FFC832' : '#FF6B6B';
  const badgeBg = data.correct ? 'rgba(46,230,166,0.16)' : data.timedOut ? 'rgba(255,200,50,0.16)' : 'rgba(255,107,107,0.16)';
  g.font = `800 25px Inter, system-ui, sans-serif`;
  const bw = g.measureText(badge).width + 52;
  rr(g, W - 72 - bw, 82, bw, 54, 27);
  g.fillStyle = badgeBg; g.fill();
  g.lineWidth = 2; g.strokeStyle = badgeCol; g.stroke();
  g.textAlign = 'center'; g.fillStyle = badgeCol;
  g.fillText(badge, W - 72 - bw / 2, 118);

  // Category pill
  g.font = `700 26px Inter, system-ui, sans-serif`;
  const catText = clippedLines(g, `${data.category}${data.context ? ` · ${data.context}` : ''}`, 860, 1)[0];
  const cw = Math.min(920, g.measureText(catText).width + 56);
  rr(g, 72, 198, cw, 54, 27);
  g.fillStyle = 'rgba(255,255,255,0.07)'; g.fill();
  g.lineWidth = 2; g.strokeStyle = 'rgba(255,255,255,0.14)'; g.stroke();
  g.textAlign = 'left'; g.fillStyle = '#FFC832';
  g.fillText(catText, 100, 234);

  // Question frosted card
  g.font = `800 48px ${DISP_FONT}`;
  const qLines = clippedLines(g, data.text, 876, 4);
  const qBoxH = Math.max(150, qLines.length * 60 + 68);
  rr(g, 72, 278, 936, qBoxH, 34);
  g.fillStyle = 'rgba(255,255,255,0.06)'; g.fill();
  g.lineWidth = 2; g.strokeStyle = 'rgba(255,255,255,0.12)'; g.stroke();
  g.fillStyle = '#F7F5FF';
  let y = 342;
  for (const line of qLines) { g.fillText(line, 102, y); y += 60; }

  y = 278 + qBoxH + 28;

  // 4 Aurora options
  data.options.slice(0, 4).forEach((o, i) => {
    const isCorrect = i === data.correctIndex;
    const isPicked = i === data.picked && !isCorrect;
    const fill = isCorrect ? 'rgba(46,230,166,0.18)' : isPicked ? 'rgba(255,107,107,0.18)' : 'rgba(255,255,255,0.055)';
    const stroke = isCorrect ? '#2EE6A6' : isPicked ? '#FF6B6B' : 'rgba(255,255,255,0.12)';
    rr(g, 72, y, 936, 98, 26); g.fillStyle = fill; g.fill();
    g.lineWidth = isCorrect || isPicked ? 3 : 2; g.strokeStyle = stroke; g.stroke();

    rr(g, 96, y + 23, 52, 52, 16);
    g.fillStyle = isCorrect ? '#2EE6A6' : isPicked ? '#FF6B6B' : 'rgba(255,255,255,0.12)'; g.fill();
    g.textAlign = 'center'; g.fillStyle = isCorrect || isPicked ? '#09061A' : '#DDD7FA';
    g.font = `900 24px Inter, system-ui, sans-serif`;
    g.fillText(String.fromCharCode(65 + i), 122, y + 58);

    g.textAlign = 'left';
    g.fillStyle = isCorrect ? '#ECFDF5' : isPicked ? '#FEF2F2' : '#DDD7FA';
    g.font = `700 30px Inter, system-ui, sans-serif`;
    const optLines = clippedLines(g, o.text || '—', 730, 2);
    const startY = y + (optLines.length === 1 ? 59 : 40);
    optLines.forEach((line, li) => g.fillText(line, 170, startY + li * 36));
    if (isCorrect) { g.textAlign = 'right'; g.fillStyle = '#2EE6A6'; g.font = `900 36px Inter, system-ui, sans-serif`; g.fillText('✓', 982, y + 61); }
    else if (isPicked) { g.textAlign = 'right'; g.fillStyle = '#FF6B6B'; g.font = `900 36px Inter, system-ui, sans-serif`; g.fillText('✕', 982, y + 61); }
    y += 114;
  });

  // Did you know explanation card
  const panelY = Math.min(y + 24, 1145);
  const panelH = 340;
  rr(g, 72, panelY, 936, panelH, 34);
  g.fillStyle = 'rgba(255,255,255,0.065)'; g.fill();
  g.lineWidth = 2; g.strokeStyle = 'rgba(255,200,50,0.30)'; g.stroke();
  g.textAlign = 'left'; g.fillStyle = '#FFC832';
  g.font = `800 24px Inter, system-ui, sans-serif`;
  g.fillText('💡 DID YOU KNOW?', 108, panelY + 52);
  g.fillStyle = '#F7F5FF';
  g.font = `500 29px Inter, system-ui, sans-serif`;
  const why = clippedLines(g, data.explanation || 'The correct answer is highlighted above.', 864, 5);
  why.forEach((line, i) => g.fillText(line, 108, panelY + 98 + i * 40));
  if (data.source) {
    g.fillStyle = '#A69FC9'; g.font = `500 22px Inter, system-ui, sans-serif`;
    const source = clippedLines(g, `Source: ${data.source}`, 860, 1)[0];
    g.fillText(source, 108, panelY + panelH - 28);
  }

  // Footer CTA
  g.textAlign = 'center'; g.fillStyle = '#DDD7FA';
  g.font = `700 32px Inter, system-ui, sans-serif`;
  g.fillText('Think fast. Learn daily. Climb the ranks.', 540, 1562);
  const ctaGrad = g.createLinearGradient(260, 1592, 820, 1662);
  ctaGrad.addColorStop(0, '#FFC832'); ctaGrad.addColorStop(1, '#FFA62E');
  rr(g, 260, 1592, 560, 70, 35); g.fillStyle = ctaGrad; g.fill();
  g.fillStyle = '#140E2E'; g.font = `900 29px ${DISP_FONT}`;
  g.fillText('3viago.com', 540, 1638);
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
    ? 'I got this 3VIA-GO question right! 🧠 Can you? I just learned something new.'
    : data.timedOut
      ? 'This 3VIA-GO question stumped me — can you get it? 🧠 I just learned something new.'
      : 'I missed this one on 3VIA-GO — can you get it? 🧠 I just learned something new.';

  useEffect(() => {
    let u = '';
    setBlob(null); setUrl('');
    drawQuestionCard(data)
      .then(b => { if (b) { setBlob(b); u = URL.createObjectURL(b); setUrl(u); } else flash('Could not create the card'); })
      .catch(e => { console.error('Question card generation failed', e); flash('Could not create the card'); });
    return () => { if (u) URL.revokeObjectURL(u); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cardKey]);

  const file = blob ? new File([blob], '3VIA-GO-question.png', { type: 'image/png' }) : undefined;
  const share = async () => { const r = await shareText(text, link, file); if (r === 'copied') flash('Text and link copied'); };
  const download = () => { if (!url) return; const a = document.createElement('a'); a.href = url; a.download = '3VIA-GO-question.png'; a.click(); };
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
  drawAuroraBg(g, W, H);

  // Subtle festive Aurora confetti dots
  const rnd = (i: number) => { const x = Math.sin(i * 999) * 10000; return x - Math.floor(x); };
  const cols = ['#FFC832', '#2EE6A6', '#7C5CFF', '#FF7A59'];
  for (let i = 0; i < 64; i++) {
    g.fillStyle = cols[i % 4];
    g.globalAlpha = 0.25 + rnd(i + 50) * 0.35;
    g.beginPath();
    g.arc(rnd(i) * W, rnd(i + 100) * H, 4 + rnd(i + 200) * 7, 0, Math.PI * 2);
    g.fill();
  }
  g.globalAlpha = 1;

  // Brand header
  drawWordmark(g, 540, 210, 130, 'center');
  g.textAlign = 'center';
  g.fillStyle = '#A69FC9';
  g.font = `700 34px Inter, system-ui, sans-serif`;
  g.fillText('GLOBAL TRIVIA CHALLENGE', 540, 272);

  // Verified payout pill
  rr(g, 270, 326, 540, 66, 33);
  g.fillStyle = 'rgba(46,230,166,0.16)'; g.fill();
  g.lineWidth = 2; g.strokeStyle = 'rgba(46,230,166,0.55)'; g.stroke();
  g.fillStyle = '#2EE6A6'; g.font = `800 30px Inter, system-ui, sans-serif`;
  g.fillText('✓ VERIFIED AIRTIME REWARD', 540, 370);

  // Luminous Gold Recharge Card Voucher (matching Aurora v2 Home voucher!)
  g.save();
  g.shadowColor = 'rgba(255,190,46,0.34)';
  g.shadowBlur = 70;
  g.shadowOffsetY = 24;
  rr(g, 84, 456, 912, 860, 62);
  const vGrad = g.createLinearGradient(84, 456, 996, 1316);
  vGrad.addColorStop(0, '#FFD447');
  vGrad.addColorStop(0.55, '#FFB82E');
  vGrad.addColorStop(1, '#FF9F38');
  g.fillStyle = vGrad;
  g.fill();
  g.restore();

  // Voucher top row
  g.textAlign = 'left';
  g.fillStyle = 'rgba(20,14,46,0.78)';
  g.font = `800 34px Inter, system-ui, sans-serif`;
  g.fillText('AIRTIME PAYOUT', 150, 546);

  // Dark indigo network badge on top-right of voucher
  g.font = `900 34px Inter, system-ui, sans-serif`;
  const nw = Math.max(180, g.measureText(reward.network).width + 72);
  rr(g, 930 - nw, 498, nw, 70, 35);
  g.fillStyle = '#140E2E'; g.fill();
  g.textAlign = 'center'; g.fillStyle = '#FFC832';
  g.fillText(reward.network, 930 - nw / 2, 546);

  // Giant Naira amount
  g.textAlign = 'center';
  g.fillStyle = '#140E2E';
  g.font = `900 280px ${DISP_FONT}`;
  g.fillText(`₦${reward.naira.toLocaleString()}`, 540, 865);

  g.font = `800 62px ${DISP_FONT}`;
  g.fillStyle = 'rgba(20,14,46,0.88)';
  g.fillText('FREE AIRTIME EARNED 🎉', 540, 972);

  // Dashed recharge-card tear line
  g.setLineDash([18, 16]);
  g.strokeStyle = 'rgba(20,14,46,0.28)';
  g.lineWidth = 4;
  g.beginPath(); g.moveTo(148, 1088); g.lineTo(932, 1088); g.stroke();
  g.setLineDash([]);

  // Voucher footer row
  g.textAlign = 'left';
  g.fillStyle = '#140E2E';
  g.font = `800 40px Inter, system-ui, sans-serif`;
  g.fillText(`${user.name.split(' ')[0]} · Level ${user.bestLevel}`, 150, 1218);
  g.textAlign = 'right';
  g.fillStyle = 'rgba(20,14,46,0.78)';
  g.font = `800 36px Inter, system-ui, sans-serif`;
  g.fillText('1,000 coins = ₦100', 930, 1218);

  // Bottom viral invite footer
  g.textAlign = 'center';
  g.fillStyle = '#F7F5FF';
  g.font = `800 60px ${DISP_FONT}`;
  g.fillText('Think fast. Climb the ranks.', 540, 1488);
  g.fillStyle = '#CBC5E8';
  g.font = `600 40px Inter, system-ui, sans-serif`;
  g.fillText('Join with my link — we both get 🪙100 coins', 540, 1564);

  const ctaGrad = g.createLinearGradient(190, 1630, 890, 1742);
  ctaGrad.addColorStop(0, '#FFC832'); ctaGrad.addColorStop(1, '#FFA62E');
  rr(g, 190, 1630, 700, 112, 56); g.fillStyle = ctaGrad; g.fill();
  g.fillStyle = '#140E2E'; g.font = `900 46px ${DISP_FONT}`;
  g.fillText('3viago.com', 540, 1703);

  return new Promise(r => c.toBlob(r, 'image/png'));
}

export function RewardCardSheet({ user, reward, onClose, flash }: { user: TUser; reward: RewardInfo; onClose: () => void; flash: (m: string) => void }) {
  const [blob, setBlob] = useState<Blob | null>(null);
  const [url, setUrl] = useState('');
  const link = inviteLink(user);
  const text = `🎉 I just won ₦${reward.naira} free ${reward.network} airtime on the 3VIA-GO weekly leaderboard! 🧠 Join with my link and we both get 50 bonus points:`;

  useEffect(() => {
    let u = '';
    drawRewardCard(user, reward).then(b => { if (b) { setBlob(b); u = URL.createObjectURL(b); setUrl(u); } });
    return () => { if (u) URL.revokeObjectURL(u); };
  }, [user, reward]);

  const file = blob ? new File([blob], `3VIA-GO-${reward.naira}-airtime.png`, { type: 'image/png' }) : undefined;
  const share = async () => { const r = await shareText(text, link, file); if (r === 'copied') flash('Text and link copied'); };
  const download = () => { if (!url) return; const a = document.createElement('a'); a.href = url; a.download = `3VIA-GO-${reward.naira}-airtime.png`; a.click(); };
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

export const NG_STATES = ['Abia', 'Adamawa', 'Akwa Ibom', 'Anambra', 'Bauchi', 'Bayelsa', 'Benue', 'Borno', 'Cross River', 'Delta', 'Ebonyi', 'Edo', 'Ekiti', 'Enugu', 'FCT Abuja', 'Gombe', 'Imo', 'Jigawa', 'Kaduna', 'Kano', 'Katsina', 'Kebbi', 'Kogi', 'Kwara', 'Lagos', 'Nasarawa', 'Niger', 'Ogun', 'Ondo', 'Osun', 'Oyo', 'Plateau', 'Rivers', 'Sokoto', 'Taraba', 'Yobe', 'Zamfara', 'Diaspora'];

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
      {!loading && rows.length === 0 && <p className="text-sm text-white/60">No rewards yet. Earn 2,000 coins to redeem ₦200 minimum airtime (1,000 coins = ₦100 after), or finish in the weekly top 3!</p>}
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
          <p className="mt-2 text-sm font-bold">We’re glad you’re loving 3VIA-GO!</p>
          <p className="mt-1 text-xs text-white/70">Help your friends & family learn and climb the leaderboards — you both earn ⭐50 points!</p>
          <button
            onClick={() => {
              const link = inviteLink(user);
              const msg = "🧠 I'm loving 3VIA-GO — fast-paced global trivia where you learn and climb the leaderboards! Join with my link and we both get 50 bonus points:";
              void shareText(msg, link).then(r => { if (r === 'copied') flash('Invite link copied!'); });
              onClose();
            }}
            className="mt-4 w-full min-h-[48px] rounded-2xl bg-amber-400 text-slate-900 font-black text-sm"
          >
            📤 Share 3VIA-GO with Friends & Family
          </button>
        </div>
      </Sheet>
    );
  }

  return (
    <Sheet title="⭐ Rate & Feedback" onClose={onClose}>
      <div className="text-center mb-3">
        <p className="text-xs text-white/70 mb-1.5">How are you enjoying 3VIA-GO?</p>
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
    const msg = "🧠 I'm playing 3VIA-GO — fast-paced global trivia! Join with my link and we both get 50 bonus points:";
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
