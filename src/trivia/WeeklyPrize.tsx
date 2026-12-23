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
    const key = `3via_weekly_prize_seen_${user.id}_${info.weekStart}_${info.rank}`;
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
  const referralLocked = canClaim && info.referralMet === false;

  const inviteFriend = async () => {
    const link = inviteLink(user);
    const res = await shareText(
      `🏆 I just finished #${info.rank} on 3VIA-GO and won ${money(info.naira || 0)} airtime! Join with my link and answer 3 questions — we both earn 100 free coins:`,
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

      {referralLocked && !justClaimed ? (
        <div className="mt-4 grid gap-3">
          <div className="rounded-2xl border border-amber-400/30 bg-amber-400/10 p-3.5 text-left">
            <div className="text-sm font-black text-amber-300">🔒 1 quick step to unlock your prize</div>
            <p className="mt-1 text-xs leading-relaxed text-white/80">
              Invite <b>1 new friend</b> with your link — once they sign up and answer <b>3 questions</b> right, your {money(info.naira || 0)} claim unlocks immediately (plus you both get 🪙100 bonus coins!).
            </p>
            <div className="mt-2 text-[11px] font-bold text-amber-200">
              Progress: {info.weeklyReferrals ?? 0} / {info.referralRequired ?? 1} qualified friend
            </div>
          </div>
          {err && <p className="text-xs text-amber-200">{err}</p>}
          <button type="button" onClick={inviteFriend} className="min-h-[50px] rounded-2xl bg-emerald-500 text-slate-900 font-black text-sm active:scale-95 transition">
            📤 Invite 1 Friend on WhatsApp
          </button>
          <button type="button" disabled={checkingRef} onClick={recheckReferral} className="min-h-[44px] rounded-2xl bg-white/10 font-bold text-xs disabled:opacity-50">
            {checkingRef ? 'Checking…' : '🔄 I invited a friend — Check unlock'}
          </button>
        </div>
      ) : canClaim && !justClaimed ? (
        <div className="mt-4 grid gap-3">
          {status === 'rejected' && (
            <div className="rounded-xl border border-rose-400/25 bg-rose-500/10 px-3 py-2.5 text-xs text-rose-200">
              Your previous claim was not completed. Please check the phone number and submit again.
            </div>
          )}
          <div className="rounded-xl bg-white/5 px-3 py-2.5 text-xs leading-relaxed text-white/70">
            Enter the Nigerian phone number you want us to recharge. We review weekly prize claims before sending the airtime.
          </div>
          <div className="grid gap-2">
            <label htmlFor="weekly-prize-phone" className="text-xs font-bold text-white/75">Phone number</label>
            <input id="weekly-prize-phone" value={phone} onChange={e => setPhone(e.target.value)} inputMode="tel" autoComplete="tel" placeholder="080XXXXXXXX" className="min-h-[48px] rounded-xl bg-white/10 px-3 outline-none" />
            {recentPhones.length > 0 && (
              <div className="rounded-xl border border-emerald-400/20 bg-emerald-500/10 p-2.5">
                <div className="text-[10px] font-black uppercase tracking-wider text-emerald-300">Recent numbers</div>
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  {recentPhones.map(p => (
                    <button key={p.phone} type="button" onClick={() => { setPhone(p.phone); setNetwork(p.network); }}
                      className={`min-h-[34px] rounded-lg px-2.5 text-[11px] font-bold ${phone === p.phone ? 'bg-emerald-400 text-slate-900' : 'bg-white/10 text-white/80'}`}>
                      {p.phone} · {p.network}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
          <select value={network} onChange={e => setNetwork(e.target.value)} className="min-h-[48px] rounded-xl bg-slate-800 px-3">
            {['MTN', 'Airtel', 'Glo', '9mobile'].map(n => <option key={n}>{n}</option>)}
          </select>
          {err && <p className="text-sm text-red-400">{err}</p>}
          <button disabled={busy} onClick={submit} className="min-h-[52px] rounded-2xl bg-amber-400 text-slate-900 font-black disabled:opacity-50">
            {busy ? 'Submitting…' : status === 'rejected' ? `Resubmit ${money(info.naira || 0)} claim` : `Claim ${money(info.naira || 0)} airtime`}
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
