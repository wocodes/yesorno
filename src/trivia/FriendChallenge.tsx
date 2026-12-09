import { useEffect, useRef, useState } from 'react';
import { Sheet, api, LETTERS } from './TriviaApp';
import type { TUser } from './TriviaApp';
import { shareText } from './Social';
import { play } from './sound';
import { AirtimeProgress } from './AirtimeProgress';
import { PlayerAvatar } from './Presence';
import { FriendButton } from './FriendButton';

interface ChPlayer { id: string; name: string; avatar: string; online?: boolean; score: number; status: string; isMe: boolean; friendStatus?: string }
interface ChQ { id: number; index: number; category: string; text: string; options: { text: string; removed: boolean }[]; secondsLeft: number }
interface ChState { code: string; creatorName: string; total: number; seconds: number; status?: string; score?: number; answers?: number[]; question?: ChQ; players: ChPlayer[] }
interface ChAns { correct: boolean; correctIndex: number; timedOut: boolean; explanation: string; state: ChState; user: TUser }

const SITE = 'https://yesorno.chillon.top/trivia/';

export function FriendChallenge({ token, user, initialCode, onUser, onClose, flash }: {
  token: string; user: TUser; initialCode?: string; onUser: (u: TUser) => void; onClose: () => void; flash: (m: string) => void;
}) {
  const [state, setState] = useState<ChState | null>(null);
  const [q, setQ] = useState<ChQ | undefined>();
  const [res, setRes] = useState<ChAns | null>(null);
  const [picked, setPicked] = useState<number | null>(null);
  const [left, setLeft] = useState(30);
  const [busy, setBusy] = useState(false);
  const [codeInput, setCodeInput] = useState(initialCode || '');
  const answering = useRef(false);

  const load = async (action: 'challenge_create' | 'challenge_join', code?: string) => {
    setBusy(true);
    try {
      const s = await api<ChState>(action, { token, body: code ? { code } : {} });
      setState(s); setQ(s.question); setLeft(s.question?.secondsLeft ?? s.seconds); setRes(null); setPicked(null);
      play('start');
    } catch (e: any) { flash(e.message); }
    setBusy(false);
  };

  useEffect(() => { if (initialCode) void load('challenge_join', initialCode); /* eslint-disable-next-line */ }, [initialCode]);

  useEffect(() => {
    if (!q || res) return;
    const t = setInterval(() => setLeft(l => Math.max(0, l - 1)), 1000);
    return () => clearInterval(t);
  }, [q, res]);

  useEffect(() => {
    if (left === 0 && q && !res && !answering.current) void answer(-1);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [left, q, res]);

  const answer = async (choice: number) => {
    if (!state || busy || res || answering.current) return;
    answering.current = true; setBusy(true); setPicked(choice);
    if (choice >= 0) play('click');
    try {
      const r = await api<ChAns>('challenge_answer', { token, body: { code: state.code, choice: choice < 0 ? 0 : choice, ...(choice < 0 ? { timeout: true } : {}) } });
      setRes(r); onUser(r.user);
      play(r.correct ? 'correct' : 'wrong');
    } catch (e: any) { flash(e.message); }
    answering.current = false; setBusy(false);
  };

  const next = () => {
    if (!res) return;
    setState(res.state); setQ(res.state.question); setLeft(res.state.question?.secondsLeft ?? res.state.seconds); setRes(null); setPicked(null);
  };

  const share = async () => {
    if (!state) return;
    const url = `${SITE}?challenge=${state.code}`;
    const txt = `⚔️ I scored ${state.score ?? 0}/${state.total} on a 3VIA Friend Challenge! Think you can beat me on the exact same 5 questions?`;
    const r = await shareText(txt, url);
    if (r === 'copied') flash('Challenge link copied!');
  };

  return (
    <Sheet title={state ? `⚔️ Challenge #${state.code}` : '⚔️ Friend Challenge'} onClose={onClose}>
      {!state ? (
        <div className="grid gap-3">
          <p className="text-sm text-white/70">Play 5 questions and send the link to a friend — they’ll face the exact same 5 questions to see who scores higher!</p>
          <button disabled={busy} onClick={() => load('challenge_create')} className="min-h-[52px] rounded-2xl bg-amber-400 text-slate-900 font-black disabled:opacity-50">
            {busy ? 'Creating…' : 'Create 5-Question Challenge'}
          </button>
          <div className="flex items-center gap-2 pt-2">
            <input value={codeInput} onChange={e => setCodeInput(e.target.value.toUpperCase())} placeholder="Or enter 6-char code" className="flex-1 min-h-[46px] rounded-xl bg-white/10 px-3 text-sm outline-none uppercase" />
            <button disabled={busy || !codeInput.trim()} onClick={() => load('challenge_join', codeInput.trim())} className="min-h-[46px] px-4 rounded-xl bg-white/15 font-bold text-sm disabled:opacity-40">Join</button>
          </div>
        </div>
      ) : state.status === 'completed' || !q ? (
        <div className="grid gap-3 text-center">
          <div className="text-3xl font-black text-amber-400">{state.score ?? 0} / {state.total}</div>
          <p className="text-sm text-white/70">Share this challenge link so friends can try to beat your score on the same 5 questions.</p>
          <AirtimeProgress coins={user.coins} compact className="mt-2" />
          <button onClick={share} className="min-h-[50px] rounded-2xl bg-emerald-500 text-slate-900 font-black">📤 Share Challenge Link</button>
          <div className="mt-2 text-left">
            <h4 className="text-xs font-bold uppercase text-white/50 mb-2">Scoreboard</h4>
            {state.players.map((p, i) => (
              <div key={p.id} className="flex items-center gap-2.5 py-2 border-b border-white/10 text-sm">
                <span className="w-5 text-white/50">{i + 1}</span>
                <PlayerAvatar src={p.avatar} name={p.name} online={p.online} className="w-7 h-7" dotSize="h-2 w-2" />
                <span className="flex min-w-0 flex-1 items-center gap-1 font-semibold">
                  <span className="truncate">{p.name}{p.isMe ? ' (You)' : ''}</span>
                  {!p.isMe && <FriendButton token={token} userId={p.id} name={p.name} status={p.friendStatus} flash={flash} />}
                </span>
                <span className="font-black text-amber-400">{p.score}/{state.total}</span>
              </div>
            ))}
          </div>
        </div>
      ) : (
        <div>
          <div className="flex items-center justify-between text-xs text-white/70 mb-2">
            <span>Q{q.index + 1}/{state.total} · {q.category}</span>
            <span className={`font-mono font-bold ${left <= 5 ? 'text-red-400' : ''}`}>{left}s</span>
          </div>
          <h4 className="text-base font-bold leading-snug mb-3">{q.text}</h4>
          <div className="grid gap-2">
            {q.options.map((o, i) => {
              let cls = 'bg-white/10 border-white/10';
              if (res) {
                if (i === res.correctIndex) cls = 'bg-emerald-500/30 border-emerald-400';
                else if (i === picked) cls = 'bg-red-500/30 border-red-400';
                else cls = 'bg-white/5 opacity-40 border-white/5';
              }
              return (
                <button key={i} disabled={busy || !!res} onClick={() => answer(i)}
                  className={`min-h-[48px] text-left px-3.5 rounded-xl border text-sm font-semibold flex items-center gap-2.5 ${cls}`}>
                  <span className="w-6 h-6 shrink-0 rounded-full bg-black/30 grid place-items-center text-xs">{LETTERS[i]}</span>
                  <span>{o.text}</span>
                </button>
              );
            })}
          </div>
          {res && (
            <div className="mt-3 text-center">
              <p className={`font-bold ${res.correct ? 'text-emerald-300' : 'text-red-300'}`}>{res.correct ? 'Correct! +5 🪙' : res.timedOut ? "Time's up!" : 'Wrong'}</p>
              <AirtimeProgress coins={res.user.coins} compact className="mt-2" />
              {res.explanation && <p className="text-xs text-white/70 mt-1">{res.explanation}</p>}
              <button onClick={next} className="mt-3 w-full min-h-[46px] rounded-xl bg-amber-400 text-slate-900 font-black text-sm">
                {res.state.status === 'completed' ? 'See Scoreboard' : 'Next question'}
              </button>
            </div>
          )}
        </div>
      )}
    </Sheet>
  );
}
