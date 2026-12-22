import { useCallback, useEffect, useState } from 'react';

export const TOUR_STORAGE_KEY = '3via_tour_v2_done';
export const TOUR_EVENT = '3via:start-tour';

export function triggerAppTour() {
  try { localStorage.removeItem(TOUR_STORAGE_KEY); } catch { /* ignore */ }
  window.dispatchEvent(new Event(TOUR_EVENT));
}

interface TourStep {
  id: string;
  title: string;
  body: string;
}

const STEPS: TourStep[] = [
  {
    id: 'voucher',
    title: '✨ Welcome to the new 3VIA-GO!',
    body: 'We gave 3VIA-GO a fresh new look! Here is your Airtime Wallet: 1,000 coins = ₦100 real airtime (min ₦200 / 2,000 coins for MTN, Airtel, Glo & 9mobile). Tap this card anytime to redeem.',
  },
  {
    id: 'play',
    title: 'Climb Levels & Earn ▶',
    body: 'Tap here to play! Build 3x+ combos for bonus coins, unlock free lifelines, and chase new personal bests.',
  },
  {
    id: 'hearts',
    title: 'Streak & Hearts ❤️',
    body: 'Log in daily for streak bonuses. Hearts refill automatically every 30 mins — or tap here to refill instantly.',
  },
  {
    id: 'modes',
    title: 'Daily Challenge & 🪙500 Duels ⚔️',
    body: 'Play the 5-question Daily Challenge or battle a friend or random opponent in a live 5-round duel for 🪙500 instant coins.',
  },
  {
    id: 'dock',
    title: 'One-Tap Quick Bar 🏆',
    body: 'Jump straight to Weekly Leaderboard prizes (₦2,000 / ₦1,000 / ₦500), Invite (+100 coins each), Friends, and Rewards.',
  },
  {
    id: 'menu',
    title: 'Dark/Light Mode & Settings ⚙️',
    body: 'Toggle Dark or Light mode anytime, or tap your avatar for Settings, How to Play, v1/v2 view, and Feedback.',
  },
];

interface Rect {
  top: number;
  left: number;
  width: number;
  height: number;
}

export function AppTour({ active }: { active: boolean }) {
  const [stepIdx, setStepIdx] = useState<number | null>(null);
  const [rect, setRect] = useState<Rect | null>(null);

  const finish = useCallback(() => {
    try { localStorage.setItem(TOUR_STORAGE_KEY, '1'); } catch { /* ignore */ }
    setStepIdx(null);
    setRect(null);
  }, []);

  // Auto-start once for first-time v2 Home visitors
  useEffect(() => {
    if (!active) return;
    try {
      if (localStorage.getItem(TOUR_STORAGE_KEY) === '1') return;
    } catch { return; }
    const t = window.setTimeout(() => setStepIdx(0), 700);
    return () => clearTimeout(t);
  }, [active]);

  // Allow replaying the tour from Guide / Settings
  useEffect(() => {
    const onReplay = () => {
      if (active) setStepIdx(0);
    };
    window.addEventListener(TOUR_EVENT, onReplay);
    return () => window.removeEventListener(TOUR_EVENT, onReplay);
  }, [active]);

  // Pause/hide if user navigates away from Home
  useEffect(() => {
    if (!active && stepIdx !== null) {
      setStepIdx(null);
      setRect(null);
    }
  }, [active, stepIdx]);

  // Measure and scroll to current target element
  useEffect(() => {
    if (stepIdx === null) return;
    const step = STEPS[stepIdx];
    if (!step) { finish(); return; }

    const el = document.querySelector<HTMLElement>(`[data-tour="${step.id}"]`);
    if (!el) {
      if (stepIdx + 1 < STEPS.length) setStepIdx(stepIdx + 1);
      else finish();
      return;
    }

    const measure = () => {
      const r = el.getBoundingClientRect();
      setRect({ top: r.top, left: r.left, width: r.width, height: r.height });
    };

    // Scroll into view unless it's fixed (like the bottom dock or top header)
    const isFixed = step.id === 'dock' || step.id === 'hearts' || step.id === 'menu';
    if (!isFixed) {
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }

    measure();
    const t1 = window.setTimeout(measure, 180);
    const t2 = window.setTimeout(measure, 420);
    window.addEventListener('resize', measure);
    window.addEventListener('scroll', measure, true);
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
      window.removeEventListener('resize', measure);
      window.removeEventListener('scroll', measure, true);
    };
  }, [stepIdx, finish]);

  if (stepIdx === null || !rect) return null;

  const step = STEPS[stepIdx];
  const isLight = document.documentElement.dataset.triviaMode === 'light';
  const pad = 6;
  const vw = window.innerWidth;
  const vh = window.innerHeight;

  const spotTop = Math.max(4, rect.top - pad);
  const spotLeft = Math.max(4, rect.left - pad);
  const spotWidth = Math.min(vw - 8, rect.width + pad * 2);
  const spotHeight = rect.height + pad * 2;

  const tooltipWidth = Math.min(340, vw - 24);
  const targetCenterX = spotLeft + spotWidth / 2;
  const tooltipLeft = Math.max(12, Math.min(vw - tooltipWidth - 12, targetCenterX - tooltipWidth / 2));
  const arrowLeft = Math.max(20, Math.min(tooltipWidth - 28, targetCenterX - tooltipLeft - 7));

  const spaceBelow = vh - (spotTop + spotHeight);
  const placeBelow = step.id !== 'dock' && spaceBelow >= 215;

  const tooltipStyle: React.CSSProperties = {
    position: 'fixed',
    left: tooltipLeft,
    width: tooltipWidth,
    zIndex: 92,
    ...(placeBelow
      ? { top: Math.min(vh - 200, spotTop + spotHeight + 14) }
      : { bottom: Math.min(vh - 180, vh - spotTop + 14) }),
  };

  const cardBg = isLight ? '#FFFFFF' : '#161036';
  const cardBorder = isLight ? 'rgba(20,14,46,0.14)' : 'rgba(255,200,50,0.45)';
  const cardText = isLight ? '#140E2E' : '#F7F5FF';
  const mutedText = isLight ? '#5E5682' : '#CBC5E8';

  return (
    <>
      {/* Click blocker */}
      <div className="fixed inset-0 z-[90]" aria-hidden="true" />

      {/* Spotlight cutout ring */}
      <div
        className="pointer-events-none fixed z-[91] rounded-[22px] transition-all duration-300 ease-out"
        style={{
          top: spotTop,
          left: spotLeft,
          width: spotWidth,
          height: spotHeight,
          boxShadow: '0 0 0 9999px rgba(6, 4, 18, 0.78), 0 0 0 2.5px #FFC832, 0 0 28px rgba(255, 200, 50, 0.45)',
        }}
      />

      {/* Floating Tooltip Popup with Arrow */}
      <div
        role="dialog"
        aria-modal="true"
        aria-label={step.title}
        style={{
          ...tooltipStyle,
          backgroundColor: cardBg,
          borderColor: cardBorder,
          color: cardText,
        }}
        className="rounded-[22px] border p-4 shadow-[0_20px_50px_rgba(0,0,0,0.55)] v2-pop"
      >
        {/* Pointer arrow */}
        <div
          style={{
            position: 'absolute',
            left: arrowLeft,
            width: 14,
            height: 14,
            backgroundColor: cardBg,
            transform: 'rotate(45deg)',
            ...(placeBelow
              ? { top: -8, borderTop: `1px solid ${cardBorder}`, borderLeft: `1px solid ${cardBorder}` }
              : { bottom: -8, borderBottom: `1px solid ${cardBorder}`, borderRight: `1px solid ${cardBorder}` }),
          }}
        />

        <div className="flex items-center justify-between gap-2 mb-1.5">
          <span className="px-2.5 py-0.5 rounded-full bg-[#FFC832]/20 text-[#FFC832] text-[10px] font-extrabold uppercase tracking-wider">
            Step {stepIdx + 1} of {STEPS.length}
          </span>
          <button
            type="button"
            onClick={finish}
            className="text-xs font-bold px-2 py-0.5 rounded-lg hover:opacity-80 transition"
            style={{ color: mutedText }}
          >
            Skip
          </button>
        </div>

        <h3 className="v2-font-disp text-base font-extrabold leading-snug">{step.title}</h3>
        <p className="mt-1 text-xs leading-relaxed" style={{ color: mutedText }}>
          {step.body}
        </p>

        <div className="mt-3.5 flex items-center justify-between gap-2">
          <div className="flex items-center gap-1">
            {STEPS.map((s, i) => (
              <span
                key={s.id}
                className={`h-1.5 rounded-full transition-all ${
                  i === stepIdx ? 'w-4 bg-[#FFC832]' : 'w-1.5 bg-white/25'
                }`}
                style={i !== stepIdx && isLight ? { backgroundColor: 'rgba(20,14,46,0.18)' } : undefined}
              />
            ))}
          </div>
          <div className="flex items-center gap-1.5">
            {stepIdx > 0 && (
              <button
                type="button"
                onClick={() => setStepIdx(stepIdx - 1)}
                className="min-h-[34px] px-3 rounded-xl text-xs font-bold border transition"
                style={{ borderColor: cardBorder, color: cardText }}
              >
                Back
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                if (stepIdx + 1 < STEPS.length) setStepIdx(stepIdx + 1);
                else finish();
              }}
              className="min-h-[34px] px-3.5 rounded-xl bg-gradient-to-r from-[#FFC832] to-[#FFA62E] text-[#140E2E] text-xs font-extrabold active:scale-95 transition"
            >
              {stepIdx + 1 < STEPS.length ? 'Next →' : "Let's Play!"}
            </button>
          </div>
        </div>
      </div>
    </>
  );
}
