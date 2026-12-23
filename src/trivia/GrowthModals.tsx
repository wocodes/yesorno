import { useEffect, useState } from 'react';
import { Gift, Share2, Copy, ShieldCheck, Star, Sparkles } from 'lucide-react';
import type { TUser } from './TriviaApp';
import { inviteLink, shareText } from './Social';
import { TOUR_STORAGE_KEY } from './AppTour';
import { isAndroidApp } from './nativeBridge';
import { GoldCoin } from './CoinIcon';

const ZERO_REF_KEY = '3via_zero_ref_modal_at';
const ENJOY_KEY = '3via_enjoy_modal_at';
const THREE_DAYS_MS = 3 * 86400 * 1000;
const SEVEN_DAYS_MS = 7 * 86400 * 1000;
const PLAY_STORE_URL = 'https://play.google.com/store/apps/details?id=top.chillon.threevia';

function withinCooldown(key: string, ms: number): boolean {
  try {
    const raw = Number(localStorage.getItem(key) || '0');
    return raw > 0 && Date.now() - raw < ms;
  } catch {
    return false;
  }
}

function markShown(key: string) {
  try { localStorage.setItem(key, String(Date.now())); } catch { /* ignore */ }
}

/** Shown once every 3 days on Home to returning players who still have 0 referrals. */
export function ZeroReferralModal({
  user,
  active,
  flash,
}: {
  user: TUser;
  active: boolean;
  flash: (m: string) => void;
}) {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!active) return;
    if ((user.referrals ?? 0) > 0 || (user.totalCorrect ?? 0) < 3) return;
    try {
      if (localStorage.getItem(TOUR_STORAGE_KEY) !== '1') return; // Never collide with onboarding tour
    } catch { return; }
    if (withinCooldown(ZERO_REF_KEY, THREE_DAYS_MS)) return;

    const t = window.setTimeout(() => {
      markShown(ZERO_REF_KEY);
      setOpen(true);
    }, 1100);
    return () => clearTimeout(t);
  }, [active, user.referrals, user.totalCorrect]);

  if (!open) return null;

  const link = inviteLink(user);
  const msg = "🧠 I've been playing 3VIA-GO — fast-paced global trivia where you learn, duel friends, and climb the leaderboards! Join with my link and we both get 50 bonus points:";

  const share = async () => {
    const r = await shareText(msg, link);
    if (r === 'copied') flash('Invite link copied — paste it anywhere!');
    setOpen(false);
  };

  const copy = async () => {
    try { await navigator.clipboard.writeText(link); flash('Invite link copied!'); }
    catch { flash(link); }
  };

  return (
    <div className="fixed inset-0 z-[82] bg-[#070414]/80 backdrop-blur-md grid place-items-center p-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Invite a friend and earn 100 coins"
        className="v2-pop relative w-full max-w-sm rounded-[28px] bg-[#120D2D] border border-[#FFC832]/45 p-6 text-center text-white overflow-hidden shadow-[0_24px_70px_rgba(0,0,0,0.65)]"
      >
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(260px_180px_at_50%_0%,rgba(255,200,50,.22),transparent_70%)]" />
        <div className="relative z-10 grid gap-4">
          <div className="mx-auto inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#2EE6A6]/15 border border-[#2EE6A6]/40 text-[#2EE6A6] text-[11px] font-extrabold uppercase tracking-wider">
            <Sparkles className="w-3.5 h-3.5" /> Free Bonus Waiting
          </div>

          <div className="relative overflow-hidden rounded-[22px] bg-gradient-to-br from-[#FFD447] via-[#FFB82E] to-[#FF9F38] p-4 text-[#140E2E] shadow-lg shadow-amber-500/20">
            <Gift className="pointer-events-none absolute -right-3 -bottom-3 w-24 h-24 text-[#140E2E] opacity-[0.06] -rotate-12" strokeWidth={1.4} />
            <div className="text-[11px] font-extrabold uppercase tracking-wider opacity-80">You &amp; Your Friend Both Get</div>
            <div className="v2-font-disp text-[34px] font-extrabold leading-none mt-1 inline-flex items-center justify-center gap-2"><GoldCoin className="w-8 h-8" /> 100 Coins</div>
            <div className="text-xs font-bold opacity-85 mt-1">Paid once they answer 3 questions right!</div>
          </div>

          <div>
            <h3 className="v2-font-disp text-xl font-extrabold leading-snug">
              Invite your first friend, {user.name.split(' ')[0]}!
            </h3>
            <p className="mt-1.5 text-xs text-[#CBC5E8] leading-relaxed">
              You haven’t referred anyone yet. Share 3VIA-GO with friends or family so they can learn, duel you, and win free airtime too!
            </p>
          </div>

          <div className="grid gap-2">
            <button
              type="button"
              onClick={share}
              className="min-h-[52px] rounded-[18px] v2-btn-gold font-extrabold text-sm inline-flex items-center justify-center gap-2 active:scale-95 transition"
            >
              <Share2 className="w-4 h-4" /> Share &amp; Earn <GoldCoin className="w-4 h-4" />100
            </button>
            <button
              type="button"
              onClick={copy}
              className="min-h-[44px] rounded-[15px] bg-white/10 hover:bg-white/15 font-bold text-xs text-white/90 inline-flex items-center justify-center gap-1.5 active:scale-95 transition"
            >
              <Copy className="w-3.5 h-3.5" /> Copy Invite Link
            </button>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="py-1.5 text-xs font-bold text-[#A69FC9] hover:text-white transition"
            >
              Maybe later
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

/** Shown once every 7 days right after a correct answer (never during active timer) when player is in flow. */
export function EnjoyingModal({
  user,
  open,
  onClose,
  onRate,
  flash,
}: {
  user: TUser;
  open: boolean;
  onClose: () => void;
  onRate: (stars: number) => void;
  flash: (m: string) => void;
}) {
  if (!open) return null;

  const link = inviteLink(user);
  const msg = "🧠 I'm loving 3VIA-GO — fast-paced global trivia where you learn cool facts, duel friends, and climb the leaderboards! Join with my link and we both get 50 bonus points:";
  const onAndroid = isAndroidApp();

  const share = async () => {
    const r = await shareText(msg, link);
    if (r === 'copied') flash('Invite link copied!');
  };

  return (
    <div className="fixed inset-0 z-[84] bg-[#070414]/82 backdrop-blur-md grid place-items-center p-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Enjoying 3VIA-GO? Share and rate"
        className="v2-pop relative w-full max-w-sm rounded-[28px] bg-[#120D2D] border border-[#7C5CFF]/55 p-6 text-center text-white overflow-hidden shadow-[0_24px_70px_rgba(0,0,0,0.65)]"
      >
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(260px_180px_at_50%_0%,rgba(124,92,255,.32),transparent_70%)]" />
        <div className="relative z-10 grid gap-3.5">
          <div className="mx-auto w-12 h-12 rounded-2xl bg-[#FFC832]/15 border border-[#FFC832]/40 grid place-items-center text-2xl">
            💜
          </div>

          <div>
            <h3 className="v2-font-disp text-[22px] font-extrabold leading-tight">
              Looks like you’re enjoying 3VIA-GO!
            </h3>
            <p className="mt-1.5 text-xs text-[#CBC5E8] leading-relaxed">
              You’re on a roll! Take a quick second to share 3VIA-GO with your friends (you both get <b className="text-[#FFC832]">🪙100 coins</b>) or leave us a rating.
            </p>
          </div>

          {/* Progress-Saved Reassurance */}
          <div className="rounded-2xl bg-[#2EE6A6]/12 border border-[#2EE6A6]/35 px-3.5 py-2.5 flex items-center gap-2 text-left text-[11px] font-bold text-[#2EE6A6]">
            <ShieldCheck className="w-4 h-4 shrink-0" />
            <span>Your progress &amp; level are safely saved — you can come right back and continue where you stopped!</span>
          </div>

          {/* Quick 5-Star Rating Row (if not rated yet) */}
          {!user.appRating && (
            <div className="rounded-2xl bg-white/[0.06] border border-white/10 p-3">
              <div className="text-[11px] font-bold text-[#DDD7FA] mb-1.5 inline-flex items-center gap-1">
                <Star className="w-3.5 h-3.5 text-[#FFC832] fill-current" /> Tap a star to rate 3VIA-GO
              </div>
              <div className="flex items-center justify-center gap-2">
                {[1, 2, 3, 4, 5].map(n => (
                  <button
                    key={n}
                    type="button"
                    onClick={() => { onClose(); onRate(n); }}
                    aria-label={`Rate ${n} stars`}
                    className="w-10 h-10 rounded-xl bg-white/10 hover:bg-[#FFC832]/25 text-2xl text-[#FFC832] active:scale-90 transition grid place-items-center"
                  >
                    ★
                  </button>
                ))}
              </div>
              {onAndroid && (
                <a
                  href={PLAY_STORE_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-2 inline-block text-[11px] font-bold text-[#2EE6A6] underline underline-offset-2"
                >
                  Or rate us on Google Play →
                </a>
              )}
            </div>
          )}

          <div className="grid gap-2 pt-0.5">
            <button
              type="button"
              onClick={share}
              className="min-h-[50px] rounded-[18px] v2-btn-gold font-extrabold text-sm inline-flex items-center justify-center gap-2 active:scale-95 transition"
            >
              <Share2 className="w-4 h-4" /> Share with Friends (+<GoldCoin className="w-4 h-4" />100)
            </button>
            <button
              type="button"
              onClick={onClose}
              className="min-h-[44px] rounded-[15px] bg-white/10 hover:bg-white/15 font-bold text-xs text-white/90 active:scale-95 transition"
            >
              Continue Playing ▶
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

export function shouldShowEnjoyingModal(): boolean {
  if (withinCooldown(ENJOY_KEY, SEVEN_DAYS_MS)) return false;
  markShown(ENJOY_KEY);
  return true;
}
