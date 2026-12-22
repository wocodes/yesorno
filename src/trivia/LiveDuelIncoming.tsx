import { useEffect, useRef, useState } from 'react';
import { Swords, Sparkles, Clock, X } from 'lucide-react';
import { api } from './TriviaApp';
import { CATEGORY_EMOJI } from './categories';
import { PlayerAvatar } from './Presence';
import { play } from './sound';
import { speakHost } from './voice';
import { GoldCoin } from './CoinIcon';
import { isNigeria } from './countries';

export interface IncomingDuelInvite {
  code: string;
  category: string;
  level: number;
  prizeCoins: number;
  isRandom?: boolean;
  playingAs?: { name: string; avatar: string; state: string } | null;
  expiresIn: number;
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
  busyPlaying,
  onAccept,
  flash,
}: {
  token: string | null;
  countryCode?: string;
  busyPlaying: boolean;
  onAccept: (code: string) => void;
  flash: (m: string) => void;
}) {
  const ng = isNigeria(countryCode);
  const [invite, setInvite] = useState<IncomingDuelInvite | null>(null);
  const [dismissedCode, setDismissedCode] = useState<string>('');
  const [busy, setBusy] = useState(false);
  const alertedCodeRef = useRef<string>('');

  useEffect(() => {
    if (!token) { setInvite(null); return; }
    let alive = true;
    const poll = () => {
      if (document.visibilityState !== 'visible') return;
      void api<{ incoming: IncomingDuelInvite | null }>('live_duel_incoming', { token })
        .then(r => {
          if (!alive) return;
          const inc = r.incoming;
          if (!inc || inc.code === dismissedCode) {
            setInvite(null);
            return;
          }
          setInvite(inc);
          if (alertedCodeRef.current !== inc.code) {
            alertedCodeRef.current = inc.code;
            if (!busyPlaying) {
              play('start');
              speakHost('duel_incoming');
              navigator.vibrate?.([35, 45, 35]);
            } else {
              play('coin');
              navigator.vibrate?.(18);
            }
          }
        })
        .catch(() => undefined);
    };
    poll();
    const t = window.setInterval(poll, 3500);
    return () => { alive = false; clearInterval(t); };
  }, [token, dismissedCode, busyPlaying]);

  if (!invite || !token) return null;

  const accept = async () => {
    if (busy) return;
    setBusy(true);
    try {
      await api('live_duel_respond', { token, body: { code: invite.code, action: 'accept' } });
      const code = invite.code;
      setDismissedCode(code);
      setInvite(null);
      onAccept(code);
    } catch (e: any) {
      flash(e.message || 'Duel invite expired');
      setDismissedCode(invite.code);
      setInvite(null);
    }
    setBusy(false);
  };

  const decline = async () => {
    if (busy) return;
    setBusy(true);
    try {
      await api('live_duel_respond', { token, body: { code: invite.code, action: 'decline' } });
    } catch { /* ignore */ }
    setDismissedCode(invite.code);
    setInvite(null);
    setBusy(false);
  };

  // SUBTLE NON-INTERRUPTING BANNER when player is busy in a round/challenge
  if (busyPlaying) {
    return (
      <div className="fixed top-3 inset-x-3 z-[65] max-w-md mx-auto v2-pop">
        <div className="flex items-center gap-2.5 rounded-2xl bg-[#140E2E]/95 backdrop-blur-xl border border-[#FFC832]/50 px-3 py-2 shadow-2xl">
          <PlayerAvatar src={invite.challenger.avatar} name={invite.challenger.name} online className="w-8 h-8 shrink-0 ring-2 ring-[#FFC832]" />
          <div className="min-w-0 flex-1 text-left">
            <div className="text-xs font-extrabold text-white truncate">
              ⚔️ {invite.challenger.name} wants to duel!
            </div>
            <div className="text-[10px] font-bold text-[#FFC832] truncate">
              {invite.category} · {ng ? `🪙${invite.prizeCoins}` : `⭐${invite.prizeCoins} pts`}{invite.playingAs ? ` · As ${invite.playingAs.name}` : ''}
            </div>
          </div>
          <button
            type="button"
            disabled={busy}
            onClick={accept}
            className="shrink-0 px-2.5 py-1.5 rounded-xl bg-[#FFC832] text-[#140E2E] text-[11px] font-extrabold active:scale-95 transition"
          >
            Accept
          </button>
          <button
            type="button"
            onClick={() => setDismissedCode(invite.code)}
            aria-label="Dismiss duel notification"
            className="p-1 text-white/50 hover:text-white"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>
    );
  }

  // VERY OBVIOUS, EXCITING FULL-ATTENTION AURORA BATTLE MODAL when idle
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
          <div className="mx-auto flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#FFC832]/20 border border-[#FFC832]/45 text-[#FFC832] text-[11px] font-extrabold uppercase tracking-wider">
            <Sparkles className="w-3.5 h-3.5" /> Live Duel Challenge!
          </div>

          <div className="relative mx-auto">
            <PlayerAvatar src={invite.challenger.avatar} name={invite.challenger.name} online className="w-20 h-20 ring-4 ring-[#FFC832]" />
            <span className="duel-swords-bounce absolute -bottom-2 -right-2 w-9 h-9 rounded-full bg-gradient-to-br from-[#FFC832] to-[#FF7A59] text-[#140E2E] grid place-items-center shadow-lg">
              <Swords className="w-5 h-5" />
            </span>
          </div>

          <div>
            <h2 className="v2-font-disp text-2xl font-extrabold leading-tight">
              {invite.challenger.name} challenged you!
            </h2>
            <p className="mt-1 text-xs font-semibold text-[#CBC5E8]">
              {CATEGORY_EMOJI[invite.category] || '🧠'} {invite.category} · Level {invite.level} · 5 Live Rounds
            </p>
            {invite.playingAs && (
              <div className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-[#7C5CFF]/20 border border-[#7C5CFF]/40 px-3 py-1 text-[11px] font-bold text-[#DDD7FA]">
                <span>🎭 Quick Match as <b>{invite.playingAs.name}</b> ({invite.playingAs.state})</span>
              </div>
            )}
          </div>

          <div className="rounded-[18px] bg-gradient-to-r from-[#FFD447] to-[#FFA62E] p-3 text-[#140E2E]">
            <div className="text-[10px] font-extrabold uppercase tracking-wider opacity-80">Instant Reward</div>
            <div className="v2-font-disp text-xl font-extrabold inline-flex items-center justify-center gap-1.5">
              {ng ? <>🏆 Winner gets <GoldCoin className="w-5 h-5" />{invite.prizeCoins} coins</> : <>🏆 Winner gets ⭐ {invite.prizeCoins} points</>}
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
              className="min-h-[54px] rounded-[18px] bg-gradient-to-r from-[#2EE6A6] to-[#10B981] text-[#09061A] font-extrabold text-base shadow-lg shadow-emerald-500/25 active:scale-95 transition inline-flex items-center justify-center gap-2"
            >
              <Swords className="w-5 h-5" /> {busy ? 'Joining…' : 'Accept & Battle!'}
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={decline}
              className="min-h-[42px] rounded-[14px] bg-white/10 hover:bg-white/15 text-xs font-bold text-white/75 active:scale-95 transition"
            >
              Decline
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
