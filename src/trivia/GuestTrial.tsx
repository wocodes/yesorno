import { useEffect, useState } from 'react';
import { api, LETTERS } from './TriviaApp';
import { play } from './sound';
import { PresenceDot } from './Presence';

interface GuestQ { id: number; category: string; text: string; options: string[]; answer: number; explanation?: string; source?: string }
interface PayoutItem { id: number; firstName: string; state: string; naira: number; network: string; online?: boolean; createdAt: number }

export const GUEST_BONUS_KEY = '3via_guest_bonus';

function timeAgo(ts: number) {
  const s = Math.max(1, Math.floor(Date.now() / 1000) - ts);
  if (s < 3600) return `${Math.max(1, Math.floor(s / 60))}m ago`;
  if (s < 86400) return `${Math.floor(s / 3600)}h ago`;
  return `${Math.floor(s / 86400)}d ago`;
}

export function RecentPayoutsFeed({ compact = false }: { compact?: boolean }) {
  const [items, setItems] = useState<PayoutItem[]>([]);
  useEffect(() => {
    api<{ payouts: PayoutItem[] }>('recent_payouts').then(r => setItems(r.payouts || [])).catch(() => undefined);
  }, []);

  if (items.length === 0) return null;

  return (
    <div className={`${compact ? 'mt-4' : 'mt-6'} rounded-2xl border border-emerald-400/25 bg-emerald-500/10 p-3.5 text-left`}>
      <div className="text-[11px] font-black uppercase tracking-wider text-emerald-300 mb-2">✅ Verified Recent Payouts</div>
      <div className="grid gap-1.5">
        {items.slice(0, compact ? 3 : 5).map(p => (
          <div key={p.id} className="flex items-center justify-between text-xs text-white/85">
            <span className="truncate">
              <b>{p.firstName}</b>{p.online && <PresenceDot online size="h-1.5 w-1.5" ring={false} className="mx-1 align-middle" />}{p.state ? ` (${p.state})` : ''} received <b className="text-amber-300">₦{p.naira.toLocaleString()} {p.network}</b>
            </span>
            <span className="text-[11px] text-white/45 shrink-0 ml-2">{timeAgo(p.createdAt)}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

export function GuestTrialCard({ onFinish }: { onFinish: (earned: number) => void }) {
  const [qs, setQs] = useState<GuestQ[]>([]);
  const [idx, setIdx] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);
  const [score, setScore] = useState(0);
  const [done, setDone] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api<{ questions: GuestQ[] }>('guest_trial')
      .then(r => setQs(r.questions || []))
      .catch(() => setQs([]))
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <div className="mt-6 nv-glass rounded-3xl p-6 text-center text-sm text-white/60">Loading 3 quick questions…</div>;
  if (qs.length === 0) return null;

  const q = qs[idx];
  const earned = score * 10;

  const pick = (i: number) => {
    if (picked !== null) return;
    setPicked(i);
    const right = i === q.answer;
    if (right) { setScore(s => s + 1); play('correct'); }
    else play('wrong');
  };

  const next = () => {
    if (idx + 1 >= qs.length) {
      const total = score * 10;
      localStorage.setItem(GUEST_BONUS_KEY, String(total));
      setDone(true);
      onFinish(total);
    } else {
      setIdx(i => i + 1);
      setPicked(null);
    }
  };

  if (done) {
    return (
      <div className="mt-6 nv-glass rounded-3xl p-6 text-center nv-pop border border-amber-400/35">
        <div className="text-3xl font-black text-amber-300">🔥 {score}/{qs.length} Correct!</div>
        <p className="mt-2 text-sm text-white/85">
          {earned > 0
            ? <>You earned <b className="text-amber-300">🪙{earned} starter coins</b>! Sign in with Google below to claim them and keep climbing to ₦100 airtime.</>
            : 'Nice warm-up! Sign in with Google below to start earning points and climbing the leaderboards.'}
        </p>
      </div>
    );
  }

  return (
    <div className="mt-6 nv-glass rounded-3xl p-5 text-left nv-pop">
      <div className="flex items-center justify-between text-xs text-white/60 mb-2">
        <span className="font-bold text-amber-300">Free Trial · Q{idx + 1}/{qs.length}</span>
        <span>{q.category}</span>
      </div>
      <h3 className="text-base font-bold leading-snug mb-3">{q.text}</h3>
      <div className="grid gap-2">
        {q.options.map((opt, i) => {
          let cls = 'bg-white/10 border-white/10';
          if (picked !== null) {
            if (i === q.answer) cls = 'bg-emerald-500/30 border-emerald-400';
            else if (i === picked) cls = 'bg-red-500/30 border-red-400';
            else cls = 'bg-white/5 opacity-40 border-white/5';
          }
          return (
            <button key={i} disabled={picked !== null} onClick={() => pick(i)}
              className={`min-h-[48px] text-left px-3.5 rounded-xl border text-sm font-semibold flex items-center gap-2.5 ${cls}`}>
              <span className="w-6 h-6 shrink-0 rounded-full bg-black/30 grid place-items-center text-xs">{LETTERS[i]}</span>
              <span>{opt}</span>
            </button>
          );
        })}
      </div>
      {picked !== null && (
        <div className="mt-3 text-center">
          <p className={`font-bold text-sm ${picked === q.answer ? 'text-emerald-300' : 'text-red-300'}`}>
            {picked === q.answer ? 'Correct! +10 🪙' : 'Not quite!'}
          </p>
          {q.explanation && <p className="mt-1 text-xs text-white/75 text-left">💡 {q.explanation}</p>}
          <button onClick={next} className="mt-3 w-full min-h-[46px] rounded-xl bg-amber-400 text-slate-900 font-black text-sm">
            {idx + 1 >= qs.length ? 'Finish & Claim Coins →' : 'Next Question →'}
          </button>
        </div>
      )}
    </div>
  );
}
