import { useMemo, useState } from 'react';
import { Check, ChevronRight, Globe, Search, Sparkles } from 'lucide-react';
import { api } from './TriviaApp';
import type { TUser } from './TriviaApp';
import { CATEGORIES, CATEGORY_EMOJI } from './categories';
import { COUNTRIES, getCountry } from './countries';

// Country-specific culture category is auto-included based on user's country, so hide it from the picker
export const PICKABLE_CATEGORIES: string[] = CATEGORIES.filter(c => c !== 'Naija Culture');

export function GlobalOnboardingModal({
  token,
  user,
  initialStep,
  onSaved,
  onClose,
  flash,
}: {
  token: string;
  user: TUser;
  initialStep: 'country' | 'categories';
  onSaved: (u: TUser) => void;
  onClose?: () => void;
  flash: (m: string) => void;
}) {
  const [step, setStep] = useState<'country' | 'categories'>(initialStep);
  const [countryCode, setCountryCode] = useState<string>(user.countryCode || 'NG');
  const [pickingCountry, setPickingCountry] = useState(false);
  const [search, setSearch] = useState('');
  const [selected, setSelected] = useState<string[]>(() => {
    const existing = (user.favCategories || []).filter(c => PICKABLE_CATEGORIES.includes(c));
    return existing.length > 0 ? existing : [...PICKABLE_CATEGORIES];
  });
  const [busy, setBusy] = useState(false);

  const country = getCountry(countryCode);
  const allSelected = selected.length === PICKABLE_CATEGORIES.length;

  const filteredCountries = useMemo(() => {
    const q = search.trim().toLowerCase();
    return q ? COUNTRIES.filter(c => c.name.toLowerCase().includes(q) || c.code.toLowerCase() === q) : COUNTRIES;
  }, [search]);

  const toggleCat = (cat: string) => {
    setSelected(cur => (cur.includes(cat) ? cur.filter(c => c !== cat) : [...cur, cat]));
  };

  const toggleAll = () => {
    setSelected(allSelected ? [] : [...PICKABLE_CATEGORIES]);
  };

  const save = async () => {
    if (busy) return;
    if (selected.length === 0) {
      flash('Pick at least 1 category (or tap Select All)');
      return;
    }
    setBusy(true);
    try {
      const favCategories = allSelected ? [] : selected;
      const r = await api<{ user: TUser }>('set_preferences', {
        token,
        body: { countryCode, favCategories, onboarded: true },
      });
      onSaved(r.user);
      flash(`${country.flag} Preferences saved!`);
      onClose?.();
    } catch (e: any) {
      flash(e?.message || 'Could not save preferences');
    }
    setBusy(false);
  };

  return (
    <div className="fixed inset-0 z-[90] bg-black/80 backdrop-blur-md grid place-items-center p-4 overflow-y-auto">
      <div className="v2-pop relative w-full max-w-md rounded-[28px] bg-[#120D2D] border border-white/15 p-5 sm:p-6 text-white shadow-2xl overflow-hidden my-auto">
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(320px_200px_at_50%_0%,rgba(124,92,255,.32),transparent_70%)]" />

        {step === 'country' ? (
          <div className="relative z-10 grid gap-4 text-center">
            <div className="mx-auto inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#FFC832]/15 border border-[#FFC832]/35 text-[#FFC832] text-[11px] font-extrabold uppercase tracking-wider">
              <Globe className="w-3.5 h-3.5" /> Welcome to 3VIA-GO
            </div>

            <div className="mx-auto w-24 h-24 rounded-full bg-gradient-to-br from-[#7C5CFF]/30 via-[#FFC832]/20 to-[#2EE6A6]/25 border border-white/15 grid place-items-center text-6xl shadow-lg">
              {country.flag}
            </div>

            <div>
              <p className="text-xs font-bold text-[#A69FC9]">You’re playing from</p>
              <h2 className="v2-font-disp text-2xl font-extrabold mt-0.5">
                {country.flag} {country.name}
              </h2>
              <p className="mt-1.5 text-xs text-[#CBC5E8]">
                Your country flag appears next to your name and tailors your local trivia &amp; leaderboard.
              </p>
            </div>

            {!pickingCountry ? (
              <button
                type="button"
                onClick={() => setPickingCountry(true)}
                className="mx-auto px-4 py-2 rounded-full bg-white/10 hover:bg-white/15 text-xs font-bold text-[#FFD966] transition"
              >
                Not {country.name}? Change country
              </button>
            ) : (
              <div className="grid gap-2 text-left">
                <div className="relative">
                  <Search className="w-4 h-4 text-[#A69FC9] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="search"
                    value={search}
                    onChange={e => setSearch(e.target.value)}
                    placeholder="Search your country…"
                    className="w-full min-h-[42px] rounded-xl bg-white/10 pl-9 pr-3 text-sm outline-none placeholder:text-white/40"
                    autoFocus
                  />
                </div>
                <div className="max-h-48 overflow-y-auto grid gap-1 pr-0.5">
                  {filteredCountries.map(c => (
                    <button
                      key={c.code}
                      type="button"
                      onClick={() => { setCountryCode(c.code); setPickingCountry(false); setSearch(''); }}
                      className={`flex items-center justify-between px-3 py-2 rounded-xl text-xs font-bold transition ${
                        c.code === countryCode
                          ? 'bg-[#FFC832] text-[#140E2E]'
                          : 'bg-white/[0.05] hover:bg-white/10 text-white'
                      }`}
                    >
                      <span>{c.flag} {c.name}</span>
                      {c.code === countryCode && <Check className="w-3.5 h-3.5" />}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <button
              type="button"
              onClick={() => setStep('categories')}
              className="mt-1 w-full min-h-[54px] rounded-[18px] bg-gradient-to-r from-[#FFC832] to-[#FFA62E] text-[#140E2E] font-extrabold text-sm shadow-lg shadow-amber-500/25 active:scale-95 transition inline-flex items-center justify-center gap-1.5"
            >
              Next <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        ) : (
          <div className="relative z-10 grid gap-3.5">
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="inline-flex items-center gap-1 text-[11px] font-extrabold uppercase tracking-wider text-[#FFC832]">
                  <Sparkles className="w-3.5 h-3.5" /> Personalize 3VIA-GO
                </div>
                <h2 className="v2-font-disp text-xl font-extrabold mt-0.5">Pick your favourite topics</h2>
                <p className="text-[11px] text-[#A69FC9] mt-0.5">
                  {country.flag} {country.name} trivia is added automatically.
                </p>
              </div>
              <button
                type="button"
                onClick={toggleAll}
                className={`shrink-0 px-3 py-1.5 rounded-full text-[11px] font-extrabold transition ${
                  allSelected
                    ? 'bg-[#2EE6A6]/20 border border-[#2EE6A6]/50 text-[#2EE6A6]'
                    : 'bg-white/10 text-white/80 hover:bg-white/15'
                }`}
              >
                {allSelected ? '✓ All Selected' : 'Select All'}
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2 max-h-[48vh] overflow-y-auto pr-0.5">
              {PICKABLE_CATEGORIES.map(cat => {
                const on = selected.includes(cat);
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => toggleCat(cat)}
                    className={`flex items-center gap-2 px-3 py-2.5 rounded-[16px] border text-left transition active:scale-[.98] ${
                      on
                        ? 'bg-[#7C5CFF]/25 border-[#FFC832]/65 text-white shadow-sm'
                        : 'bg-white/[0.04] border-white/10 text-white/60 hover:bg-white/[0.08]'
                    }`}
                  >
                    <span className="text-base shrink-0">{CATEGORY_EMOJI[cat] || '🧠'}</span>
                    <span className="text-xs font-bold leading-tight flex-1 truncate">{cat}</span>
                    {on && <Check className="w-3.5 h-3.5 shrink-0 text-[#FFC832]" />}
                  </button>
                );
              })}
            </div>

            <div className="flex gap-2 pt-1">
              <button
                type="button"
                onClick={() => setStep('country')}
                className="min-h-[50px] px-4 rounded-[16px] bg-white/10 hover:bg-white/15 text-xs font-bold text-white/80"
              >
                {country.flag}
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={save}
                className="flex-1 min-h-[50px] rounded-[16px] bg-gradient-to-r from-[#2EE6A6] via-[#FFC832] to-[#FF9F38] text-[#140E2E] font-extrabold text-sm shadow-lg shadow-amber-500/20 disabled:opacity-50 active:scale-95 transition"
              >
                {busy ? 'Saving…' : `Save (${selected.length}/${PICKABLE_CATEGORIES.length})`}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
