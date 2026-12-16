import { useState } from 'react';
import { Sheet, api } from './TriviaApp';
import type { TUser } from './TriviaApp';
import { CATEGORIES, CATEGORY_EMOJI } from './categories';
import { PlayerAvatar } from './Presence';
import { FriendChallenge } from './FriendChallenge';

export interface DuelTarget {
  id: string;
  name: string;
  avatar?: string;
  online?: boolean;
  bestLevel?: number;
}

const LEVEL_HINTS: Record<number, string> = {
  1: 'Warm-up',
  2: 'Warm-up',
  3: 'Warm-up',
  4: 'Easy',
  5: 'Easy',
  6: 'Easy',
  7: 'Medium',
  8: 'Medium',
  9: 'Medium',
  10: 'Hard',
  11: 'Hard',
  12: 'Hard',
  13: 'Genius',
  14: 'Genius',
  15: 'Genius',
};

export function DuelSetupSheet({ token, user, target, onUser, onClose, flash }: {
  token: string;
  user: TUser;
  target: DuelTarget;
  onUser: (u: TUser) => void;
  onClose: () => void;
  flash: (m: string) => void;
}) {
  const [category, setCategory] = useState<string>(CATEGORIES[0]);
  const [level, setLevel] = useState(() => Math.max(1, Math.min(15, target.bestLevel || 5)));
  const [busy, setBusy] = useState(false);
  const [code, setCode] = useState('');
  const [err, setErr] = useState('');

  if (code) {
    return (
      <FriendChallenge
        token={token}
        user={user}
        initialCode={code}
        onUser={onUser}
        onClose={onClose}
        flash={flash}
      />
    );
  }

  const create = async () => {
    if (busy) return;
    setBusy(true);
    setErr('');
    try {
      const r = await api<{ code: string }>('duel_create', {
        token,
        body: { targetId: target.id, category, level },
      });
      setCode(r.code);
    } catch (e: any) {
      setErr(e.message || 'Could not start duel');
    }
    setBusy(false);
  };

  return (
    <Sheet title={`⚔️ Play against ${target.name}`} onClose={onClose}>
      <div className="grid gap-4">
        <div className="flex items-center gap-3 rounded-2xl border border-amber-400/25 bg-gradient-to-br from-amber-400/15 via-fuchsia-500/10 to-indigo-500/15 p-3.5">
          <PlayerAvatar src={target.avatar || ''} name={target.name} online={target.online} className="h-11 w-11" />
          <div className="min-w-0 flex-1">
            <div className="truncate text-sm font-black">{target.name}</div>
            <div className="text-[11px] text-white/55">
              {target.online ? 'Online now' : 'Offline · they’ll see the duel in notifications'}
            </div>
          </div>
          <span className="shrink-0 rounded-full bg-amber-400/20 px-2.5 py-1 text-[10px] font-black text-amber-200">₦100 prize</span>
        </div>

        <div className="rounded-2xl bg-white/5 px-3.5 py-3 text-xs leading-relaxed text-white/70">
          Both players answer the <b className="text-white">same 5 questions</b>. The player with the most correct answers wins <b className="text-amber-300">₦100 airtime</b>. A draw awards no airtime.
        </div>

        <div className="grid gap-2">
          <label htmlFor="duel-category" className="text-xs font-bold text-white/75">Category</label>
          <select
            id="duel-category"
            value={category}
            onChange={e => setCategory(e.target.value)}
            className="min-h-[48px] rounded-xl bg-slate-800 px-3 text-sm outline-none"
          >
            {CATEGORIES.map(c => (
              <option key={c} value={c}>{CATEGORY_EMOJI[c] || '🧠'} {c}</option>
            ))}
          </select>
        </div>

        <div className="grid gap-2">
          <label htmlFor="duel-level" className="text-xs font-bold text-white/75">Level</label>
          <select
            id="duel-level"
            value={level}
            onChange={e => setLevel(Number(e.target.value))}
            className="min-h-[48px] rounded-xl bg-slate-800 px-3 text-sm outline-none"
          >
            {Array.from({ length: 15 }, (_, i) => i + 1).map(n => (
              <option key={n} value={n}>Level {n} · {LEVEL_HINTS[n] || 'Trivia'}</option>
            ))}
          </select>
          <p className="text-[10px] text-white/40">Question difficulty rises with the level, just like the main game.</p>
        </div>

        {err && <p className="rounded-xl border border-rose-400/25 bg-rose-500/10 px-3 py-2 text-xs text-rose-200">{err}</p>}

        <button
          disabled={busy}
          onClick={create}
          className="min-h-[52px] rounded-2xl bg-gradient-to-r from-amber-400 via-orange-400 to-pink-500 text-sm font-black text-slate-900 shadow-lg shadow-orange-500/20 disabled:opacity-50"
        >
          {busy ? 'Creating duel…' : 'Send duel & play my 5 questions'}
        </button>
        <p className="text-center text-[10px] leading-relaxed text-white/40">
          You’ll play your 5 questions now. {target.name} gets the same questions in their notifications. Winner claims the airtime after review.
        </p>
      </div>
    </Sheet>
  );
}
