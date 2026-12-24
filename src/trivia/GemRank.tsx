import { useEffect } from 'react';
import confetti from 'canvas-confetti';
import { Share2, Sparkles } from 'lucide-react';
import { inviteLink, shareText } from './Social';
import type { TUser } from './TriviaApp';

export type StoneId =
  | 'quartz'
  | 'amber'
  | 'amethyst'
  | 'emerald'
  | 'sapphire'
  | 'ruby'
  | 'diamond'
  | 'black_diamond'
  | 'red_diamond';

export interface StoneMeta {
  id: StoneId;
  name: string;
  emoji: string;
  minPoints: number;
  isMythic?: boolean;
  // Facet palette: [light, mid, deep, rim, glow]
  colors: [string, string, string, string, string];
  textClass: string;
  pillBg: string;
  pillBorder: string;
}

export const STONES: StoneMeta[] = [
  {
    id: 'quartz',
    name: 'Quartz',
    emoji: '🤍',
    minPoints: 0,
    colors: ['#F8FAFC', '#CBD5E1', '#64748B', '#E2E8F0', 'rgba(226,232,240,0.45)'],
    textClass: 'text-slate-200',
    pillBg: 'bg-slate-300/15',
    pillBorder: 'border-slate-300/35',
  },
  {
    id: 'amber',
    name: 'Amber',
    emoji: '🧡',
    minPoints: 500,
    colors: ['#FEF08A', '#F59E0B', '#B45309', '#FCD34D', 'rgba(245,158,11,0.5)'],
    textClass: 'text-amber-300',
    pillBg: 'bg-amber-400/15',
    pillBorder: 'border-amber-400/40',
  },
  {
    id: 'amethyst',
    name: 'Amethyst',
    emoji: '💜',
    minPoints: 2000,
    colors: ['#E9D5FF', '#A855F7', '#581C87', '#D8B4FE', 'rgba(168,85,247,0.55)'],
    textClass: 'text-purple-300',
    pillBg: 'bg-purple-500/20',
    pillBorder: 'border-purple-400/45',
  },
  {
    id: 'emerald',
    name: 'Emerald',
    emoji: '💚',
    minPoints: 6000,
    colors: ['#A7F3D0', '#10B981', '#065F46', '#6EE7B7', 'rgba(16,185,129,0.55)'],
    textClass: 'text-emerald-300',
    pillBg: 'bg-emerald-500/20',
    pillBorder: 'border-emerald-400/45',
  },
  {
    id: 'sapphire',
    name: 'Sapphire',
    emoji: '💙',
    minPoints: 15000,
    colors: ['#BAE6FD', '#2563EB', '#1E3A8A', '#7DD3FC', 'rgba(59,130,246,0.6)'],
    textClass: 'text-sky-300',
    pillBg: 'bg-blue-500/20',
    pillBorder: 'border-sky-400/45',
  },
  {
    id: 'ruby',
    name: 'Ruby',
    emoji: '❤️',
    minPoints: 35000,
    colors: ['#FECDD3', '#E11D48', '#881337', '#FDA4AF', 'rgba(244,63,94,0.6)'],
    textClass: 'text-rose-300',
    pillBg: 'bg-rose-500/20',
    pillBorder: 'border-rose-400/45',
  },
  {
    id: 'diamond',
    name: 'Diamond',
    emoji: '💎',
    minPoints: 80000,
    colors: ['#FFFFFF', '#67E8F9', '#0E7490', '#CFFAFE', 'rgba(103,232,249,0.7)'],
    textClass: 'text-cyan-200',
    pillBg: 'bg-cyan-400/20',
    pillBorder: 'border-cyan-300/55',
  },
  {
    id: 'black_diamond',
    name: 'Black Diamond',
    emoji: '🖤',
    minPoints: 185000,
    colors: ['#64748B', '#1E293B', '#020617', '#FFC832', 'rgba(255,200,50,0.65)'],
    textClass: 'text-[#FFD966]',
    pillBg: 'bg-slate-950/75',
    pillBorder: 'border-[#FFC832]/60',
  },
  {
    id: 'red_diamond',
    name: 'Red Diamond',
    emoji: '♦️',
    minPoints: 1000000,
    isMythic: true,
    colors: ['#FFF1F2', '#FF1E42', '#7F0019', '#FFC832', 'rgba(255,30,66,0.85)'],
    textClass: 'text-[#FF8DA1]',
    pillBg: 'bg-gradient-to-r from-[#5A0016]/90 via-[#9B0B2E]/85 to-[#5A0016]/90',
    pillBorder: 'border-[#FF5C7A]/80',
  },
];

export const STONE_BY_ID: Record<StoneId, StoneMeta> = Object.fromEntries(
  STONES.map(s => [s.id, s]),
) as Record<StoneId, StoneMeta>;

export interface GemRankTier {
  index: number;
  stone: StoneId;
  tier: 'I' | 'II' | 'III' | null;
  title: string;
  minPoints: number;
  isMythic: boolean;
}

export const GEM_RANKS: GemRankTier[] = [
  { index: 0, stone: 'quartz', tier: 'I', title: 'Quartz I', minPoints: 0, isMythic: false },
  { index: 1, stone: 'quartz', tier: 'II', title: 'Quartz II', minPoints: 100, isMythic: false },
  { index: 2, stone: 'quartz', tier: 'III', title: 'Quartz III', minPoints: 250, isMythic: false },
  { index: 3, stone: 'amber', tier: 'I', title: 'Amber I', minPoints: 500, isMythic: false },
  { index: 4, stone: 'amber', tier: 'II', title: 'Amber II', minPoints: 850, isMythic: false },
  { index: 5, stone: 'amber', tier: 'III', title: 'Amber III', minPoints: 1300, isMythic: false },
  { index: 6, stone: 'amethyst', tier: 'I', title: 'Amethyst I', minPoints: 2000, isMythic: false },
  { index: 7, stone: 'amethyst', tier: 'II', title: 'Amethyst II', minPoints: 3000, isMythic: false },
  { index: 8, stone: 'amethyst', tier: 'III', title: 'Amethyst III', minPoints: 4200, isMythic: false },
  { index: 9, stone: 'emerald', tier: 'I', title: 'Emerald I', minPoints: 6000, isMythic: false },
  { index: 10, stone: 'emerald', tier: 'II', title: 'Emerald II', minPoints: 8500, isMythic: false },
  { index: 11, stone: 'emerald', tier: 'III', title: 'Emerald III', minPoints: 11500, isMythic: false },
  { index: 12, stone: 'sapphire', tier: 'I', title: 'Sapphire I', minPoints: 15000, isMythic: false },
  { index: 13, stone: 'sapphire', tier: 'II', title: 'Sapphire II', minPoints: 20000, isMythic: false },
  { index: 14, stone: 'sapphire', tier: 'III', title: 'Sapphire III', minPoints: 26000, isMythic: false },
  { index: 15, stone: 'ruby', tier: 'I', title: 'Ruby I', minPoints: 35000, isMythic: false },
  { index: 16, stone: 'ruby', tier: 'II', title: 'Ruby II', minPoints: 47000, isMythic: false },
  { index: 17, stone: 'ruby', tier: 'III', title: 'Ruby III', minPoints: 62000, isMythic: false },
  { index: 18, stone: 'diamond', tier: 'I', title: 'Diamond I', minPoints: 80000, isMythic: false },
  { index: 19, stone: 'diamond', tier: 'II', title: 'Diamond II', minPoints: 105000, isMythic: false },
  { index: 20, stone: 'diamond', tier: 'III', title: 'Diamond III', minPoints: 140000, isMythic: false },
  { index: 21, stone: 'black_diamond', tier: 'I', title: 'Black Diamond I', minPoints: 185000, isMythic: false },
  { index: 22, stone: 'black_diamond', tier: 'II', title: 'Black Diamond II', minPoints: 250000, isMythic: false },
  { index: 23, stone: 'black_diamond', tier: 'III', title: 'Black Diamond III', minPoints: 350000, isMythic: false },
  { index: 24, stone: 'red_diamond', tier: null, title: 'Red Diamond', minPoints: 1000000, isMythic: true },
];

export interface RankProgress {
  current: GemRankTier;
  meta: StoneMeta;
  next: GemRankTier | null;
  nextMeta: StoneMeta | null;
  pointsToNext: number;
  pct: number;
}

export function rankFromPoints(totalPoints: number): RankProgress {
  const pts = Math.max(0, Math.floor(totalPoints || 0));
  let cur = GEM_RANKS[0];
  for (let i = GEM_RANKS.length - 1; i >= 0; i--) {
    if (pts >= GEM_RANKS[i].minPoints) {
      cur = GEM_RANKS[i];
      break;
    }
  }
  const next = GEM_RANKS[cur.index + 1] ?? null;
  const span = next ? Math.max(1, next.minPoints - cur.minPoints) : 1;
  const pct = next ? Math.min(100, Math.max(0, Math.round(((pts - cur.minPoints) / span) * 100))) : 100;
  return {
    current: cur,
    meta: STONE_BY_ID[cur.stone],
    next,
    nextMeta: next ? STONE_BY_ID[next.stone] : null,
    pointsToNext: next ? Math.max(0, next.minPoints - pts) : 0,
    pct,
  };
}

export function resolveStoneId(stone?: string, title?: string): StoneId {
  if (stone && stone in STONE_BY_ID) return stone as StoneId;
  const t = (title || '').toLowerCase();
  if (t.includes('red diamond')) return 'red_diamond';
  if (t.includes('black diamond')) return 'black_diamond';
  if (t.includes('diamond')) return 'diamond';
  if (t.includes('ruby')) return 'ruby';
  if (t.includes('sapphire')) return 'sapphire';
  if (t.includes('emerald')) return 'emerald';
  if (t.includes('amethyst')) return 'amethyst';
  if (t.includes('amber')) return 'amber';
  return 'quartz';
}

function fmtCompactPts(n: number): string {
  if (n >= 1000000) return `${(n / 1000000).toFixed(n % 1000000 === 0 ? 0 : 1)}M`;
  if (n >= 1000) return `${(n / 1000).toFixed(n % 1000 === 0 ? 0 : 1)}k`;
  return String(n);
}

/** Custom faceted SVG gemstone icon for each of the 9 precious stones. */
export function GemIcon({
  stone,
  size = 16,
  locked = false,
  className = '',
}: {
  stone: StoneId;
  size?: number;
  locked?: boolean;
  className?: string;
}) {
  const m = STONE_BY_ID[stone] || STONE_BY_ID.quartz;
  const [light, mid, deep, rim, glow] = locked
    ? ['#64748B', '#334155', '#0F172A', '#475569', 'transparent']
    : m.colors;

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 32 32"
      fill="none"
      aria-hidden="true"
      className={`inline-block shrink-0 ${m.isMythic && !locked ? 'animate-pulse' : ''} ${className}`}
      style={locked ? { opacity: 0.45 } : { filter: `drop-shadow(0 0 ${size >= 28 ? 8 : 3}px ${glow})` }}
    >
      {/* Mythic outer halo for Red Diamond */}
      {m.isMythic && !locked && (
        <circle cx="16" cy="16" r="14.5" stroke="#FFC832" strokeWidth="1.2" strokeDasharray="3 2.5" opacity="0.85" />
      )}
      {/* Brilliant-cut faceted gemstone */}
      {/* Crown left */}
      <polygon points="8,6 16,6 11,13 3,13" fill={light} />
      {/* Crown center table */}
      <polygon points="11,13 16,6 21,13" fill={mid} />
      {/* Crown right */}
      <polygon points="16,6 24,6 29,13 21,13" fill={mid} opacity="0.85" />
      {/* Pavilion left */}
      <polygon points="3,13 11,13 16,28" fill={mid} />
      {/* Pavilion center */}
      <polygon points="11,13 21,13 16,28" fill={deep} />
      {/* Pavilion right */}
      <polygon points="21,13 29,13 16,28" fill={deep} opacity="0.82" />
      {/* Crisp facet outline */}
      <polygon
        points="8,6 24,6 29,13 16,28 3,13"
        stroke={rim}
        strokeWidth={stone === 'black_diamond' || m.isMythic ? '1.6' : '1.1'}
        strokeLinejoin="round"
      />
      {/* Specular sparkle */}
      {!locked && (
        <>
          <polygon points="10,8 14,8 12,11" fill="#FFFFFF" opacity="0.65" />
          {(stone === 'diamond' || stone === 'black_diamond' || m.isMythic) && (
            <path d="M24 3L24.8 5.2L27 6L24.8 6.8L24 9L23.2 6.8L21 6L23.2 5.2Z" fill="#FFF7D6" />
          )}
        </>
      )}
    </svg>
  );
}

/** Compact glowing pill showing the player's Precious Stone rank. */
export function GemBadge({
  totalPoints,
  rank,
  size = 'sm',
  compact = false,
  className = '',
}: {
  totalPoints?: number;
  rank?: { title: string; stone?: string; badge?: string };
  size?: 'xs' | 'sm' | 'md';
  compact?: boolean;
  className?: string;
}) {
  const prog = typeof totalPoints === 'number' ? rankFromPoints(totalPoints) : null;
  const stone: StoneId = prog ? prog.current.stone : resolveStoneId(rank?.stone, rank?.title);
  const title = prog ? prog.current.title : (rank?.title || 'Quartz I');
  const tierLabel = prog
    ? (prog.current.isMythic ? '✦' : (prog.current.tier || ''))
    : (title.match(/\b(III|II|I)\b/)?.[1] || '');
  const meta = STONE_BY_ID[stone];

  const iconSize = size === 'xs' ? 12 : size === 'md' ? 18 : 14;
  const pad = size === 'xs' ? 'px-1.5 py-0.5 text-[10px]' : size === 'md' ? 'px-3 py-1 text-xs' : 'px-2 py-0.5 text-[11px]';

  return (
    <span
      title={title}
      aria-label={title}
      className={`inline-flex items-center gap-1 rounded-full border font-extrabold whitespace-nowrap ${pad} ${meta.pillBg} ${meta.pillBorder} ${meta.textClass} ${className}`}
    >
      <GemIcon stone={stone} size={iconSize} />
      <span>{compact ? tierLabel : title}</span>
      {!compact && meta.isMythic && <span className="text-[9px] text-[#FFC832]">✦</span>}
    </span>
  );
}

/** Compact progress strip toward the next precious stone / sub-tier. */
export function GemProgressStrip({
  totalPoints,
  variant = 'glass',
}: {
  totalPoints: number;
  variant?: 'voucher' | 'glass';
}) {
  const { current, next, pointsToNext, pct, meta } = rankFromPoints(totalPoints);
  const isVoucher = variant === 'voucher';

  return (
    <div className={isVoucher ? 'mt-2.5 pt-2.5 border-t-2 border-dashed border-[#140E2E]/20' : 'rounded-2xl border border-white/10 bg-white/[0.04] p-3'}>
      <div className="flex items-center justify-between gap-2 text-[11px] font-extrabold">
        <span className="inline-flex items-center gap-1.5">
          <GemIcon stone={current.stone} size={15} />
          <span className={isVoucher ? 'text-[#140E2E]' : meta.textClass}>{current.title}</span>
          {meta.isMythic && <span className="text-[10px] text-[#FFC832]">✦ MYTHIC</span>}
        </span>
        {next ? (
          <span className={isVoucher ? 'text-[#140E2E]/80' : 'text-[#A69FC9]'}>
            {pointsToNext.toLocaleString()} pts to {next.title}
          </span>
        ) : (
          <span className={isVoucher ? 'text-[#140E2E]' : 'text-[#FFC832]'}>Summit Reached 👑</span>
        )}
      </div>
      <div className={`mt-1.5 h-1.5 w-full rounded-full overflow-hidden ${isVoucher ? 'bg-[#140E2E]/18' : 'bg-white/10'}`}>
        <div
          className={`h-full rounded-full transition-all duration-500 ${
            isVoucher
              ? 'bg-[#140E2E]'
              : meta.isMythic
                ? 'bg-gradient-to-r from-[#FF1E42] via-[#FFC832] to-[#FF5C7A]'
                : 'bg-gradient-to-r from-[#FFC832] to-[#2EE6A6]'
          }`}
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
}

/** 9-stone Precious Gemstone Trophy Case for Player Profiles. */
export function GemTrophyCase({ totalPoints }: { totalPoints: number }) {
  const prog = rankFromPoints(totalPoints);
  const pts = Math.max(0, Math.floor(totalPoints || 0));

  const highestTierForStone = (stoneId: StoneId): 'I' | 'II' | 'III' | '✦' | null => {
    const tiers = GEM_RANKS.filter(r => r.stone === stoneId && pts >= r.minPoints);
    if (tiers.length === 0) return null;
    const top = tiers[tiers.length - 1];
    return top.isMythic ? '✦' : top.tier;
  };

  return (
    <div className="mt-3 rounded-2xl border border-white/10 bg-white/[0.04] p-3">
      <div className="flex items-center justify-between gap-2 mb-2">
        <span className="text-[11px] font-extrabold uppercase tracking-wider text-white/60">💎 Precious Stone Ranks</span>
        <span className="text-[11px] font-bold text-[#FFC832]">
          {STONES.filter(s => pts >= s.minPoints).length}/{STONES.length} unlocked
        </span>
      </div>

      <GemProgressStrip totalPoints={pts} variant="glass" />

      <div className="mt-2.5 grid grid-cols-3 gap-1.5">
        {STONES.map(s => {
          const achieved = highestTierForStone(s.id);
          const unlocked = achieved !== null;
          const isCurrent = prog.current.stone === s.id;
          return (
            <div
              key={s.id}
              className={`relative rounded-xl border px-2 py-2 text-center transition ${
                isCurrent
                  ? `${s.pillBg} ${s.pillBorder} ring-1 ring-[#FFC832]/60`
                  : unlocked
                    ? `${s.pillBg} ${s.pillBorder}`
                    : 'border-white/10 bg-white/[0.02]'
              }`}
            >
              <div className="flex justify-center">
                <GemIcon stone={s.id} size={24} locked={!unlocked} />
              </div>
              <div className={`mt-1 text-[10px] font-extrabold leading-tight truncate ${unlocked ? s.textClass : 'text-white/35'}`}>
                {s.name}
              </div>
              <div className={`text-[9px] font-bold mt-0.5 ${unlocked ? 'text-white/75' : 'text-white/30'}`}>
                {unlocked ? (s.isMythic ? 'MYTHIC ✦' : `Tier ${achieved}`) : `${fmtCompactPts(s.minPoints)} pts`}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

/** Celebratory Aurora Rank-Up Modal when a player crosses into a new stone or sub-tier. */
export function RankUpModal({
  rank,
  user,
  onClose,
  flash,
}: {
  rank: GemRankTier;
  user: TUser;
  onClose: () => void;
  flash: (m: string) => void;
}) {
  const meta = STONE_BY_ID[rank.stone];

  useEffect(() => {
    const colors = [meta.colors[0], meta.colors[1], '#FFC832', '#FFFFFF'];
    confetti({ particleCount: rank.isMythic ? 180 : 95, spread: rank.isMythic ? 120 : 85, origin: { y: 0.55 }, colors });
    if (rank.isMythic) {
      const t = window.setTimeout(() => {
        confetti({ particleCount: 120, spread: 110, origin: { y: 0.6 }, colors });
      }, 320);
      return () => clearTimeout(t);
    }
  }, [rank.index, rank.isMythic, meta.colors]);

  const share = async () => {
    const link = inviteLink(user);
    const msg = rank.isMythic
      ? `♦️ I just reached RED DIAMOND (1,000,000+ pts) — the rarest mythic rank on 3VIA-GO! Think you can catch me? Join with my link for 50 bonus pts:`
      : `💎 I just unlocked ${rank.title} on 3VIA-GO! Climb the Precious Stone ranks & duel me — join with my link for 50 bonus pts:`;
    const r = await shareText(msg, link);
    if (r === 'copied') flash('Rank brag copied — paste it anywhere!');
  };

  return (
    <div className="fixed inset-0 z-[88] bg-[#070414]/84 backdrop-blur-md grid place-items-center p-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-label={`Rank up: ${rank.title}`}
        className={`v2-pop relative w-full max-w-sm rounded-[28px] bg-[#120D2D] border p-6 text-center text-white overflow-hidden shadow-[0_24px_70px_rgba(0,0,0,0.7)] ${meta.pillBorder}`}
      >
        <div
          className="pointer-events-none absolute inset-0"
          style={{ background: `radial-gradient(280px 200px at 50% 0%, ${meta.colors[4]}, transparent 70%)` }}
        />
        <div className="relative z-10 grid gap-4">
          <div className="mx-auto inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#FFC832]/15 border border-[#FFC832]/40 text-[#FFC832] text-[11px] font-extrabold uppercase tracking-wider">
            <Sparkles className="w-3.5 h-3.5" /> {rank.isMythic ? 'Mythic Summit Unlocked' : 'New Rank Unlocked'}
          </div>

          <div className="mx-auto w-24 h-24 rounded-3xl bg-white/[0.06] border border-white/15 grid place-items-center shadow-xl">
            <GemIcon stone={rank.stone} size={64} />
          </div>

          <div>
            <h3 className={`v2-font-disp text-[30px] font-extrabold leading-tight ${meta.textClass}`}>
              {rank.title}
            </h3>
            <p className="mt-1 text-xs text-[#CBC5E8] leading-relaxed">
              {rank.isMythic
                ? 'You conquered 1,000,000 Total Points and joined the rarest hall of fame on 3VIA-GO!'
                : `You crossed ${rank.minPoints.toLocaleString()} Total Points! Keep climbing toward Red Diamond.`}
            </p>
          </div>

          <div className="grid gap-2">
            <button
              type="button"
              onClick={share}
              className="min-h-[50px] rounded-[18px] v2-btn-gold font-extrabold text-sm inline-flex items-center justify-center gap-2 active:scale-95 transition"
            >
              <Share2 className="w-4 h-4" /> Share My New Rank
            </button>
            <button
              type="button"
              onClick={onClose}
              className="min-h-[44px] rounded-[15px] bg-white/10 hover:bg-white/15 font-bold text-xs text-white/90 active:scale-95 transition"
            >
              Continue Climbing ▶
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
