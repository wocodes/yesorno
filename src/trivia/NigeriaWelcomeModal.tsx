import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Play, Sparkles, Trophy, X } from 'lucide-react';
import type { TUser } from './TriviaApp';

function seenKey(userId: string) {
  return `3via_ng_prize_welcome_${userId}`;
}

export function NigeriaWelcomeModal({
  user,
  enabled,
  onStartPlay,
}: {
  user: TUser | null;
  enabled: boolean;
  onStartPlay: () => void;
}) {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!enabled || !user) return;
    if (!user.isNewAccount || user.countryCode !== 'NG') return;
    try {
      if (localStorage.getItem(seenKey(user.id)) === '1') return;
    } catch {
      /* ignore */
    }
    const t = window.setTimeout(() => setOpen(true), 250);
    return () => clearTimeout(t);
  }, [enabled, user?.id, user?.isNewAccount, user?.countryCode]);

  if (!open || !user) return null;

  const dismiss = () => {
    try {
      localStorage.setItem(seenKey(user.id), '1');
    } catch {
      /* ignore */
    }
    setOpen(false);
  };

  const handlePlay = () => {
    dismiss();
    onStartPlay();
  };

  const firstName = (user.name || 'Champ').split(' ')[0];

  const modal = (
    <div className="fixed inset-0 z-[82] bg-black/75 backdrop-blur-md grid place-items-center p-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Win Weekly Airtime Prizes"
        className="v2-pop relative w-full max-w-sm rounded-[28px] bg-[#120D2D] border border-[#FFC832]/55 p-6 text-center text-white overflow-hidden shadow-2xl shadow-amber-500/20"
      >
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(280px_180px_at_50%_0%,rgba(255,200,50,.28),transparent_70%)]" />
        <button
          type="button"
          onClick={dismiss}
          aria-label="Close"
          className="absolute right-3.5 top-3.5 z-20 w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 grid place-items-center text-white/75 active:scale-95 transition"
        >
          <X className="w-4 h-4" />
        </button>

        <div className="relative z-10 grid gap-4">
          <div className="mx-auto inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#FFC832]/20 border border-[#FFC832]/45 text-[#FFC832] text-[11px] font-extrabold uppercase tracking-wider">
            <Sparkles className="w-3.5 h-3.5" /> 🇳🇬 Nigeria Weekly Prizes
          </div>

          <div className="mx-auto w-16 h-16 rounded-2xl bg-gradient-to-br from-[#FFD447] via-[#FFB82E] to-[#FF8A2B] text-[#140E2E] grid place-items-center shadow-lg shadow-amber-500/30">
            <Trophy className="w-9 h-9" />
          </div>

          <div>
            <h2 className="v2-font-disp text-2xl font-extrabold leading-tight">
              Welcome, {firstName}! Win Weekly Prizes 🏆
            </h2>
            <p className="mt-2 text-xs leading-relaxed text-[#CBC5E8]">
              Start playing now and climb the <b className="text-white">Nigeria Weekly Leaderboard</b> — the Top 3 players every week win instant airtime!
            </p>
          </div>

          <div className="grid grid-cols-3 gap-2">
            <div className="rounded-2xl bg-gradient-to-b from-[#FFC832]/25 to-[#FFC832]/10 border border-[#FFC832]/45 py-2.5 px-1.5">
              <div className="text-lg">🥇</div>
              <div className="text-[10px] font-bold text-[#FFD966] uppercase">1st</div>
              <div className="v2-font-disp text-sm font-extrabold text-white">₦2,000</div>
            </div>
            <div className="rounded-2xl bg-white/[0.06] border border-white/15 py-2.5 px-1.5">
              <div className="text-lg">🥈</div>
              <div className="text-[10px] font-bold text-white/70 uppercase">2nd</div>
              <div className="v2-font-disp text-sm font-extrabold text-white">₦1,000</div>
            </div>
            <div className="rounded-2xl bg-white/[0.06] border border-white/15 py-2.5 px-1.5">
              <div className="text-lg">🥉</div>
              <div className="text-[10px] font-bold text-amber-200/80 uppercase">3rd</div>
              <div className="v2-font-disp text-sm font-extrabold text-white">₦500</div>
            </div>
          </div>

          <p className="text-[11px] text-[#A69FC9]">
            Resets every Monday at 12:00 AM WAT · 100% free to play
          </p>

          <div className="grid gap-2">
            <button
              type="button"
              onClick={handlePlay}
              className="min-h-[52px] rounded-[18px] bg-gradient-to-r from-[#FFD447] via-[#FFC832] to-[#FFA62E] text-[#140E2E] font-extrabold text-sm shadow-lg shadow-amber-500/25 active:scale-95 transition inline-flex items-center justify-center gap-2"
            >
              <Play className="w-4 h-4 fill-current" /> Start Playing Now
            </button>
            <button
              type="button"
              onClick={dismiss}
              className="min-h-[38px] rounded-[14px] text-xs font-bold text-white/60 hover:text-white/85 transition"
            >
              Maybe later
            </button>
          </div>
        </div>
      </div>
    </div>
  );

  return typeof document !== 'undefined' ? createPortal(modal, document.body) : modal;
}
