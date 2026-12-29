import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, Lock, Play, Shuffle, Sparkles, X } from 'lucide-react';
import type { TUser } from './TriviaApp';
import { CATEGORIES, CATEGORY_EMOJI, isNgOnlyCategory } from './categories';
import { isNigeria } from './countries';

export interface LadderTierInfo {
  tier: number;
  label: string;
  range: string;
  minLevel: number;
  points: number;
  accent: string;
}

export const LADDER_TIERS: LadderTierInfo[] = [
  { tier: 1, label: 'Very Easy', range: 'Lvl 0–5',   minLevel: 0,  points: 10, accent: '#2EE6A6' },
  { tier: 2, label: 'Easy',      range: 'Lvl 6–10',  minLevel: 5,  points: 15, accent: '#38D9FF' },
  { tier: 3, label: 'Medium',    range: 'Lvl 11–15', minLevel: 10, points: 25, accent: '#FFC832' },
  { tier: 4, label: 'Hard',      range: 'Lvl 16–20', minLevel: 15, points: 35, accent: '#FF7A59' },
  { tier: 5, label: 'Genius',    range: 'Lvl 21+',   minLevel: 20, points: 50, accent: '#D8B4FE' },
];

export function maxUnlockedTier(bestLevel: number): number {
  return Math.min(5, 1 + Math.floor(Math.max(0, bestLevel || 0) / 5));
}

export function LadderSetupModal({
  open,
  user,
  busy,
  onClose,
  onStart,
}: {
  open: boolean;
  user: TUser | null;
  busy: boolean;
  onClose: () => void;
  onStart: (opts: { categories: string[]; tier: number }) => void;
}) {
  const unlockedTier = maxUnlockedTier(user?.bestLevel ?? 0);
  const [selectedCats, setSelectedCats] = useState<string[]>([]);
  const [tier, setTier] = useState<number>(unlockedTier);

  useEffect(() => {
    if (open) {
      setTier(maxUnlockedTier(user?.bestLevel ?? 0));
    }
  }, [open, user?.bestLevel]);

  if (!open || !user) return null;

  const ng = isNigeria(user.countryCode);
  const availableCats = CATEGORIES.filter(c => ng || !isNgOnlyCategory(c));
  const isRandom = selectedCats.length === 0;
  const activeTier = LADDER_TIERS.find(t => t.tier === tier) || LADDER_TIERS[0];

  const toggleCat = (cat: string) => {
    setSelectedCats(prev =>
      prev.includes(cat) ? prev.filter(c => c !== cat) : [...prev, cat]
    );
  };

  const modal = (
    <div
      className="fixed inset-0 z-[80] bg-black/75 backdrop-blur-md grid place-items-end sm:place-items-center p-0 sm:p-4"
      onClick={e => { if (e.target === e.currentTarget && !busy) onClose(); }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Ladder Challenge Setup"
        className="v2-pop relative w-full sm:max-w-md max-h-[90dvh] flex flex-col rounded-t-[28px] sm:rounded-[28px] bg-[#120D2D] border border-white/15 text-white overflow-hidden shadow-2xl shadow-purple-950/60"
      >
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(320px_180px_at_50%_0%,rgba(124,92,255,.28),transparent_70%)]" />

        {/* Header */}
        <div className="relative z-10 flex items-center justify-between px-5 pt-5 pb-3 border-b border-white/10">
          <div>
            <div className="inline-flex items-center gap-1.5 text-[10px] font-extrabold uppercase tracking-wider text-[#FFC832]">
              <Sparkles className="w-3 h-3" /> Ladder Challenge
            </div>
            <h2 className="v2-font-disp text-xl font-extrabold leading-tight mt-0.5">
              Customize Your Run
            </h2>
          </div>
          <button
            type="button"
            disabled={busy}
            onClick={onClose}
            aria-label="Close"
            className="w-9 h-9 rounded-full bg-white/10 hover:bg-white/15 grid place-items-center text-white/75 active:scale-95 transition"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="relative z-10 flex-1 overflow-y-auto px-5 py-4 space-y-5">
          {/* 1. Categories */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <span className="text-[11px] font-extrabold uppercase tracking-wider text-[#CBC5E8]">
                Categories
              </span>
              <span className="text-[11px] font-semibold text-[#A69FC9]">
                {isRandom ? 'Random mix' : `${selectedCats.length} selected`}
              </span>
            </div>

            <button
              type="button"
              onClick={() => setSelectedCats([])}
              className={`w-full mb-2.5 px-3.5 py-2.5 rounded-2xl border text-left flex items-center justify-between transition active:scale-[.99] ${
                isRandom
                  ? 'bg-gradient-to-r from-[#7C5CFF]/30 to-[#2EE6A6]/15 border-[#2EE6A6]/65 text-white shadow-sm'
                  : 'bg-white/[0.04] border-white/10 text-white/75 hover:bg-white/[0.08]'
              }`}
            >
              <span className="inline-flex items-center gap-2 text-xs font-extrabold">
                <Shuffle className="w-4 h-4 text-[#2EE6A6]" />
                Random (All Categories)
              </span>
              {isRandom && (
                <span className="w-5 h-5 rounded-full bg-[#2EE6A6] text-[#09061A] grid place-items-center">
                  <Check className="w-3 h-3 stroke-[3]" />
                </span>
              )}
            </button>

            <div className="grid grid-cols-2 gap-1.5 max-h-40 overflow-y-auto pr-0.5">
              {availableCats.map(cat => {
                const active = selectedCats.includes(cat);
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => toggleCat(cat)}
                    className={`px-2.5 py-2 rounded-xl border text-left flex items-center justify-between gap-1.5 text-[11px] font-bold transition active:scale-[.98] ${
                      active
                        ? 'bg-[#FFC832]/20 border-[#FFC832]/70 text-white'
                        : 'bg-white/[0.04] border-white/10 text-[#CBC5E8] hover:bg-white/[0.08]'
                    }`}
                  >
                    <span className="truncate">
                      {CATEGORY_EMOJI[cat] || '🧠'} {cat}
                    </span>
                    {active && <Check className="w-3.5 h-3.5 shrink-0 text-[#FFC832]" />}
                  </button>
                );
              })}
            </div>
          </div>

          {/* 2. Difficulty */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <span className="text-[11px] font-extrabold uppercase tracking-wider text-[#CBC5E8]">
                Difficulty Level
              </span>
              <span className="text-[11px] font-semibold text-[#A69FC9]">
                Best: Lvl {user.bestLevel}
              </span>
            </div>

            <div className="grid gap-1.5">
              {LADDER_TIERS.map(t => {
                const locked = t.tier > unlockedTier;
                const selected = t.tier === tier;
                const isCurrent = t.tier === unlockedTier;
                return (
                  <button
                    key={t.tier}
                    type="button"
                    disabled={locked}
                    onClick={() => setTier(t.tier)}
                    className={`w-full px-3.5 py-2.5 rounded-2xl border flex items-center justify-between gap-2 transition ${
                      locked
                        ? 'bg-white/[0.02] border-white/[0.06] text-white/35 cursor-not-allowed'
                        : selected
                          ? 'bg-white/[0.11] border-[#FFC832]/80 text-white shadow-sm'
                          : 'bg-white/[0.04] border-white/10 text-white/85 hover:bg-white/[0.08] active:scale-[.99]'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span
                        className="w-2.5 h-2.5 rounded-full shrink-0"
                        style={{ backgroundColor: locked ? 'rgba(255,255,255,.2)' : t.accent }}
                      />
                      <div className="text-left min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="text-xs font-extrabold">{t.label}</span>
                          <span className="text-[10px] font-semibold opacity-60">{t.range}</span>
                          {isCurrent && (
                            <span className="px-1.5 py-0.5 rounded-full bg-[#2EE6A6]/15 text-[#2EE6A6] text-[9px] font-extrabold uppercase">
                              Current
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <span className={`text-[11px] font-bold ${locked ? 'text-white/30' : 'text-[#FFD966]'}`}>
                        +{t.points} pts/q
                      </span>
                      {locked ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-white/[0.06] text-[10px] font-bold text-white/45">
                          <Lock className="w-2.5 h-2.5" /> L{t.minLevel}
                        </span>
                      ) : selected ? (
                        <span className="w-5 h-5 rounded-full bg-[#FFC832] text-[#140E2E] grid place-items-center">
                          <Check className="w-3 h-3 stroke-[3]" />
                        </span>
                      ) : null}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Footer CTA */}
        <div className="relative z-10 px-5 pt-3 pb-5 border-t border-white/10 bg-[#120D2D]/95">
          <button
            type="button"
            disabled={busy}
            onClick={() => onStart({ categories: selectedCats, tier })}
            className="w-full min-h-[52px] rounded-[18px] bg-gradient-to-r from-[#FFD447] via-[#FFC832] to-[#FFA62E] text-[#140E2E] font-extrabold text-sm shadow-lg shadow-amber-500/25 active:scale-95 transition disabled:opacity-50 inline-flex items-center justify-center gap-2"
          >
            <Play className="w-4 h-4 fill-current" />
            {busy
              ? 'Starting…'
              : `Start ${activeTier.label} · ${isRandom ? 'Random' : `${selectedCats.length} ${selectedCats.length === 1 ? 'Category' : 'Categories'}`}`}
          </button>
        </div>
      </div>
    </div>
  );

  return typeof document !== 'undefined' ? createPortal(modal, document.body) : modal;
}
