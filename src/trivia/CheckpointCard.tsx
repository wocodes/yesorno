import { useEffect, useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import type { ChestReward, RunCheckpoint, SaveMeOffer } from './TriviaApp';
import { AnimatedNumber, haptic } from './Juice';
import { EASE_OUT, useUIV2 } from './motion';

export function CheckpointCard({
  checkpoint,
  chest = null,
  busy = false,
  onBank,
  onPush,
  neo = false,
}: {
  checkpoint: RunCheckpoint;
  chest?: ChestReward | null;
  busy?: boolean;
  onBank: () => void;
  onPush: () => void;
  neo?: boolean;
}) {
  const [opened, setOpened] = useState(!chest);
  const v2 = useUIV2();
  const reduced = useReducedMotion();
  const glass = neo ? 'nv-glass' : 'border border-white/15 bg-white/5';

  return (
    <motion.div
      role="status"
      className={`mt-3 rounded-3xl p-4 text-left ${glass}`}
      initial={v2 && !reduced ? { opacity: 0, y: 14, scale: 0.985 } : false}
      animate={v2 ? { opacity: 1, y: 0, scale: 1 } : undefined}
      transition={{ duration: 0.34, ease: EASE_OUT }}
    >
      <p className="text-sm font-black text-amber-200">🎯 Checkpoint reached — Level {checkpoint.level}</p>
      <p className="mt-1 text-xs text-white/55">Your coins are already safe. Choose how this run ends.</p>

      {chest && !opened ? (
        <button
          onClick={() => { setOpened(true); haptic([10, 30, 10]); }}
          className="mt-3 w-full min-h-[54px] rounded-2xl border border-amber-400/40 bg-gradient-to-r from-amber-400/20 to-orange-400/15 font-black text-amber-100 active:scale-95 transition"
        >
          🎁 Open checkpoint chest
        </button>
      ) : chest ? (
        <motion.div
          className="mt-3 rounded-2xl border border-emerald-400/30 bg-emerald-500/10 p-3 text-center"
          initial={v2 && !reduced ? { opacity: 0, scale: 0.94, rotateX: 8 } : false}
          animate={v2 ? { opacity: 1, scale: 1, rotateX: 0 } : undefined}
          transition={{ type: 'spring', stiffness: 420, damping: 24 }}
        >
          <p className="text-xs font-bold uppercase tracking-wide text-emerald-300">Chest reward</p>
          <p className="mt-1 text-sm font-black text-white">
            {chest.type === 'coins' ? (
              <AnimatedNumber value={chest.amount} prefix="+" suffix=" coins" />
            ) : (
              chest.label
            )}
          </p>
        </motion.div>
      ) : null}

      {opened && (
        <>
          <div className="mt-3 grid grid-cols-1 gap-2">
            <button
              onClick={onBank}
              disabled={busy}
              className="w-full min-h-[54px] rounded-2xl bg-gradient-to-r from-emerald-400 to-teal-400 px-3 py-2 text-left text-slate-900 active:scale-95 transition disabled:opacity-50"
            >
              <span className="block text-sm font-black">🏦 Bank +{checkpoint.bankBonus} coins & finish</span>
              <span className="block text-[11px] font-bold text-slate-800/70">Safe: keep everything, end the run here</span>
            </button>
            <button
              onClick={onPush}
              disabled={busy}
              className="w-full min-h-[54px] rounded-2xl bg-gradient-to-r from-amber-400 to-orange-400 px-3 py-2 text-left text-slate-900 active:scale-95 transition disabled:opacity-50"
            >
              <span className="block text-sm font-black">🔥 Push on — next question {checkpoint.nextMultiplier}×</span>
              <span className="block text-[11px] font-bold text-slate-800/70">Risk: one wrong answer ends this run</span>
            </button>
          </div>
          <p className="mt-2 text-[10px] text-white/35">Checkpoint bonuses do not count toward the weekly leaderboard.</p>
        </>
      )}
    </motion.div>
  );
}

export function SaveMeCard({
  offer,
  coins,
  busy = false,
  onSave,
  neo = false,
}: {
  offer: SaveMeOffer;
  coins: number;
  busy?: boolean;
  onSave: () => void;
  neo?: boolean;
}) {
  const [left, setLeft] = useState(Math.max(0, offer.seconds));
  const v2 = useUIV2();
  const reduced = useReducedMotion();

  useEffect(() => {
    if (left <= 0) return;
    const t = window.setInterval(() => setLeft((n) => Math.max(0, n - 1)), 1000);
    return () => window.clearInterval(t);
  }, [left]);

  if (left <= 0 || !offer.available) return null;
  const canAfford = coins >= offer.cost;
  const glass = neo ? 'nv-glass' : 'border border-white/15 bg-white/5';
  const pct = Math.max(0, Math.min(100, (left / offer.seconds) * 100));

  return (
    <motion.div
      role="status"
      className={`mt-3 rounded-3xl p-4 text-left ${glass}`}
      initial={v2 && !reduced ? { opacity: 0, y: 10, scale: 0.985 } : false}
      animate={v2 ? { opacity: 1, y: 0, scale: 1 } : undefined}
      transition={{ duration: 0.3, ease: EASE_OUT }}
    >
      <div className="flex items-center justify-between gap-2">
        <p className="text-sm font-black text-red-200">💔 Heart lost — save this run?</p>
        <span className="rounded-full bg-red-500/20 px-2 py-0.5 text-xs font-black text-red-200">{left}s</span>
      </div>
      <p className="mt-1 text-xs text-white/60">Refund your heart and retry this level with a fresh question. Once per run.</p>
      <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-white/10">
        <div className="h-full bg-red-400 transition-all" style={{ width: `${pct}%` }} />
      </div>
      <button
        onClick={onSave}
        disabled={busy || !canAfford}
        className="mt-3 w-full min-h-[52px] rounded-2xl bg-gradient-to-r from-red-400 to-orange-400 font-black text-slate-900 active:scale-95 transition disabled:opacity-45"
      >
        {busy ? 'Saving…' : canAfford ? `❤️ Save me · ${offer.cost} coins` : `Need ${offer.cost} coins to save`}
      </button>
    </motion.div>
  );
}
