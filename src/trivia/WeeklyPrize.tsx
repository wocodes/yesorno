import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import confetti from 'canvas-confetti';
import { api, Sheet } from './TriviaApp';
import type { TUser } from './TriviaApp';
import { inviteLink, shareText } from './Social';

export interface WeeklyPrizeClaim {
  id: number;
  phone: string;
  network: string;
  naira: number;
  status: 'pending' | 'paid' | 'rejected' | string;
  createdAt: number;
}

export interface WeeklyPrizeInfo {
  eligible: boolean;
  weekStart?: string;
  weekLabel?: string;
  rank?: number;
  medal?: string;
  naira?: number;
  score?: number;
  referralRequired?: number;
  weeklyReferrals?: number;
  referralMet?: boolean;
  status?: 'unclaimed' | 'pending' | 'paid' | 'rejected' | string;
  claim?: WeeklyPrizeClaim | null;
}

const money = (n: number) => `₦${n.toLocaleString()}`;
const STATUS_LABEL: Record<string, string> = { pending: 'Pending review', paid: 'Paid', rejected: 'Rejected', unclaimed: 'Unclaimed' };

function celebrate() {
  confetti({ particleCount: 110, spread: 80, origin: { y: 0.72 }, colors: ['#fbbf24', '#f472b6', '#a78bfa', '#34d399'] });
}

export function WeeklyPrizeBanner({ token, user }: { token: string | null; user: TUser }) {
  const [info, setInfo] = useState<WeeklyPrizeInfo | null>(null);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    setInfo(null);
    if (!token) return;
    let live = true;
    api<WeeklyPrizeInfo>('weekly_prize', { token })
      .then(r => { if (live) setInfo(r); })
      .catch(() => { if (live) setInfo(null); });
    return () => { live = false; };
  }, [token]);

  const canClaim = Boolean(info?.eligible && (info.status === 'unclaimed' || info.status === 'rejected'));

  useEffect(() => {
    if (!info?.eligible || !info.weekStart || !canClaim) return;
    // Bumped key (v2) so last week's Top 3 unclaimed/rejected winners see the upgraded payout checklist modal
    const key = `3via_weekly_prize_checklist_v2_${user.id}_${info.weekStart}_${info.rank}`;
    try {
      if (localStorage.getItem(key)) return;
      localStorage.setItem(key, '1');
    } catch { /* storage can be unavailable in private modes */ }
    setOpen(true);
    celebrate();
  }, [user.id, info?.eligible, info?.weekStart, info?.rank, canClaim]);

  if (!info?.eligible || info.status === 'paid') return null;

  const pending = info.status === 'pending';
  const rejected = info.status === 'rejected';
  return (
    <>
      <div className="relative mb-3 overflow-hidden rounded-3xl border border-amber-400/40 bg-gradient-to-br from-amber-400/20 via-fuchsia-500/10 to-indigo-500/20 p-4 text-left shadow-xl shadow-amber-500/10">
        <div className="pointer-events-none absolute -right-8 -top-10 h-28 w-28 rounded-full bg-amber-400/25 blur-2xl" />
        <div className="relative flex items-center gap-3">
          <div className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-black/25 text-2xl">{info.medal}</div>
          <div className="min-w-0 flex-1">
            <div className="text-[10px] font-black uppercase tracking-[.18em] text-amber-200/90">{pending ? 'Weekly prize claim' : rejected ? 'Weekly prize · action needed' : 'Weekly prize winner'}</div>
            <div className="mt-0.5 text-base font-black leading-tight">You finished #{info.rank} last week!</div>
            <div className="mt-0.5 text-xs text-white/75">{money(info.naira || 0)} airtime · {info.weekLabel}</div>
          </div>
          <button onClick={() => setOpen(true)} className="min-h-[42px] shrink-0 rounded-xl bg-amber-400 px-3.5 text-xs font-black text-slate-900 active:scale-95 transition">
            {pending ? 'View' : rejected ? 'Resubmit' : info.referralMet === false ? 'Unlock' : 'Claim'}
          </button>
        </div>
        <p className="relative mt-2.5 text-[11px] leading-relaxed text-white/70">
          {pending
            ? `✅ Claim received for ${info.claim?.phone || 'your number'}. We'll send the airtime after review.`
            : info.status === 'rejected'
              ? 'Your last claim could not be completed. Tap Claim to check the number and resubmit.'
              : info.referralMet === false
                ? '🔒 Invite 1 new friend (who answers 3 questions) to unlock your weekly prize claim.'
                : `Enter the phone number that should receive your ${money(info.naira || 0)} prize.`}
        </p>
      </div>
      {open && token && (
        <WeeklyPrizeSheet
          token={token}
          user={user}
          info={info}
          onClaimed={setInfo}
          onClose={() => setOpen(false)}
        />
      )}
    </>
  );
}

export function WeeklyPrizeSheet({ token, user, info, onClaimed, onClose }: {
  token: string;
  user: TUser;
  info: WeeklyPrizeInfo;
  onClaimed: (info: WeeklyPrizeInfo) => void;
  onClose: () => void;
}) {
  const recentPhones = user.rewardPhones || [];
  const [phone, setPhone] = useState(() => info.claim?.phone || recentPhones[0]?.phone || '');
  const [network, setNetwork] = useState(() => info.claim?.network || recentPhones[0]?.network || 'MTN');
  const [busy, setBusy] = useState(false);
  const [checkingRef, setCheckingRef] = useState(false);
  const [err, setErr] = useState('');
  const [justClaimed, setJustClaimed] = useState(false);
  const status = info.status || 'unclaimed';
  const canClaim = status === 'unclaimed' || status === 'rejected';
  const refRequired = info.referralRequired ?? 1;
  const weeklyRefs = info.weeklyReferrals ?? 0;
  const referralMet = refRequired === 0 || info.referralMet !== false;
  const referralLocked = canClaim && !referralMet;
  const digits = phone.replace(/\D/g, '');
  const phoneValid = digits.length >= 10 && digits.length <= 14;
  const metCount = 2 + (referralMet ? 1 : 0) + (phoneValid ? 1 : 0);

  const inviteFriend = async () => {
    const link = inviteLink(user);
    const res = await shareText(
      `🏆 I just finished #${info.rank} on 3VIA-GO and won ${money(info.naira || 0)} airtime! Join with my link and answer 3 questions — we both earn 50 bonus points:`,
      link,
    );
    if (res === 'copied') setErr('Invite link copied! Share it on WhatsApp so your friend can answer 3 questions.');
  };

  const recheckReferral = async () => {
    setCheckingRef(true);
    setErr('');
    try {
      const fresh = await api<WeeklyPrizeInfo>('weekly_prize', { token });
      onClaimed(fresh);
      if (fresh.referralMet === false) setErr('Still waiting for 1 invited friend to answer 3 questions.');
    } catch (e: any) {
      setErr(e.message);
    }
    setCheckingRef(false);
  };

  const submit = async () => {
    if (!phone.trim()) { setErr('Enter the phone number that should receive your prize.'); return; }
    setBusy(true); setErr('');
    try {
      const r = await api<{ prize: WeeklyPrizeInfo }>('claim_weekly_prize', { token, body: { phone, network } });
      onClaimed(r.prize);
      setJustClaimed(true);
      celebrate();
    } catch (e: any) {
      setErr(e.message);
    }
    setBusy(false);
  };

  return createPortal(
    <Sheet title="🏆 Weekly prize" onClose={onClose}>
      <div className="relative overflow-hidden rounded-3xl border border-amber-400/35 bg-gradient-to-br from-amber-400/20 via-orange-500/10 to-fuchsia-500/15 p-4 text-center">
        <div className="text-4xl">{info.medal}</div>
        <div className="mt-1 text-sm font-black text-amber-300">Congratulations, {user.name.split(' ')[0]}!</div>
        <p className="mt-1 text-xs leading-relaxed text-white/80">
          You finished <b>#{info.rank}</b> on the weekly leaderboard for <b>{info.weekLabel}</b>.
        </p>
        <div className="mt-3 rounded-2xl bg-black/20 px-3 py-2.5">
          <div className="text-[10px] font-black uppercase tracking-widest text-white/50">Your prize</div>
          <div className="text-2xl font-black text-amber-300">{money(info.naira || 0)} airtime</div>
        </div>
      </div>

      {canClaim && !justClaimed ? (
        <div className="mt-4 grid gap-3">
          {status === 'rejected' && (
            <div className="rounded-xl border border-rose-400/25 bg-rose-500/10 px-3 py-2.5 text-xs text-rose-200">
              Your previous claim was not completed. Please check the phone number and submit again.
            </div>
          )}

          {/* Payout Requirements Checklist */}
          <div className="rounded-2xl border border-white/12 bg-white/[0.04] p-3.5 grid gap-2.5 text-left">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-black uppercase tracking-wider text-white/55">Payout Requirements</span>
              <span className={`text-[11px] font-extrabold ${metCount === 4 ? 'text-[#2EE6A6]' : 'text-[#FFC832]'}`}>
                {metCount} / 4 met {metCount === 4 ? '✓' : ''}
              </span>
            </div>

            {/* 1. Top 3 Finish */}
            <div className="flex items-start gap-2.5 rounded-xl bg-emerald-500/10 border border-emerald-400/25 px-3 py-2">
              <span className="text-sm leading-none mt-0.5">✅</span>
              <div className="min-w-0 flex-1">
                <div className="text-xs font-extrabold text-emerald-200">Top 3 Finish Last Week</div>
                <div className="text-[11px] text-white/65">Finished #{info.rank} · {money(info.naira || 0)} airtime prize</div>
              </div>
            </div>

            {/* 2. Eligible Account */}
            <div className="flex items-start gap-2.5 rounded-xl bg-emerald-500/10 border border-emerald-400/25 px-3 py-2">
              <span className="text-sm leading-none mt-0.5">✅</span>
              <div className="min-w-0 flex-1">
                <div className="text-xs font-extrabold text-emerald-200">Eligible Account</div>
                <div className="text-[11px] text-white/65">Verified 🇳🇬 Nigeria weekly prize player</div>
              </div>
            </div>

            {/* 3. Referral Requirement */}
            <div className={`rounded-xl border px-3 py-2 ${referralMet ? 'bg-emerald-500/10 border-emerald-400/25' : 'bg-amber-400/10 border-amber-400/35'}`}>
              <div className="flex items-start gap-2.5">
                <span className="text-sm leading-none mt-0.5">{referralMet ? '✅' : '🔒'}</span>
                <div className="min-w-0 flex-1">
                  <div className={`text-xs font-extrabold ${referralMet ? 'text-emerald-200' : 'text-amber-200'}`}>
                    Refer {refRequired} New Friend {refRequired > 0 ? `(${Math.min(weeklyRefs, refRequired)} / ${refRequired})` : ''}
                  </div>
                  <div className="text-[11px] text-white/65">
                    {referralMet
                      ? 'Qualified referral confirmed!'
                      : 'Invite 1 friend who signs up & answers 3 questions right (+50 pts each).'}
                  </div>
                </div>
              </div>
              {referralLocked && (
                <div className="mt-2.5 grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={inviteFriend}
                    className="min-h-[38px] rounded-xl bg-emerald-500 text-slate-900 font-extrabold text-[11px] active:scale-95 transition"
                  >
                    📤 Share Invite
                  </button>
                  <button
                    type="button"
                    disabled={checkingRef}
                    onClick={recheckReferral}
                    className="min-h-[38px] rounded-xl bg-white/10 hover:bg-white/15 font-bold text-[11px] text-white/90 disabled:opacity-50 active:scale-95 transition"
                  >
                    {checkingRef ? 'Checking…' : '🔄 Re-check'}
                  </button>
                </div>
              )}
            </div>

            {/* 4. Phone & Network */}
            <div className={`flex items-start gap-2.5 rounded-xl border px-3 py-2 ${phoneValid ? 'bg-emerald-500/10 border-emerald-400/25' : 'bg-white/[0.04] border-white/10'}`}>
              <span className="text-sm leading-none mt-0.5">{phoneValid ? '✅' : '⬜'}</span>
              <div className="min-w-0 flex-1">
                <div className={`text-xs font-extrabold ${phoneValid ? 'text-emerald-200' : 'text-white/85'}`}>
                  Nigerian Phone &amp; Network
                </div>
                <div className="text-[11px] text-white/60">
                  {phoneValid ? `${phone.trim()} · ${network}` : 'Enter your 11-digit phone number below'}
                </div>
              </div>
            </div>
          </div>

          {/* Phone & Network Inputs */}
          <div className="grid gap-2">
            <div className="grid grid-cols-[1fr_110px] gap-2">
              <input
                id="weekly-prize-phone"
                value={phone}
                onChange={e => setPhone(e.target.value)}
                inputMode="tel"
                autoComplete="tel"
                placeholder="080XXXXXXXX"
                className="min-h-[46px] rounded-xl bg-white/10 px-3 text-sm outline-none placeholder:text-white/35"
              />
              <select
                value={network}
                onChange={e => setNetwork(e.target.value)}
                aria-label="Mobile network"
                className="min-h-[46px] rounded-xl bg-slate-800 px-2.5 text-xs font-bold"
              >
                {['MTN', 'Airtel', 'Glo', '9mobile'].map(n => <option key={n}>{n}</option>)}
              </select>
            </div>
            {recentPhones.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {recentPhones.map(p => (
                  <button
                    key={p.phone}
                    type="button"
                    onClick={() => { setPhone(p.phone); setNetwork(p.network); }}
                    className={`min-h-[30px] rounded-lg px-2.5 text-[11px] font-bold ${phone === p.phone ? 'bg-emerald-400 text-slate-900' : 'bg-white/10 text-white/75'}`}
                  >
                    {p.phone} · {p.network}
                  </button>
                ))}
              </div>
            )}
          </div>

          {err && <p className="text-xs text-amber-200">{err}</p>}

          <button
            type="button"
            disabled={busy || referralLocked || !phoneValid}
            onClick={submit}
            className={`min-h-[52px] rounded-2xl font-black text-sm transition active:scale-[.98] ${
              !referralLocked && phoneValid
                ? 'bg-gradient-to-r from-[#FFC832] to-[#FFA62E] text-[#140E2E] shadow-lg shadow-amber-500/20'
                : 'bg-white/10 text-white/45 cursor-not-allowed'
            }`}
          >
            {busy
              ? 'Submitting…'
              : referralLocked
                ? '🔒 Complete referral above to unlock payout'
                : !phoneValid
                  ? 'Enter phone number to request payout'
                  : status === 'rejected'
                    ? `💸 Resubmit ${money(info.naira || 0)} Airtime Payout`
                    : `💸 Request ${money(info.naira || 0)} Airtime Payout`}
          </button>
          <p className="text-center text-[10px] leading-relaxed text-white/40">Weekly prizes are separate from your points balance. Your airtime is sent after review.</p>
        </div>
      ) : (
        <div className="mt-4 grid gap-3">
          <div className={`rounded-2xl border p-3.5 text-left ${status === 'paid' ? 'border-emerald-400/30 bg-emerald-500/10' : 'border-amber-400/30 bg-amber-400/10'}`}>
            <div className="flex items-center justify-between gap-2">
              <div>
                <div className="text-sm font-black">{justClaimed ? '🎉 Claim received!' : status === 'paid' ? '✅ Prize paid' : '⏳ Claim received'}</div>
                <p className="mt-0.5 text-xs text-white/70">
                  {status === 'paid'
                    ? `${money(info.naira || 0)} ${info.claim?.network || ''} airtime was sent to ${info.claim?.phone || 'your number'}.`
                    : `We'll send ${money(info.naira || 0)} airtime to ${info.claim?.phone || phone} after review.`}
                </p>
              </div>
              <span className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold ${status === 'paid' ? 'bg-emerald-500/20 text-emerald-300' : 'bg-amber-500/20 text-amber-200'}`}>
                {STATUS_LABEL[status] || status}
              </span>
            </div>
            <div className="mt-2 text-[11px] text-white/45">Week of {info.weekLabel} · Finished #{info.rank}</div>
          </div>
          <button onClick={onClose} className="min-h-[48px] rounded-2xl bg-white/10 font-bold text-sm">Done</button>
        </div>
      )}
    </Sheet>,
    document.body
  );
}
