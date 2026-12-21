import { motion, useReducedMotion } from 'framer-motion';
import type { RunState, TUser } from './TriviaApp';
import { AnimatedNumber } from './Juice';
import { EASE_OUT, useUIV2 } from './motion';

function nextLevelFor(bestLevel: number) {
  if (bestLevel >= 15) return 16;
  if (bestLevel >= 10) return 11;
  if (bestLevel >= 5) return 6;
  return 1;
}

export function ChampionBanner({ repeat: _repeat = false }: { repeat?: boolean }) {
  return (
    <div role="status" className="mt-3 rounded-2xl border border-amber-400/55 bg-gradient-to-r from-amber-400/25 via-orange-400/20 to-fuchsia-500/20 p-3.5 text-center shadow-lg shadow-amber-500/15">
      <p className="text-base font-black text-amber-200">👑🏆 3VIA-GO CHAMPION — Level 15 Conquered!</p>
      <p className="mt-1 text-xs font-bold text-white/80">
        Elite status unlocked! Share your crown and keep your streak going.
      </p>
    </div>
  );
}

export function RunRecap({
  run,
  user,
  champion = false,
  onPlayAgain,
  onShare,
  onMenu,
  busy = false,
  neo = false,
}: {
  run: RunState;
  user: TUser;
  champion?: boolean;
  onPlayAgain: () => void;
  onShare: () => void;
  onMenu: () => void;
  busy?: boolean;
  neo?: boolean;
}) {
  const v2 = useUIV2();
  const reduced = useReducedMotion();
  const summary = run.summary;
  const currentUser = run.user || user;
  const completed = summary?.completedLevel ?? Math.max(0, run.level - 1);
  const startBest = summary?.startBest ?? currentUser.bestLevel;
  const newBest = summary?.newBest ?? completed > startBest;
  const levelsFromBest = summary?.levelsFromBest ?? Math.max(0, startBest - completed);
  const earned = summary?.earned ?? 0;
  const correct = summary?.correct ?? 0;
  const answered = summary?.answered ?? 0;
  const bestCombo = summary?.bestCombo ?? 0;
  const banked = run.status === 'banked';
  const nextLevel = nextLevelFor(currentUser.bestLevel);
  const glass = neo ? 'nv-glass' : 'border border-white/15 bg-white/5';
  const statBg = neo ? 'bg-white/5' : 'bg-white/10';

  let title = banked ? '✅ Run banked' : champion ? '🏆 Champion run' : 'Run complete';
  let subtitle = banked
    ? 'Safe at the checkpoint. Your coins are secured.'
    : champion
      ? 'You conquered all 15 levels.'
      : completed > 0
        ? `You cleared ${completed} level${completed === 1 ? '' : 's'}.`
        : 'Your run ended on Level 1.';

  if (banked && (summary?.bankBonus ?? 0) > 0) {
    subtitle = `Checkpoint bonus +${summary?.bankBonus} coins secured.`;
  }

  let nearMiss = '';
  if (newBest && completed > 0) nearMiss = `🎉 New personal best — Level ${completed}!`;
  else if (startBest > 0 && levelsFromBest === 0) nearMiss = `You matched your best — Level ${startBest}. One more to beat it.`;
  else if (startBest > 0 && levelsFromBest > 0) nearMiss = `${levelsFromBest} level${levelsFromBest === 1 ? '' : 's'} from your best — Level ${startBest}.`;

  return (
    <motion.div
      role="status"
      aria-live="polite"
      className={`mt-3 rounded-3xl p-4 text-left ${glass}`}
      initial={v2 && !reduced ? { opacity: 0, y: 16, scale: 0.985 } : false}
      animate={v2 ? { opacity: 1, y: 0, scale: 1 } : undefined}
      transition={{ duration: 0.36, ease: EASE_OUT }}
    >
      <p className="text-lg font-black">{title}</p>
      <p className="mt-1 text-sm text-white/65">{subtitle}</p>
      {nearMiss && <p className="mt-2 text-xs font-bold text-amber-300">{nearMiss}</p>}

      <div className={`mt-3 grid grid-cols-3 gap-2 rounded-2xl p-3 text-center ${statBg}`}>
        <div>
          <div className="text-base font-black text-amber-300"><AnimatedNumber value={earned} prefix="+" /></div>
          <div className="text-[10px] font-bold uppercase tracking-wide text-white/45">Coins</div>
        </div>
        <div>
          <div className="text-base font-black">{correct}/{answered}</div>
          <div className="text-[10px] font-bold uppercase tracking-wide text-white/45">Correct</div>
        </div>
        <div>
          <div className="text-base font-black text-orange-300">🔥 {bestCombo}</div>
          <div className="text-[10px] font-bold uppercase tracking-wide text-white/45">Best combo</div>
        </div>
      </div>

      <button
        onClick={onPlayAgain}
        disabled={busy}
        className="mt-3 w-full min-h-[54px] rounded-2xl bg-gradient-to-r from-amber-400 to-orange-400 text-slate-900 font-black shadow-lg shadow-orange-500/25 active:scale-95 transition disabled:opacity-50"
      >
        {busy ? 'Starting…' : champion ? 'Keep climbing ▶' : `Play again from Level ${nextLevel} ▶`}
      </button>
      <button
        onClick={onShare}
        className="mt-2 w-full min-h-[48px] rounded-2xl bg-gradient-to-r from-emerald-400 to-teal-400 text-slate-900 font-black active:scale-95 transition"
      >
        📤 Share my run
      </button>
      <button onClick={onMenu} className="mt-2 w-full py-2 text-xs font-bold text-white/50 hover:text-white/80 underline">
        Back to menu
      </button>
      {!champion && <p className="mt-1 text-center text-[11px] text-white/40">Your answer review is below.</p>}
    </motion.div>
  );
}
