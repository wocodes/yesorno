import { useEffect, useMemo, useState } from 'react';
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

export function DuelSetupSheet({ token, user, target: initialTarget, onUser, onClose, flash }: {
  token: string;
  user: TUser;
  target?: DuelTarget | null;
  onUser: (u: TUser) => void;
  onClose: () => void;
  flash: (m: string) => void;
}) {
  const [target, setTarget] = useState<DuelTarget | null>(initialTarget ?? null);
  const [picking, setPicking] = useState(!initialTarget);
  const [tab, setTab] = useState<'friends' | 'players'>('friends');
  const [query, setQuery] = useState('');
  const [friends, setFriends] = useState<DuelTarget[]>([]);
  const [players, setPlayers] = useState<DuelTarget[]>([]);
  const [loadingList, setLoadingList] = useState(!initialTarget);
  const [category, setCategory] = useState<string>(CATEGORIES[0]);
  const [level, setLevel] = useState(() => Math.max(1, Math.min(15, initialTarget?.bestLevel || 5)));
  const [busy, setBusy] = useState(false);
  const [code, setCode] = useState('');
  const [err, setErr] = useState('');

  useEffect(() => {
    if (!picking) return;
    let alive = true;
    setLoadingList(true);
    Promise.all([
      api<{ friends?: { id: string; name: string; avatar?: string; online?: boolean }[] }>('friends_list', { token }).catch(() => ({ friends: [] })),
      api<{ leaders?: { id?: string; name: string; avatar?: string; online?: boolean; best_level?: number }[] }>('leaderboard&period=week', { token }).catch(() => ({ leaders: [] })),
      api<{ leaders?: { id?: string; name: string; avatar?: string; online?: boolean; best_level?: number }[] }>('leaderboard&period=all', { token }).catch(() => ({ leaders: [] })),
    ]).then(([fr, wk, all]) => {
      if (!alive) return;
      const fList: DuelTarget[] = (fr.friends || [])
        .filter(f => f.id && f.id !== user.id)
        .map(f => ({ id: f.id, name: f.name, avatar: f.avatar, online: !!f.online }));
      const map = new Map<string, DuelTarget>();
      for (const r of [...(wk.leaders || []), ...(all.leaders || [])]) {
        if (!r.id || r.id === user.id || map.has(r.id)) continue;
        map.set(r.id, { id: r.id, name: r.name, avatar: r.avatar, online: !!r.online, bestLevel: r.best_level });
      }
      const pList = Array.from(map.values()).sort((a, b) => Number(!!b.online) - Number(!!a.online));
      setFriends(fList);
      setPlayers(pList);
      if (fList.length === 0) setTab('players');
      setLoadingList(false);
    });
    return () => { alive = false; };
  }, [picking, token, user.id]);

  const filtered = useMemo(() => {
    const src = tab === 'friends' ? friends : players;
    const q = query.trim().toLowerCase();
    return q ? src.filter(p => p.name.toLowerCase().includes(q)) : src;
  }, [tab, friends, players, query]);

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

  const selectTarget = (p: DuelTarget) => {
    setTarget(p);
    setPicking(false);
    if (p.bestLevel) setLevel(Math.max(1, Math.min(15, p.bestLevel)));
  };

  const create = async () => {
    if (busy || !target) return;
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
    <Sheet title={target && !picking ? `⚔️ Play against ${target.name}` : '⚔️ Challenge a Friend'} onClose={onClose}>
      <div className="grid gap-4">
        {picking || !target ? (
          <div className="grid gap-3">
            <div className="rounded-2xl bg-white/5 px-3.5 py-3 text-xs leading-relaxed text-white/75">
              Pick a player to duel on the <b className="text-white">same 5 questions</b>. Winner takes <b className="text-amber-300">₦100 airtime</b>!
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setTab('friends')}
                className={`flex-1 min-h-[38px] rounded-xl text-xs font-bold transition ${tab === 'friends' ? 'bg-amber-400 text-slate-900' : 'bg-white/10 text-white/75'}`}
              >
                Friends ({friends.length})
              </button>
              <button
                type="button"
                onClick={() => setTab('players')}
                className={`flex-1 min-h-[38px] rounded-xl text-xs font-bold transition ${tab === 'players' ? 'bg-amber-400 text-slate-900' : 'bg-white/10 text-white/75'}`}
              >
                All Players ({players.length})
              </button>
            </div>
            <input
              type="search"
              value={query}
              onChange={e => setQuery(e.target.value)}
              placeholder="Search player name…"
              className="w-full min-h-[42px] rounded-xl bg-white/10 px-3.5 text-sm outline-none placeholder:text-white/40"
            />
            {loadingList ? (
              <p className="py-6 text-center text-xs text-white/50">Loading players…</p>
            ) : filtered.length === 0 ? (
              <p className="py-6 text-center text-xs text-white/50">
                {tab === 'friends' ? 'No friends matched. Switch to All Players to challenge anyone!' : 'No players found.'}
              </p>
            ) : (
              <div className="grid max-h-[46vh] gap-2 overflow-y-auto pr-0.5">
                {filtered.map(p => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => selectTarget(p)}
                    className="flex items-center gap-3 rounded-2xl border border-white/10 bg-white/[0.06] px-3 py-2.5 text-left transition hover:border-amber-400/40 hover:bg-white/10 active:scale-[.99]"
                  >
                    <PlayerAvatar src={p.avatar || ''} name={p.name} online={p.online} className="h-10 w-10 shrink-0" />
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-sm font-bold">{p.name}</div>
                      <div className={`text-[11px] ${p.online ? 'text-emerald-300' : 'text-white/45'}`}>
                        {p.online ? 'Online now' : 'Offline · gets notified'}
                      </div>
                    </div>
                    <span className="shrink-0 rounded-full bg-amber-400/15 px-3 py-1 text-[11px] font-extrabold text-amber-300">
                      Duel →
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>
        ) : (
          <>
            <div className="flex items-center gap-3 rounded-2xl border border-amber-400/25 bg-gradient-to-br from-amber-400/15 via-fuchsia-500/10 to-indigo-500/15 p-3.5">
              <PlayerAvatar src={target.avatar || ''} name={target.name} online={target.online} className="h-11 w-11" />
              <div className="min-w-0 flex-1">
                <div className="truncate text-sm font-black">{target.name}</div>
                <div className="text-[11px] text-white/55">
                  {target.online ? 'Online now' : 'Offline · they’ll see the duel in notifications'}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setPicking(true)}
                className="shrink-0 rounded-full bg-white/10 px-2.5 py-1 text-[11px] font-bold text-white/80 hover:bg-white/20"
              >
                Change
              </button>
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
          </>
        )}
      </div>
    </Sheet>
  );
}
