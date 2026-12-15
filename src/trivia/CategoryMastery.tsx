import { useEffect, useState } from 'react';
import { Sheet, api } from './TriviaApp';
import { CATEGORIES, CATEGORY_EMOJI, masteryTitle } from './categories';
import type { CategoryMasteryRow, MasteryNext } from './categories';
import { TierBadge } from './MasteryBadge';
import { Stagger, StaggerItem } from './motion';

const EMPTY_NEXT: MasteryNext = {
  name: 'Bronze',
  badge: '🥉',
  attemptsRequired: 5,
  accuracyRequired: 60,
  attemptsRemaining: 5,
  accuracyMet: false,
  accuracyRemaining: 60,
  progress: 0,
};

function emptyRow(category: string): CategoryMasteryRow {
  return { category, attempts: 0, correct: 0, accuracy: 0, tier: null, next: EMPTY_NEXT };
}

export function CategoryMastery({ token, onClose }: { token: string; onClose: () => void }) {
  const [rows, setRows] = useState<CategoryMasteryRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = async () => {
    setLoading(true);
    setError('');
    try {
      const r = await api<{ categories: CategoryMasteryRow[] }>('category_mastery', { token });
      const byCategory = new Map((r.categories || []).map(c => [c.category, c]));
      setRows(CATEGORIES.map(category => byCategory.get(category) || emptyRow(category)));
    } catch (e: any) {
      setError(e.message || 'Could not load Category Mastery');
    }
    setLoading(false);
  };

  useEffect(() => { void load(); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [token]);

  const totalAttempts = rows.reduce((sum, row) => sum + row.attempts, 0);
  const totalCorrect = rows.reduce((sum, row) => sum + row.correct, 0);
  const overallAccuracy = totalAttempts > 0 ? Math.round((totalCorrect / totalAttempts) * 100) : 0;
  const earned = rows.filter(row => row.tier).length;
  const goldPlus = rows.filter(row => (row.tier?.index ?? 0) >= 3).length;

  return (
    <Sheet title="🎓 Category Mastery" onClose={onClose}>
      <div className="grid gap-3">
        <div className="rounded-2xl border border-amber-400/30 bg-amber-400/10 p-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <div className="text-sm font-black text-amber-300">Your category badges</div>
              <p className="mt-1 text-xs text-white/60">Only ladder and Daily Challenge answers count. Badges are earned, not bought.</p>
            </div>
            <div className="shrink-0 text-right">
              <div className="text-2xl font-black">{earned}<span className="text-sm text-white/40">/{CATEGORIES.length}</span></div>
              <div className="text-[10px] text-white/50">earned</div>
            </div>
          </div>
          <div className="mt-3 grid grid-cols-3 gap-2 text-center">
            <div className="rounded-xl bg-black/15 px-2 py-2">
              <div className="font-black text-sm">{totalAttempts.toLocaleString()}</div>
              <div className="text-[10px] text-white/50">answers</div>
            </div>
            <div className="rounded-xl bg-black/15 px-2 py-2">
              <div className="font-black text-sm">{overallAccuracy}%</div>
              <div className="text-[10px] text-white/50">accuracy</div>
            </div>
            <div className="rounded-xl bg-black/15 px-2 py-2">
              <div className="font-black text-sm">{goldPlus}</div>
              <div className="text-[10px] text-white/50">Gold+</div>
            </div>
          </div>
        </div>

        <p className="rounded-xl bg-white/5 px-3 py-2 text-[11px] leading-relaxed text-white/55">
          Friend Challenge and Guest Trial answers don’t count. Timeouts count as attempts; skipped questions don’t.
        </p>

        {loading && <p className="py-8 text-center text-sm text-white/60">Loading your badges…</p>}
        {!loading && error && (
          <div className="py-6 text-center">
            <p className="text-sm text-red-300">{error}</p>
            <button onClick={() => void load()} className="mt-3 min-h-[42px] rounded-xl bg-amber-400 px-5 text-sm font-black text-slate-900">Try again</button>
          </div>
        )}
        {!loading && !error && (
          <Stagger className="grid gap-2.5" stagger={0.025}>
            {rows.map(row => <StaggerItem key={row.category}><MasteryRow row={row} /></StaggerItem>)}
          </Stagger>
        )}
      </div>
    </Sheet>
  );
}

function MasteryRow({ row }: { row: CategoryMasteryRow }) {
  const emoji = CATEGORY_EMOJI[row.category] || '❓';
  const title = masteryTitle(row.category, row.tier);
  const next = row.next;
  const attempts = Math.min(row.attempts, next?.attemptsRequired ?? row.attempts);
  const answerLabel = row.attempts === 1 ? 'answer' : 'answers';

  return (
    <div className="rounded-2xl border border-white/10 bg-white/5 p-3">
      <div className="flex items-start gap-2.5">
        <span className="text-xl" aria-hidden="true">{emoji}</span>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <span className="text-sm font-black">{row.category}</span>
            <TierBadge tier={row.tier} />
          </div>
          {title && <p className="mt-0.5 text-[11px] font-bold text-amber-300">{title}</p>}
          <p className="mt-0.5 text-[11px] text-white/50">
            {row.attempts > 0 ? `${row.accuracy}% accuracy · ${row.attempts} ${answerLabel}` : 'No answers yet'}
          </p>
        </div>
      </div>

      {next ? (
        <div className="mt-2.5">
          <div className="flex items-center justify-between gap-2 text-[11px]">
            <span className="font-bold text-white/75">Next: {next.badge} {next.name}</span>
            <span className="text-white/50">{attempts}/{next.attemptsRequired} answers</span>
          </div>
          <div className="mt-1 h-2 overflow-hidden rounded-full bg-white/10">
            <div
              className={`h-full rounded-full transition-all ${next.accuracyMet ? 'bg-gradient-to-r from-emerald-400 to-teal-400' : 'bg-gradient-to-r from-amber-400 to-orange-400'}`}
              style={{ width: `${Math.min(100, next.progress * 100)}%` }}
            />
          </div>
          <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-[10px]">
            {next.attemptsRemaining > 0 && <span className="text-white/50">{next.attemptsRemaining} more {next.attemptsRemaining === 1 ? 'answer' : 'answers'} needed</span>}
            <span className={next.accuracyMet ? 'font-bold text-emerald-300' : 'font-bold text-amber-300'}>
              Accuracy {row.attempts > 0 ? `${row.accuracy}%` : '—'} / {next.accuracyRequired}%
            </span>
          </div>
        </div>
      ) : (
        <div className="mt-2.5 rounded-xl bg-fuchsia-500/10 px-2.5 py-2 text-[11px] font-bold text-fuchsia-200">
          👑 Mastered — every answer counts toward your legacy.
        </div>
      )}
    </div>
  );
}
