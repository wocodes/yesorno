import { useEffect, useRef, useState } from 'react';
import confetti from 'canvas-confetti';
import { api } from './TriviaApp';
import type { TUser } from './TriviaApp';
import { PlayerAvatar } from './Presence';
import { WeeklyWinnersShareOverlay } from './WeeklyWinnersCard';

export interface WeeklyWinner {
  rank: number;
  medal: string;
  id: string;
  name: string;
  avatar: string;
  score: number;
  prize: number;
}

export interface WeeklyWinnersInfo {
  weekStart: string;
  weekLabel: string;
  currentWeekLabel: string;
  endsAt: number;
  prizes: number[];
  winners: WeeklyWinner[];
}

// Bump this version to re-announce the winners once more on every device.
const SEEN_FAMILY = '3via_weekly_winners_seen_';
const SEEN_VERSION = 'v2';
const SEEN_PREFIX = `${SEEN_FAMILY}${SEEN_VERSION}_`;
const money = (n: number) => `₦${Math.max(0, Number(n) || 0).toLocaleString()}`;
const coins = (n: number) => Math.max(0, Number(n) || 0).toLocaleString();

function hasSeen(weekStart: string): boolean {
  try { return localStorage.getItem(SEEN_PREFIX + weekStart) === '1'; } catch { return false; }
}

function markSeen(weekStart: string) {
  try {
    for (const key of Object.keys(localStorage)) {
      if (key.startsWith(SEEN_FAMILY) && key !== SEEN_PREFIX + weekStart) localStorage.removeItem(key);
    }
    localStorage.setItem(SEEN_PREFIX + weekStart, '1');
  } catch { /* storage can be unavailable in private modes */ }
}

function celebrate() {
  try {
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
    confetti({ particleCount: 90, spread: 74, origin: { y: 0.7 }, colors: ['#fbbf24', '#f9a8d4', '#c4b5fd', '#6ee7b7'] });
  } catch { /* optional delight */ }
}

export function WeeklyWinnersModal({ token, user, enabled }: {
  token: string | null;
  user: TUser | null;
  enabled: boolean;
}) {
  const [info, setInfo] = useState<WeeklyWinnersInfo | null>(null);
  const [open, setOpen] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);
  const shownWeek = useRef('');

  useEffect(() => {
    setInfo(null);
    setOpen(false);
    setShareOpen(false);
    shownWeek.current = '';
  }, [token, user?.id]);

  useEffect(() => {
    if (!token || !user) return;
    let live = true;
    api<WeeklyWinnersInfo>('weekly_winners', { token })
      .then(r => { if (live) setInfo(r); })
      .catch(() => { /* keep the last successful winners snapshot */ });
    return () => { live = false; };
  }, [token, user?.id, refreshKey]);

  useEffect(() => {
    if (!info?.endsAt) return;
    const delay = Math.max(60000, info.endsAt * 1000 - Date.now() + 1500);
    const timer = setTimeout(() => setRefreshKey(k => k + 1), delay);
    return () => clearTimeout(timer);
  }, [info?.weekStart, info?.endsAt]);

  useEffect(() => {
    const onVisible = () => {
      if (document.visibilityState === 'visible' && info?.endsAt && Date.now() >= info.endsAt * 1000) {
        setRefreshKey(k => k + 1);
      }
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => document.removeEventListener('visibilitychange', onVisible);
  }, [info?.endsAt]);

  useEffect(() => {
    if (!enabled || !user || !info?.weekStart || info.winners.length === 0) return;
    if (shownWeek.current === info.weekStart || hasSeen(info.weekStart)) return;
    shownWeek.current = info.weekStart;
    markSeen(info.weekStart);
    setOpen(true);
    celebrate();
  }, [enabled, user?.id, info?.weekStart, info?.winners.length]);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      if (shareOpen) setShareOpen(false);
      else setOpen(false);
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open, shareOpen]);

  if (!token || !user || !info || !open || info.winners.length === 0) return null;

  const champion = info.winners[0];
  const rest = info.winners.slice(1);
  const close = () => { setShareOpen(false); setOpen(false); };
  const self = (winner: WeeklyWinner) => winner.id === user.id;

  return (
    <>
    <div
      className="fixed inset-0 z-[82] flex items-end justify-center bg-black/75 p-3 backdrop-blur-sm sm:items-center"
      role="dialog"
      aria-modal="true"
      aria-labelledby="weekly-winners-title"
      onClick={close}
    >
      <div
        className="relative max-h-[92vh] w-full max-w-md overflow-y-auto overscroll-contain rounded-[28px] border border-amber-300/25 bg-[#120d2a] text-white shadow-2xl shadow-amber-500/15"
        onClick={event => event.stopPropagation()}
      >
        <div className="pointer-events-none absolute inset-x-0 top-0 h-52 bg-[radial-gradient(circle_at_50%_0%,rgba(251,191,36,.28),transparent_68%)]" />
        <div className="relative px-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-5 sm:px-5">
          <div className="flex items-start gap-3">
            <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-gradient-to-br from-amber-300 to-orange-500 text-2xl text-slate-900 shadow-lg shadow-amber-500/25" aria-hidden="true">🏆</span>
            <div className="min-w-0 flex-1">
              <div className="text-[10px] font-black uppercase tracking-[.2em] text-amber-300">New week · new race</div>
              <h2 id="weekly-winners-title" className="mt-0.5 text-2xl font-black leading-tight tracking-tight">Last week's winners</h2>
              <p className="mt-0.5 text-[11px] leading-relaxed text-white/55">{info.weekLabel} · Top 3 airtime prizes</p>
            </div>
            <button
              type="button"
              onClick={close}
              aria-label="Dismiss last week's winners"
              className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-white/5 text-sm text-white/45 transition hover:bg-white/10 hover:text-white/80"
            >
              ✕
            </button>
          </div>

          <div className="relative mt-4 overflow-hidden rounded-3xl border border-amber-300/35 bg-gradient-to-br from-amber-400/25 via-yellow-300/10 to-orange-500/15 p-4 shadow-xl shadow-amber-500/10">
            <div className="pointer-events-none absolute -right-10 -top-12 h-36 w-36 rounded-full bg-amber-300/20 blur-3xl" />
            <div className="relative flex items-center gap-3">
              <div className="relative shrink-0">
                <PlayerAvatar
                  src={champion.avatar}
                  name={champion.name}
                  className="h-16 w-16 ring-2 ring-amber-300/80"
                  dotSize="h-3 w-3"
                />
                <span className="absolute -left-2 -top-3 text-2xl drop-shadow" aria-hidden="true">👑</span>
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5">
                  <span className="text-[10px] font-black uppercase tracking-[.16em] text-amber-200/90">🥇 Champion</span>
                  {self(champion) && <span className="rounded-full bg-emerald-400/20 px-1.5 py-0.5 text-[9px] font-black text-emerald-200">YOU</span>}
                </div>
                <div className="mt-0.5 truncate text-lg font-black leading-tight">{champion.name}</div>
                <div className="mt-0.5 truncate text-xs font-semibold text-white/60">🪙 {coins(champion.score)} coins</div>
              </div>
              <div className="shrink-0 rounded-2xl bg-amber-300 px-3 py-2 text-right text-slate-900 shadow-lg shadow-amber-500/20">
                <div className="text-[8px] font-black uppercase tracking-wider opacity-70">Prize</div>
                <div className="text-sm font-black leading-tight">{money(champion.prize)}</div>
                <div className="text-[9px] font-bold opacity-70">airtime</div>
              </div>
            </div>
          </div>

          {rest.length > 0 && (
            <div className="mt-2 flex gap-2">
              {rest.map(winner => (
                <div
                  key={winner.id || winner.rank}
                  className={`min-w-0 flex-1 rounded-2xl border p-3 text-center ${
                    winner.rank === 2
                      ? 'border-slate-200/25 bg-gradient-to-b from-slate-200/15 to-slate-400/5'
                      : 'border-orange-300/25 bg-gradient-to-b from-orange-400/15 to-amber-700/5'
                  }`}
                >
                  <div className="text-xl leading-none" aria-hidden="true">{winner.medal}</div>
                  <PlayerAvatar src={winner.avatar} name={winner.name} className="mx-auto mt-1.5 h-10 w-10 ring-1 ring-white/20" />
                  <div className="mt-1.5 flex items-center justify-center gap-1">
                    <span className="truncate text-xs font-black">{winner.name}</span>
                    {self(winner) && <span className="rounded-full bg-emerald-400/20 px-1 py-0.5 text-[8px] font-black text-emerald-200">YOU</span>}
                  </div>
                  <div className="mt-0.5 truncate text-[10px] font-semibold text-white/50">🪙 {coins(winner.score)}</div>
                  <div className={`mt-1.5 rounded-lg py-1 text-[10px] font-black ${
                    winner.rank === 2 ? 'bg-slate-200/15 text-slate-100' : 'bg-orange-300/15 text-orange-100'
                  }`}>
                    {money(winner.prize)} airtime
                  </div>
                </div>
              ))}
            </div>
          )}

          <div className="mt-4 rounded-2xl border border-white/10 bg-white/[.04] px-3 py-2.5 text-center">
            <div className="text-[9px] font-black uppercase tracking-[.18em] text-white/40">This week is live</div>
            <div className="mt-0.5 text-xs font-black text-white/90">{info.currentWeekLabel}</div>
            <div className="mt-1 text-[10px] leading-relaxed text-white/55">
              Top 3 win airtime again: 🥇 {money(info.prizes?.[0] ?? 0)} · 🥈 {money(info.prizes?.[1] ?? 0)} · 🥉 {money(info.prizes?.[2] ?? 0)}
            </div>
          </div>

          <button
            type="button"
            onClick={() => setShareOpen(true)}
            className="mt-3 flex min-h-[52px] w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-amber-300 via-yellow-300 to-orange-400 text-sm font-black text-slate-900 shadow-lg shadow-amber-500/20 transition active:scale-[.99]"
          >
            <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M4 12v7a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-7" /><path d="M12 16V3" /><path d="m8 7 4-4 4 4" />
            </svg>
            Share winners card
          </button>
          <p className="mt-1.5 text-center text-[10px] text-white/35">Invites friends to play, learn &amp; earn — 100% free</p>
          <button
            type="button"
            onClick={close}
            className="mt-2 min-h-[46px] w-full rounded-2xl border border-white/10 bg-white/5 text-xs font-bold text-white/60 transition hover:bg-white/10 hover:text-white/80"
          >
            Got it
          </button>
        </div>
      </div>
    </div>
    {shareOpen && <WeeklyWinnersShareOverlay info={info} user={user} onClose={() => setShareOpen(false)} />}
    </>
  );
}
