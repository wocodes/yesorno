import { useEffect, useRef, useState } from 'react';
import { Sheet, api, LETTERS } from './TriviaApp';
import type { TUser } from './TriviaApp';
import { shareText } from './Social';
import { play } from './sound';
import { AirtimeProgress } from './AirtimeProgress';
import { PlayerAvatar } from './Presence';
import { FriendButton } from './FriendButton';
import { QuestionMedia } from './QuestionMedia';

interface DuelClaim { id: number; phone: string; network: string; naira: number; status: string; createdAt: number }
interface DuelState {
  creatorId: string;
  creatorName: string;
  targetId: string;
  targetName: string;
  opponentId: string;
  opponentName: string;
  category: string;
  level: number;
  difficulty: number;
  prizeNaira: number;
  settled: boolean;
  bothCompleted: boolean;
  winnerId: string;
  winnerName: string;
  tie: boolean;
  canClaim: boolean;
  claim: DuelClaim | null;
}
interface ChPlayer { id: string; name: string; avatar: string; online?: boolean; score: number; status: string; isMe: boolean; friendStatus?: string }
interface ChQ { id: number; index: number; category: string; text: string; imageUrl?: string; options: { text: string; removed: boolean }[]; secondsLeft: number }
interface ChState { code: string; creatorName: string; total: number; seconds: number; status?: string; score?: number; answers?: number[]; question?: ChQ; players: ChPlayer[]; duel?: DuelState }
interface ChAns { correct: boolean; correctIndex: number; timedOut: boolean; explanation: string; state: ChState; user: TUser }

const SITE = typeof window !== 'undefined' && window.location.hostname.includes('3viago.com')
  ? 'https://3viago.com/'
  : 'https://yesorno.chillon.top/trivia/';
const money = (n: number) => `₦${Number(n || 0).toLocaleString()}`;

function DuelClaimBox({ token, user, code, duel, claim, onClaimed, onUser, flash }: {
  token: string;
  user: TUser;
  code: string;
  duel: DuelState;
  claim: DuelClaim | null;
  onClaimed: (claim: DuelClaim) => void;
  onUser: (u: TUser) => void;
  flash: (m: string) => void;
}) {
  const recentPhones = user.rewardPhones || [];
  const [phone, setPhone] = useState(() => claim?.phone || recentPhones[0]?.phone || '');
  const [network, setNetwork] = useState(() => claim?.network || recentPhones[0]?.network || 'MTN');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const paid = claim?.status === 'paid';
  const pending = claim?.status === 'pending';
  const canSubmit = !claim || claim.status === 'rejected';

  useEffect(() => {
    if (!phone && recentPhones[0]) {
      setPhone(recentPhones[0].phone);
      setNetwork(recentPhones[0].network);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const submit = async () => {
    if (!phone.trim()) { setErr('Enter the phone number that should receive your prize.'); return; }
    setBusy(true); setErr('');
    try {
      const r = await api<{ claim: DuelClaim; user: TUser }>('duel_claim', { token, body: { code, phone, network } });
      onClaimed(r.claim);
      onUser(r.user);
      flash(`🎉 ${money(duel.prizeNaira)} airtime claim submitted!`);
    } catch (e: any) {
      setErr(e.message || 'Could not submit claim');
    }
    setBusy(false);
  };

  if (paid) {
    return (
      <div className="rounded-2xl border border-emerald-400/30 bg-emerald-500/10 p-3.5 text-left">
        <div className="text-sm font-black text-emerald-200">✅ Duel prize paid</div>
        <p className="mt-0.5 text-xs text-white/70">{money(duel.prizeNaira)} {claim?.network || ''} airtime was sent to {claim?.phone || 'your number'}.</p>
      </div>
    );
  }

  if (pending) {
    return (
      <div className="rounded-2xl border border-amber-400/30 bg-amber-400/10 p-3.5 text-left">
        <div className="text-sm font-black text-amber-200">⏳ Claim received</div>
        <p className="mt-0.5 text-xs text-white/70">We'll send {money(duel.prizeNaira)} {claim?.network || ''} airtime to {claim?.phone || 'your number'} after review.</p>
      </div>
    );
  }

  if (!canSubmit) return null;

  return (
    <div className="rounded-2xl border border-amber-400/30 bg-amber-400/10 p-3.5 text-left">
      <div className="text-sm font-black text-amber-200">💸 Claim your {money(duel.prizeNaira)} airtime</div>
      {claim?.status === 'rejected' && (
        <p className="mt-1 text-xs text-rose-200">Your previous claim was not completed. Check the number and submit again.</p>
      )}
      <div className="mt-2.5 grid gap-2">
        <label htmlFor="duel-claim-phone" className="text-[11px] font-bold text-white/70">Phone number</label>
        <input
          id="duel-claim-phone"
          value={phone}
          onChange={e => setPhone(e.target.value)}
          inputMode="tel"
          autoComplete="tel"
          placeholder="080XXXXXXXX"
          className="min-h-[44px] rounded-xl bg-white/10 px-3 text-sm outline-none"
        />
        {recentPhones.length > 0 && (
          <div className="flex flex-wrap gap-1.5">
            {recentPhones.map(p => (
              <button
                key={p.phone}
                type="button"
                onClick={() => { setPhone(p.phone); setNetwork(p.network); }}
                className={`min-h-[32px] rounded-lg px-2.5 text-[11px] font-bold ${phone === p.phone ? 'bg-emerald-400 text-slate-900' : 'bg-white/10 text-white/80'}`}
              >
                {p.phone} · {p.network}
              </button>
            ))}
          </div>
        )}
        <select value={network} onChange={e => setNetwork(e.target.value)} className="min-h-[44px] rounded-xl bg-slate-800 px-3 text-sm">
          {['MTN', 'Airtel', 'Glo', '9mobile'].map(n => <option key={n}>{n}</option>)}
        </select>
        {err && <p className="text-xs text-red-400">{err}</p>}
        <button disabled={busy} onClick={submit} className="min-h-[46px] rounded-xl bg-amber-400 text-sm font-black text-slate-900 disabled:opacity-50">
          {busy ? 'Submitting…' : claim?.status === 'rejected' ? `Resubmit ${money(duel.prizeNaira)} claim` : `Claim ${money(duel.prizeNaira)} airtime`}
        </button>
        <p className="text-center text-[10px] leading-relaxed text-white/45">Airtime is sent after review. One prize per duel.</p>
      </div>
    </div>
  );
}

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
  const [claim, setClaim] = useState<DuelClaim | null>(null);
  const answering = useRef(false);

  const load = async (action: 'challenge_create' | 'challenge_join', code?: string) => {
    setBusy(true);
    try {
      const s = await api<ChState>(action, { token, body: code ? { code } : {} });
      setState(s); setQ(s.question); setLeft(s.question?.secondsLeft ?? s.seconds); setRes(null); setPicked(null);
      setClaim(s.duel?.claim ?? null);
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
    setClaim(res.state.duel?.claim ?? null);
  };

  const share = async () => {
    if (!state) return;
    const url = `${SITE}?challenge=${state.code}`;
    const txt = state.duel
      ? `⚔️ ${state.score ?? 0}/${state.total} in our ${state.duel.category} duel (Level ${state.duel.level}). Winner takes ${money(state.duel.prizeNaira)} airtime!`
      : `⚔️ I scored ${state.score ?? 0}/${state.total} on a 3VIA-GO Friend Challenge! Think you can beat me on the exact same 5 questions?`;
    const r = await shareText(txt, url);
    if (r === 'copied') flash('Challenge link copied!');
  };

  const opponent = state?.players.find(p => !p.isMe);
  const duel = state?.duel;
  const title = state ? (duel ? `⚔️ Duel vs ${duel.opponentName}` : `⚔️ Challenge #${state.code}`) : '⚔️ Friend Challenge';

  return (
    <Sheet title={title} onClose={onClose}>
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
        duel ? (
          <div className="grid gap-3">
            <div className="relative overflow-hidden rounded-3xl border border-amber-400/30 bg-gradient-to-br from-amber-400/15 via-fuchsia-500/10 to-indigo-500/15 p-4 text-center">
              <div className="text-4xl">{duel.tie ? '🤝' : duel.winnerId === user.id ? '🏆' : '⚔️'}</div>
              <div className="mt-1 text-lg font-black">
                {duel.tie ? 'Draw!' : duel.winnerId === user.id ? 'You won the duel!' : `${duel.winnerName || duel.opponentName} won`}
              </div>
              <div className="mt-0.5 text-[11px] text-white/55">{duel.category} · Level {duel.level} · 5 rounds</div>
              <div className="mt-3 flex items-center justify-center gap-3">
                <span className="rounded-xl bg-emerald-500/15 px-3 py-1.5 text-sm font-black text-emerald-200">You {state.score ?? 0}</span>
                <span className="text-xs font-bold text-white/40">VS</span>
                <span className="rounded-xl bg-white/10 px-3 py-1.5 text-sm font-black text-white/85">{duel.opponentName} {opponent?.score ?? 0}</span>
              </div>
              <div className="mt-3 text-sm font-black text-amber-300">Prize: {money(duel.prizeNaira)} airtime</div>
              {!duel.settled && (
                <p className="mt-2 text-xs leading-relaxed text-white/60">
                  Waiting for {duel.opponentName} to finish their 5 rounds. We'll notify you when the duel is settled.
                </p>
              )}
              {duel.settled && duel.tie && <p className="mt-2 text-xs text-white/55">No airtime is awarded on a draw. Rematch anytime!</p>}
            </div>

            {duel.settled && duel.winnerId === user.id && (
              <DuelClaimBox
                token={token}
                user={user}
                code={state.code}
                duel={duel}
                claim={claim}
                onClaimed={setClaim}
                onUser={onUser}
                flash={flash}
              />
            )}
            {duel.settled && duel.winnerId !== user.id && !duel.tie && (
              <p className="text-center text-xs text-white/55">{duel.winnerName || duel.opponentName} took the {money(duel.prizeNaira)} airtime.</p>
            )}

            <button onClick={share} className="min-h-[46px] rounded-2xl bg-white/10 text-sm font-bold">
              📤 Share duel link
            </button>
            <button onClick={onClose} className="min-h-[48px] rounded-2xl bg-amber-400 text-sm font-black text-slate-900">Done</button>

            <div className="mt-1 text-left">
              <h4 className="mb-2 text-xs font-bold uppercase text-white/50">Scoreboard</h4>
              {state.players.map((p, i) => (
                <div key={p.id} className="flex items-center gap-2.5 border-b border-white/10 py-2 text-sm">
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
        )
      ) : (
        <div>
          {duel && (
            <div className="mb-3 rounded-2xl border border-amber-400/25 bg-amber-400/10 px-3 py-2 text-center text-[11px] text-amber-100">
              ⚔️ Duel vs {duel.opponentName} · {duel.category} · Level {duel.level} · {money(duel.prizeNaira)} airtime
            </div>
          )}
          <div className="flex items-center justify-between text-xs text-white/70 mb-2">
            <span>Q{q.index + 1}/{state.total} · {q.category}</span>
            <span className={`font-mono font-bold ${left <= 5 ? 'text-red-400' : ''}`}>{left}s</span>
          </div>
          <QuestionMedia src={q.imageUrl} revealed={!!res} compact />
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
