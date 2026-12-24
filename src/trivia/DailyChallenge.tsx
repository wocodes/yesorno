import { useEffect, useRef, useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { api, ExplanationCard } from './TriviaApp';
import type { TUser } from './TriviaApp';
import { inviteLink, shareText } from './Social';
import { play } from './sound';
import { MasteryUpCard } from './MasteryBadge';
import { masteryUpMessage } from './categories';
import type { MasteryUp } from './categories';
import { EASE_OUT, useUIV2 } from './motion';
import { QuestionMedia } from './QuestionMedia';

interface DailyQuestion {
  index: number;
  category: string;
  eventTag?: string;
  text: string;
  imageUrl?: string;
  options: { text: string; removed: boolean }[];
  secondsLeft: number;
}

interface DailyResult {
  grid: boolean[];
  correctCount: number;
  earned: number;
  completedAt: number;
}

interface DailyState {
  day: string;
  status: 'available' | 'in_progress' | 'completed';
  streak: number;
  bestStreak: number;
  seconds: number;
  total: number;
  user: TUser;
  correctCount?: number;
  earned?: number;
  question?: DailyQuestion;
  result?: DailyResult;
}

interface DailyAnswer {
  correct: boolean;
  correctIndex: number;
  timedOut: boolean;
  earned: number;
  explanation?: string;
  source?: string;
  sourceUrl?: string;
  completed?: boolean;
  masteryUp?: MasteryUp | null;
  state: DailyState;
}

export default function DailyChallenge({ user, token, flash, onUser, onClose }: {
  user: TUser;
  token: string;
  flash: (m: string) => void;
  onUser: (u: TUser) => void;
  onClose: () => void;
}) {
  const [state, setState] = useState<DailyState | null>(null);
  const [q, setQ] = useState<DailyQuestion | undefined>();
  const [result, setResult] = useState<DailyAnswer | null>(null);
  const [picked, setPicked] = useState<number | null>(null);
  const [left, setLeft] = useState(30);
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const v2 = useUIV2();
  const reduced = useReducedMotion();
  const answeringRef = useRef(false);
  const nextRef = useRef(false);
  const resultRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let alive = true;
    setLoading(true);
    api<DailyState>('daily_start', { token, body: {} })
      .then(s => {
        if (!alive) return;
        setState(s);
        setQ(s.question);
        setLeft(s.question?.secondsLeft ?? s.seconds);
        onUser(s.user);
      })
      .catch((e: any) => { if (alive) setError(e.message || 'Could not load the Daily Challenge'); })
      .finally(() => { if (alive) setLoading(false); });
    return () => { alive = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  useEffect(() => {
    if (!q || result || state?.status !== 'in_progress') return;
    const t = setInterval(() => setLeft(l => Math.max(0, l - 1)), 1000);
    return () => clearInterval(t);
  }, [q, result, state?.status]);

  useEffect(() => {
    if (left === 0 && q && !result && !answeringRef.current) void answer(-1);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [left, q, result]);

  useEffect(() => {
    if (result) resultRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }, [result]);

  async function answer(choice: number) {
    if (busy || result || answeringRef.current || !q) return;
    if (choice >= 0) play('click');
    answeringRef.current = true;
    setBusy(true);
    setPicked(choice);
    try {
      const r = await api<DailyAnswer>('daily_answer', {
        token,
        body: { choice: choice < 0 ? 0 : choice, index: q.index, ...(choice < 0 ? { timeout: true } : {}) },
      });
      setResult(r);
      setState(r.state);
      onUser(r.state.user);
      if (r.masteryUp) flash(masteryUpMessage(r.masteryUp));
      if (r.correct) play('correct'); else play('wrong');
    } catch (e: any) {
      flash(e.message);
      setPicked(null);
    }
    answeringRef.current = false;
    setBusy(false);
  }

  const next = async () => {
    if (!result || nextRef.current) return;
    if (result.state.status === 'completed') {
      setResult(null);
      setPicked(null);
      setState(result.state);
      setQ(undefined);
      return;
    }
    const nextIndex = result.state.question?.index;
    if (nextIndex === undefined) return;
    nextRef.current = true;
    setBusy(true);
    try {
      const s = await api<DailyState>('daily_start', { token, body: { index: nextIndex } });
      setResult(null);
      setPicked(null);
      setState(s);
      setQ(s.question);
      setLeft(s.question?.secondsLeft ?? s.seconds);
    } catch (e: any) {
      flash(e.message);
    }
    nextRef.current = false;
    setBusy(false);
  };

  const shareResult = async () => {
    if (!state) return;
    const correct = state.result?.correctCount ?? state.correctCount ?? 0;
    const grid = Array.from({ length: state.total }, (_, i) => state.result && state.result.grid[i] ? '🟩' : '🟥').join('');
    const text = `3VIA-GO Daily Challenge — ${correct}/${state.total}\n${grid}\n🔥 ${state.streak}-day streak\nCan you beat me?`;
    const r = await shareText(text, inviteLink(state.user ?? user));
    if (r === 'copied') flash('Daily result copied!');
  };

  const closeButton = (
    <button onClick={onClose} aria-label="Close Daily Challenge" className="grid h-10 w-10 place-items-center rounded-full bg-white/10 text-lg active:scale-95 transition">✕</button>
  );

  if (loading) {
    return (
      <div className="fixed inset-0 z-50 grid place-items-center bg-[#0b0820] px-6 text-center text-white">
        <div>
          <div className="text-5xl">📅</div>
          <p className="mt-4 text-white/60">Loading today's Daily Challenge…</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="fixed inset-0 z-50 grid place-items-center bg-[#0b0820] px-6 text-center text-white">
        <div className="w-full max-w-sm">
          <div className="text-5xl">😕</div>
          <h2 className="mt-4 text-2xl font-black">Couldn't open the challenge</h2>
          <p className="mt-2 text-sm text-white/60">{error}</p>
          <button onClick={onClose} className="mt-6 w-full min-h-[52px] rounded-2xl bg-amber-400 text-slate-900 font-black">Back to home</button>
        </div>
      </div>
    );
  }

  const completed = state?.status === 'completed' && !q;
  if (completed && state) {
    const correct = state.result?.correctCount ?? state.correctCount ?? 0;
    const earned = state.result?.earned ?? state.earned ?? 0;
    const grid = Array.from({ length: state.total }, (_, i) => state.result && state.result.grid[i] ? '🟩' : '🟥');
    return (
      <motion.div
        className="fixed inset-0 z-50 overflow-y-auto bg-[#0b0820] text-white font-sans"
        initial={v2 && !reduced ? { opacity: 0, scale: 0.995 } : false}
        animate={v2 ? { opacity: 1, scale: 1 } : undefined}
        transition={{ duration: 0.3, ease: EASE_OUT }}
      >
        <div className="mx-auto max-w-xl px-4 pb-24 pt-4">
          <header className="flex items-center justify-between">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.2em] text-amber-300">Daily Challenge</p>
              <p className="text-[11px] text-white/40">{state.day} · {state.total} questions</p>
            </div>
            {closeButton}
          </header>

          <section className="mt-10 text-center">
            <div className="text-6xl">🧠</div>
            <h2 className="mt-3 text-3xl font-black">Daily Challenge complete</h2>
            <p className="mt-1 text-white/60">{correct}/{state.total} correct · +{earned} pts</p>
            <div className="mt-6 flex justify-center gap-2 text-4xl" aria-label={`${correct} correct out of ${state.total}`}>
              {grid.map((cell, i) => (
                <motion.span
                  key={i}
                  initial={v2 && !reduced ? { opacity: 0, scale: 0.55, y: 6 } : false}
                  animate={v2 ? { opacity: 1, scale: 1, y: 0 } : undefined}
                  transition={{ delay: i * 0.07, type: 'spring', stiffness: 480, damping: 26 }}
                >
                  {cell}
                </motion.span>
              ))}
            </div>

            <div className="mt-6 grid grid-cols-2 gap-3">
              <div className="rounded-2xl border border-white/10 bg-white/5 p-4">
                <div className="text-2xl font-black">🔥 {state.streak}</div>
                <div className="text-xs text-white/50">Daily streak</div>
              </div>
              <div className="rounded-2xl border border-white/10 bg-white/5 p-4">
                <div className="text-2xl font-black">⭐ {earned}</div>
                <div className="text-xs text-white/50">Points earned</div>
              </div>
            </div>

            <button onClick={shareResult} className="mt-6 w-full min-h-[56px] rounded-2xl bg-emerald-500 text-slate-900 font-black active:scale-95 transition">📤 Share my result</button>
            <button onClick={onClose} className="mt-3 w-full min-h-[52px] rounded-2xl bg-white/10 font-bold active:scale-95 transition">Back to home</button>
            <p className="mt-4 text-xs text-white/40">A new challenge drops at midnight (Lagos time).</p>
            {state.bestStreak > 0 && <p className="mt-1 text-xs text-amber-300/80">Best daily streak: {state.bestStreak} 🔥</p>}
          </section>
        </div>
      </motion.div>
    );
  }

  if (!q || !state) {
    return (
      <div className="fixed inset-0 z-50 grid place-items-center bg-[#0b0820] px-6 text-center text-white">
        <div>
          <p className="text-white/60">No question available right now.</p>
          <button onClick={onClose} className="mt-4 min-h-[48px] rounded-2xl bg-amber-400 px-6 text-slate-900 font-black">Back to home</button>
        </div>
      </div>
    );
  }

  return (
    <motion.div
      className="fixed inset-0 z-50 overflow-y-auto bg-[#0b0820] text-white font-sans"
      initial={v2 && !reduced ? { opacity: 0, y: 10 } : false}
      animate={v2 ? { opacity: 1, y: 0 } : undefined}
      transition={{ duration: 0.3, ease: EASE_OUT }}
    >
      {!result && left > 0 && left <= 10 && (
        <div
          className="pointer-events-none fixed inset-0 z-30 animate-pulse"
          style={{
            background: 'radial-gradient(ellipse at 50% 45%, transparent 38%, rgba(255,56,42,.38) 78%, rgba(255,36,36,.68) 100%)',
            boxShadow: 'inset 0 0 46px rgba(255,56,42,.72), inset 0 0 100px rgba(255,98,32,.44)',
          }}
        />
      )}
      <div className="mx-auto max-w-xl px-4 pb-24 pt-4">
        <header className="flex items-center justify-between">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-amber-300">Daily Challenge</p>
            <p className="text-[11px] text-white/40">{state.day} · Question {q.index + 1} of {state.total}</p>
          </div>
          <div className="flex items-center gap-2">
            <span className="rounded-full bg-amber-400/15 px-3 py-1 text-xs font-bold text-amber-300">🔥 {state.streak}</span>
            {closeButton}
          </div>
        </header>

        <div className="mt-5 flex gap-1">
          {Array.from({ length: state.total }).map((_, i) => (
            <span key={i} className={`h-1.5 flex-1 rounded-full ${i < q.index ? 'bg-emerald-400' : i === q.index ? 'bg-amber-400' : 'bg-white/10'}`} />
          ))}
        </div>

        <div className="mt-4 flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 flex-wrap min-w-0">
            <span className="rounded-full border border-white/10 bg-white/5 px-3 py-1 text-xs text-white/70">{q.category}</span>
            {q.eventTag && (
              <span className="rounded-full border border-[#FFC832]/50 bg-[#FFC832]/15 px-2.5 py-1 text-[11px] font-extrabold text-[#FFD966]">
                🔥 {q.eventTag}
              </span>
            )}
          </div>
          <span className={`text-lg font-black shrink-0 ${!result && left <= 10 ? 'text-[#FF5252] animate-pulse' : 'text-white/80'}`}>{result ? 'Answer reveal' : `${left <= 10 ? '🔥' : '⏱'} ${left}s`}</span>
        </div>

        <motion.div
          key={q.index}
          className="mt-4 rounded-3xl border border-white/10 bg-gradient-to-br from-white/10 to-white/[.03] p-5"
          initial={v2 && !reduced ? { opacity: 0, y: 8 } : false}
          animate={v2 ? { opacity: 1, y: 0 } : undefined}
          transition={{ duration: 0.24, ease: EASE_OUT }}
        >
          <QuestionMedia src={q.imageUrl} revealed={!!result} />
          <h2 className={`font-bold leading-snug ${q.text.length > 115 ? 'text-base' : q.text.length > 80 ? 'text-lg' : 'text-xl'}`}>{q.text}</h2>
        </motion.div>

        <div className="mt-4 grid gap-3">
          {q.options.map((o, i) => {
            let cls = 'border-white/10 bg-white/5';
            if (result) {
              if (i === result.correctIndex) cls = 'border-emerald-400 bg-emerald-500/25';
              else if (i === picked) cls = 'border-red-400 bg-red-500/25';
              else cls = 'border-white/5 bg-white/[.03] opacity-40';
            }
            return (
              <button key={i} disabled={o.removed || busy || !!result} onClick={() => answer(i)}
                className={`min-h-[56px] py-2.5 text-left px-4 rounded-2xl border font-semibold ${o.text.length > 42 ? 'text-xs leading-snug' : 'text-sm leading-snug'} flex items-center gap-3 active:scale-[.98] transition ${cls} ${o.removed ? 'opacity-20' : ''}`}>
                <span className="w-9 h-9 shrink-0 rounded-xl bg-black/25 grid place-items-center text-sm font-black">{['A', 'B', 'C', 'D'][i]}</span>
                <span className="flex-1">{o.removed ? '—' : o.text}</span>
                {result && i === result.correctIndex && <span className="ml-auto text-xl font-black text-emerald-300">✓</span>}
                {result && i === picked && i !== result.correctIndex && <span className="ml-auto text-xl font-black text-red-300">✕</span>}
              </button>
            );
          })}
        </div>

        {!result ? (
          <p className="mt-5 text-center text-xs text-white/40">No lifelines in the Daily Challenge. One attempt, five questions.</p>
        ) : (
          <motion.div
            className="mt-5 text-center"
            ref={resultRef}
            initial={v2 && !reduced ? { opacity: 0, y: 8 } : false}
            animate={v2 ? { opacity: 1, y: 0 } : undefined}
            transition={{ duration: 0.26, ease: EASE_OUT }}
          >
            <p className={`text-xl font-black ${result.correct ? 'text-emerald-300' : 'text-red-300'}`}>
              {result.correct ? `Correct! +${result.earned} ⭐ pts` : result.timedOut ? "⏰ Time's up!" : 'Not quite…'}
            </p>
            {result.masteryUp && <MasteryUpCard up={result.masteryUp} />}
            <ExplanationCard explanation={result.explanation} source={result.source} sourceUrl={result.sourceUrl}
              share={{ user: state.user, category: q.category, text: q.text, options: q.options, correctIndex: result.correctIndex, picked, correct: result.correct, timedOut: result.timedOut, explanation: result.explanation, source: result.source, sourceUrl: result.sourceUrl, context: 'Daily Challenge' }}
              flash={flash} />
            <button disabled={busy} onClick={next} className="mt-3 w-full min-h-[56px] rounded-2xl bg-gradient-to-r from-amber-400 to-orange-400 text-slate-900 font-black active:scale-95 transition disabled:opacity-50">
              {busy ? 'Loading…' : result.state.status === 'completed' ? 'See daily result ▶' : 'Next question ▶'}
            </button>
          </motion.div>
        )}
      </div>
    </motion.div>
  );
}
