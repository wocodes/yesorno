import { useCallback, useEffect, useRef, useState } from 'react';
import { Swords, Sparkles, Clock } from 'lucide-react';
import { api } from './TriviaApp';
import type { RunState } from './TriviaApp';
import { CATEGORY_EMOJI } from './categories';
import { PlayerAvatar } from './Presence';
import { play } from './sound';
import { speakHost } from './voice';

export interface IncomingDuelInvite {
  code: string;
  category: string;
  level: number;
  prizeCoins: number;
  isRandom?: boolean;
  playingAs?: { name: string; avatar: string; state: string; realName?: string } | null;
  expiresIn: number;
  challenger: {
    id: string;
    name: string;
    avatar: string;
    online: boolean;
  };
}

export interface QueuedDuel {
  code: string;
  category: string;
  level: number;
  prizeCoins: number;
  playingAs?: { name: string; avatar: string; state: string; realName?: string } | null;
  challenger: {
    id: string;
    name: string;
    avatar: string;
    online: boolean;
  };
}

const INVITE_CSS = `
@keyframes duel-inv-glow { 0%, 100% { box-shadow: 0 0 0 2px rgba(255,200,50,.5), 0 20px 60px rgba(124,92,255,.45); } 50% { box-shadow: 0 0 0 4px rgba(255,200,50,.9), 0 24px 72px rgba(255,166,46,.55); } }
@keyframes duel-swords-bounce { 0%, 100% { transform: scale(1) rotate(-6deg); } 50% { transform: scale(1.14) rotate(6deg); } }
.duel-inv-card { animation: duel-inv-glow 1.8s ease-in-out infinite; }
.duel-swords-bounce { animation: duel-swords-bounce 1.2s ease-in-out infinite; }
`;

export function LiveDuelIncoming({
  token,
  countryCode,
  isMidRun,
  inDuel,
  onRun,
  onAccept,
  flash,
}: {
  token: string | null;
  countryCode?: string;
  isMidRun: boolean;
  inDuel?: boolean;
  onRun?: (s: RunState) => void;
  onAccept: (code: string) => void;
  flash: (m: string) => void;
}) {
  void countryCode;
  const [invite, setInvite] = useState<IncomingDuelInvite | null>(null);
  const [queued, setQueued] = useState<QueuedDuel | null>(null);
  const [dismissedCode, setDismissedCode] = useState<string>('');
  const [busy, setBusy] = useState(false);
  const alertedCodeRef = useRef<string>('');
  const hadInviteRef = useRef(false);
  const wasMidRunRef = useRef(isMidRun);
  const startingQueuedRef = useRef(false);
  const onRunRef = useRef(onRun);
  onRunRef.current = onRun;

  useEffect(() => {
    if (!token) { setInvite(null); setQueued(null); hadInviteRef.current = false; return; }
    let alive = true;
    const poll = () => {
      if (document.visibilityState !== 'visible') return;
      void api<{ incoming: IncomingDuelInvite | null; queued?: QueuedDuel | null; run?: RunState | null }>('live_duel_incoming', { token })
        .then(r => {
          if (!alive) return;
          const inc = r.incoming && r.incoming.code !== dismissedCode ? r.incoming : null;
          setInvite(inc);
          setQueued(r.queued || null);
          // Sync target's run whenever an invite arrives (auto-pause) or expires (auto-resume)
          if (r.run && (inc || hadInviteRef.current)) {
            onRunRef.current?.(r.run);
          }
          hadInviteRef.current = Boolean(inc);
          if (inc && alertedCodeRef.current !== inc.code) {
            alertedCodeRef.current = inc.code;
            play('start');
            speakHost('duel_incoming');
            navigator.vibrate?.([35, 45, 35]);
          }
        })
        .catch(() => undefined);
    };
    poll();
    const t = window.setInterval(poll, 5000);
    return () => { alive = false; clearInterval(t); };
  }, [token, dismissedCode]);

  const enterQueuedDuel = useCallback(async (q: QueuedDuel) => {
    if (!token || startingQueuedRef.current) return;
    startingQueuedRef.current = true;
    setBusy(true);
    try {
      const r = await api<{ run?: RunState | null }>('live_duel_respond', {
        token,
        body: { code: q.code, action: 'start' },
      });
      if (r.run) onRunRef.current?.(r.run);
      setQueued(null);
      onAccept(q.code);
    } catch (e: any) {
      flash(e?.message || 'Duel is no longer available');
      setQueued(null);
    }
    setBusy(false);
    startingQueuedRef.current = false;
  }, [token, onAccept, flash]);

  // Auto-launch the queued duel the moment the player finishes/ends their current run!
  useEffect(() => {
    const justFinishedRun = wasMidRunRef.current && !isMidRun;
    wasMidRunRef.current = isMidRun;
    if (queued && !inDuel && (justFinishedRun || !isMidRun)) {
      void enterQueuedDuel(queued);
    }
  }, [queued, isMidRun, inDuel, enterQueuedDuel]);

  const accept = async () => {
    if (!invite || !token || busy) return;
    setBusy(true);
    try {
      const defer = isMidRun;
      const r = await api<{ run?: RunState | null }>('live_duel_respond', {
        token,
        body: { code: invite.code, action: 'accept', defer },
      });
      if (r.run) onRunRef.current?.(r.run);
      const code = invite.code;
      setDismissedCode(code);
      if (defer) {
        setQueued({
          code: invite.code,
          category: invite.category,
          level: invite.level,
          prizeCoins: invite.prizeCoins,
          playingAs: invite.playingAs,
          challenger: invite.challenger,
        });
        setInvite(null);
        flash(`⚔️ Duel accepted! Finish your run — battle with ${invite.challenger.name} starts right after.`);
      } else {
        setInvite(null);
        onAccept(code);
      }
    } catch (e: any) {
      flash(e.message || 'Duel invite expired');
      setDismissedCode(invite.code);
      setInvite(null);
    }
    setBusy(false);
  };

  const decline = async () => {
    if (!invite || !token || busy) return;
    setBusy(true);
    try {
      const r = await api<{ run?: RunState | null }>('live_duel_respond', {
        token,
        body: { code: invite.code, action: 'decline' },
      });
      if (r.run) onRunRef.current?.(r.run);
    } catch { /* ignore */ }
    setDismissedCode(invite.code);
    setInvite(null);
    setBusy(false);
  };

  // Compact floating pill while player is finishing their run with an accepted duel queued
  if (!invite && queued && isMidRun && !inDuel) {
    return (
      <div className="fixed top-3 inset-x-3 z-[65] max-w-md mx-auto v2-pop">
        <div className="flex items-center gap-2.5 rounded-2xl bg-[#140E2E]/95 backdrop-blur-xl border border-[#2EE6A6]/55 px-3 py-2 shadow-2xl shadow-emerald-500/15">
          <PlayerAvatar src={queued.challenger.avatar} name={queued.challenger.name} online className="w-8 h-8 shrink-0 ring-2 ring-[#2EE6A6]" />
          <div className="min-w-0 flex-1 text-left">
            <div className="text-xs font-extrabold text-[#2EE6A6] truncate">
              ⚔️ Duel vs {queued.challenger.name} queued
            </div>
            <div className="text-[10px] font-semibold text-white/70 truncate">
              {queued.playingAs
                ? `🎭 Playing as ${queued.playingAs.name} · Auto-starts after run`
                : 'Auto-starts when your run ends'}
            </div>
          </div>
          <button
            type="button"
            disabled={busy}
            onClick={() => void enterQueuedDuel(queued)}
            className="shrink-0 px-3 py-1.5 rounded-xl bg-gradient-to-r from-[#2EE6A6] to-[#10B981] text-[#09061A] text-[11px] font-extrabold active:scale-95 transition disabled:opacity-50"
          >
            Enter Now ▶
          </button>
        </div>
      </div>
    );
  }

  if (!invite || !token) return null;

  // FULL AURORA MODAL OVERLAY (even when mid-question — question timer is auto-paused!)
  return (
    <div className="fixed inset-0 z-[85] bg-black/75 backdrop-blur-md grid place-items-center p-4">
      <style>{INVITE_CSS}</style>
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Incoming live duel challenge"
        className="duel-inv-card v2-pop relative w-full max-w-sm rounded-[28px] bg-[#120D2D] border border-[#FFC832]/60 p-6 text-center text-white overflow-hidden"
      >
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(280px_180px_at_50%_0%,rgba(124,92,255,.35),transparent_70%)]" />
        <div className="relative z-10 grid gap-4">
          <div className="mx-auto flex flex-col items-center gap-1.5">
            <div className="flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#FFC832]/20 border border-[#FFC832]/45 text-[#FFC832] text-[11px] font-extrabold uppercase tracking-wider">
              <Sparkles className="w-3.5 h-3.5" /> Live Duel Challenge!
            </div>
            {isMidRun && (
              <span className="px-2.5 py-0.5 rounded-full bg-[#7C5CFF]/25 border border-[#B8A6FF]/35 text-[10px] font-bold text-[#DDD7FA]">
                ⏸ Your question timer is paused
              </span>
            )}
          </div>

          {invite.playingAs ? (
            <div className="flex items-center justify-center gap-4">
              <div className="flex flex-col items-center gap-1">
                <PlayerAvatar src={invite.challenger.avatar} name={invite.challenger.name} online className="w-16 h-16 ring-3 ring-[#FFC832]" />
                <span className="text-[11px] font-extrabold truncate max-w-[96px]">{invite.challenger.name}</span>
              </div>
              <span className="duel-swords-bounce w-9 h-9 rounded-full bg-gradient-to-br from-[#FFC832] to-[#FF7A59] text-[#140E2E] grid place-items-center shadow-lg shrink-0">
                <Swords className="w-5 h-5" />
              </span>
              <div className="flex flex-col items-center gap-1">
                <PlayerAvatar src={invite.playingAs.avatar} name={invite.playingAs.name} online className="w-16 h-16 ring-3 ring-[#2EE6A6]" />
                <span className="text-[11px] font-extrabold truncate max-w-[96px]">{invite.playingAs.name}</span>
                {invite.playingAs.state && <span className="text-[9px] text-[#A69FC9] -mt-0.5">{invite.playingAs.state}</span>}
              </div>
            </div>
          ) : (
            <div className="relative mx-auto">
              <PlayerAvatar src={invite.challenger.avatar} name={invite.challenger.name} online className="w-20 h-20 ring-4 ring-[#FFC832]" />
              <span className="duel-swords-bounce absolute -bottom-2 -right-2 w-9 h-9 rounded-full bg-gradient-to-br from-[#FFC832] to-[#FF7A59] text-[#140E2E] grid place-items-center shadow-lg">
                <Swords className="w-5 h-5" />
              </span>
            </div>
          )}

          <div>
            <h2 className="v2-font-disp text-2xl font-extrabold leading-tight">
              {invite.playingAs
                ? `${invite.challenger.name} vs ${invite.playingAs.name}`
                : `${invite.challenger.name} challenged you!`}
            </h2>
            <p className="mt-1 text-xs font-semibold text-[#CBC5E8]">
              {CATEGORY_EMOJI[invite.category] || '🧠'} {invite.category} · Level {invite.level} · 5 Live Rounds
            </p>
            {invite.playingAs && (
              <div className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-[#7C5CFF]/20 border border-[#7C5CFF]/40 px-3 py-1 text-[11px] font-semibold text-[#DDD7FA]">
                <span>🎭 Hey {invite.playingAs.realName || 'William'}, you’re playing as <b className="text-white">{invite.playingAs.name}</b>{invite.playingAs.state ? ` (${invite.playingAs.state})` : ''}</span>
              </div>
            )}
          </div>

          <div className="rounded-[18px] bg-gradient-to-r from-[#FFD447] to-[#FFA62E] p-3 text-[#140E2E]">
            <div className="text-[10px] font-extrabold uppercase tracking-wider opacity-80">Instant Reward</div>
            <div className="v2-font-disp text-xl font-extrabold inline-flex items-center justify-center gap-1.5">
              🏆 Winner gets ⭐ {invite.prizeCoins} points
            </div>
          </div>

          <div className="inline-flex items-center justify-center gap-1.5 text-[11px] font-bold text-[#A69FC9]">
            <Clock className="w-3.5 h-3.5 text-[#FFC832]" /> Expires in {invite.expiresIn}s
          </div>

          <div className="grid gap-2">
            <button
              type="button"
              disabled={busy}
              onClick={accept}
              className="min-h-[54px] rounded-[18px] bg-gradient-to-r from-[#2EE6A6] to-[#10B981] text-[#09061A] font-extrabold text-sm shadow-lg shadow-emerald-500/25 active:scale-95 transition inline-flex items-center justify-center gap-2 px-4"
            >
              <Swords className="w-5 h-5 shrink-0" />
              {busy
                ? 'Joining…'
                : isMidRun
                  ? 'Accept & Finish My Run First'
                  : 'Accept & Battle!'}
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={decline}
              className="min-h-[42px] rounded-[14px] bg-white/10 hover:bg-white/15 text-xs font-bold text-white/75 active:scale-95 transition"
            >
              {isMidRun ? 'Decline & Resume Question' : 'Decline'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
