import { motion, useReducedMotion } from 'framer-motion';
import type { MasteryTier, MasteryUp } from './categories';
import { masteryTitle } from './categories';
import { useUIV2 } from './motion';

const TIER_STYLES: Record<string, string> = {
  Bronze: 'border-orange-400/35 bg-orange-500/15 text-orange-200',
  Silver: 'border-slate-300/35 bg-slate-400/15 text-slate-100',
  Gold: 'border-amber-400/40 bg-amber-400/15 text-amber-200',
  Platinum: 'border-cyan-300/40 bg-cyan-400/15 text-cyan-200',
  Master: 'border-fuchsia-400/40 bg-fuchsia-500/15 text-fuchsia-200',
};

export function TierBadge({ tier, className = '' }: { tier: MasteryTier | null; className?: string }) {
  if (!tier) {
    return <span className={`inline-flex items-center rounded-full border border-white/15 bg-white/5 px-2 py-0.5 text-[11px] font-bold text-white/50 ${className}`}>Unranked</span>;
  }
  return (
    <span className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-black ${TIER_STYLES[tier.name] || 'border-white/15 bg-white/5 text-white/70'} ${className}`}>
      <span aria-hidden="true">{tier.badge}</span>
      <span>{tier.name}</span>
    </span>
  );
}

export function MasteryUpCard({ up, className = '' }: { up: MasteryUp; className?: string }) {
  const title = masteryTitle(up.category, up.tier);
  const v2 = useUIV2();
  const reduced = useReducedMotion();
  return (
    <motion.div
      role="status"
      className={`mt-3 rounded-2xl border border-amber-400/35 bg-gradient-to-r from-amber-400/15 via-orange-400/10 to-fuchsia-500/15 p-3 text-center ${className}`}
      initial={v2 && !reduced ? { opacity: 0, y: 10, scale: 0.96 } : false}
      animate={v2 ? { opacity: 1, y: 0, scale: 1 } : undefined}
      transition={{ type: 'spring', stiffness: 420, damping: 24 }}
    >
      <p className="text-[10px] font-black uppercase tracking-[0.18em] text-amber-300">Category Mastery Up</p>
      <div className="mt-1.5 flex flex-wrap items-center justify-center gap-2">
        <TierBadge tier={up.tier} />
        <span className="text-sm font-black">{up.category}</span>
      </div>
      {title && <p className="mt-1 text-xs font-bold text-amber-200">You’re now a {title}!</p>}
      <p className="mt-1 text-[11px] text-white/55">{up.accuracy}% accuracy · {up.attempts} answers</p>
    </motion.div>
  );
}
