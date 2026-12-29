import { useEffect, useMemo, useRef, useState } from 'react';
import { Swords, Trophy, Zap, Clock, CheckCircle2, XCircle, Sparkles, Search, RefreshCw } from 'lucide-react';
import confetti from 'canvas-confetti';
import { Sheet, api, LETTERS } from './TriviaApp';
import type { TUser } from './TriviaApp';
import { CATEGORIES, CATEGORY_EMOJI, isNgOnlyCategory } from './categories';
import { PlayerAvatar } from './Presence';
import { play, playComboCorrect } from './sound';
import { speakHost } from './voice';
import { GoldCoin } from './CoinIcon';
import { QuestionMedia } from './QuestionMedia';
import { isNigeria } from './countries';
import { ClashingSwords, SWORD_CLASH_CSS } from './Social';

export interface DuelTarget {
  id: string;
  name: string;
  avatar?: string;
  online?: boolean;
  bestLevel?: number;
}

export interface LiveDuelPlayer {
  id: string;
  name: string;
  avatar: string;
  state?: string;
  online?: boolean;
  score: number;
  answered: boolean;
  choice: number | null;
  correct: boolean | null;
}

export interface LiveDuelState {
  code: string;
  status: 'pending' | 'accepted_waiting' | 'active' | 'completed' | 'declined' | 'cancelled' | 'expired';
  category: string;
  level: number;
  prizeCoins: number;
  isRandom?: boolean;
  playingAs?: { name: string; avatar: string; state: string; realName?: string } | null;
  totalRounds: number;
  roundIndex: number;
  roundSeconds: number;
  startsIn: number;
  secondsLeft: number;
  inReveal: boolean;
  revealLeft: number;
  isCreator: boolean;
  expiresIn: number;
  me: LiveDuelPlayer;
  opponent: LiveDuelPlayer;
  question: {
    id: number;
    category: string;
    text: string;
    imageUrl?: string;
    options: string[];
    correctIndex: number | null;
    explanation: string;
  } | null;
  winnerId: string;
  isWinner: boolean;
  isTie: boolean;
  reactions?: { id: number; isMe: boolean; emoji: string; message: string; createdAt: number }[];
  user?: TUser;
}

const DUEL_QUICK_REACTIONS = [
  { emoji: '🔥', label: 'GG!' },
  { emoji: '👏', label: 'Well played!' },
  { emoji: '😅', label: 'So close!' },
  { emoji: '😤', label: 'Rematch?' },
  { emoji: '👑', label: 'Respect!' },
  { emoji: '😂', label: 'Lucky!' },
];

const LEVEL_HINTS: Record<number, string> = {
  1: 'Warm-up', 2: 'Warm-up', 3: 'Warm-up',
  4: 'Easy', 5: 'Easy', 6: 'Easy',
  7: 'Medium', 8: 'Medium', 9: 'Medium',
  10: 'Hard', 11: 'Hard', 12: 'Hard',
  13: 'Genius', 14: 'Genius', 15: 'Genius',
};

const ROULETTE_POOL = [
  { name: 'Chinedu O.', state: 'Lagos', avatar: '/trivia-media/avatars/m1.webp' },
  { name: 'Amaka C.', state: 'Enugu', avatar: '/trivia-media/avatars/f1.webp' },
  { name: 'Tobi A.', state: 'Oyo', avatar: '/trivia-media/avatars/m2.webp' },
  { name: 'Zainab M.', state: 'Kano', avatar: '/trivia-media/avatars/f6.webp' },
  { name: 'Emeka N.', state: 'Anambra', avatar: '/trivia-media/avatars/m3.webp' },
  { name: 'Funke A.', state: 'Ogun', avatar: '/trivia-media/avatars/f5.webp' },
  { name: 'Ibrahim S.', state: 'FCT Abuja', avatar: '/trivia-media/avatars/m6.webp' },
  { name: 'Ngozi E.', state: 'Rivers', avatar: '/trivia-media/avatars/f4.webp' },
  { name: 'Femi B.', state: 'Ondo', avatar: '/trivia-media/avatars/m4.webp' },
  { name: 'Chidinma K.', state: 'Imo', avatar: '/trivia-media/avatars/f3.webp' },
  { name: 'Sadiq M.', state: 'Kaduna', avatar: '/trivia-media/avatars/m5.webp' },
  { name: 'Bukola F.', state: 'Osun', avatar: '/trivia-media/avatars/f7.webp' },
  { name: 'Adaeze O.', state: 'Delta', avatar: '/trivia-media/avatars/f2.webp' },
];

const DUEL_CSS = `
@keyframes duel-radar { 0% { transform: scale(.85); opacity: .75; } 100% { transform: scale(1.65); opacity: 0; } }
@keyframes duel-clash { 0% { transform: scale(.6) rotate(-18deg); opacity: 0; } 60% { transform: scale(1.16) rotate(6deg); opacity: 1; } 100% { transform: scale(1) rotate(0deg); opacity: 1; } }
@keyframes duel-count { 0% { transform: scale(1.6); opacity: 0; } 35% { transform: scale(1); opacity: 1; } 100% { transform: scale(.92); opacity: .95; } }
@keyframes duel-ping-badge { 0% { transform: scale(.8); } 50% { transform: scale(1.12); } 100% { transform: scale(1); } }
@keyframes duel-reel-slide { 0% { transform: translateY(16px) scale(.92); opacity: .35; } 100% { transform: translateY(0) scale(1); opacity: 1; } }
.duel-radar { animation: duel-radar 1.7s cubic-bezier(.22,1,.36,1) infinite; }
.duel-clash { animation: duel-clash .45s cubic-bezier(.22,1,.36,1) both; }
.duel-count { animation: duel-count .75s ease-out both; }
.duel-ping { animation: duel-ping-badge .35s ease-out; }
.duel-reel { animation: duel-reel-slide .14s ease-out; }
`;

export function LiveDuelArena({
  token,
  code,
  onUser,
  onClose,
  onRematch,
  onRandomRetry,
  flash,
}: {
  token: string;
  code: string;
  onUser: (u: TUser) => void;
  onClose: () => void;
  onRematch?: (target: DuelTarget, category: string, level: number) => void;
  onRandomRetry?: (failedOppId: string) => void;
  flash: (m: string) => void;
}) {
  const [state, setState] = useState<LiveDuelState | null>(null);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const [reactEmoji, setReactEmoji] = useState('🔥');
  const [reactMsg, setReactMsg] = useState('');
  const [reactBusy, setReactBusy] = useState(false);
  const [localLeft, setLocalLeft] = useState(20);
  const [localStartsIn, setLocalStartsIn] = useState(0);

  const oppAnsweredRoundRef = useRef<number>(-1);
  const revealedRoundRef = useRef<number>(-1);
  const completedRef = useRef(false);
  const retriedRef = useRef(false);
  const prevStatusRef = useRef<string>('');

  // Poll synchronized duel state every 1.1s while pending or active
  useEffect(() => {
    let alive = true;
    const poll = async () => {
      try {
        const s = await api<LiveDuelState>(`live_duel_state&code=${encodeURIComponent(code)}`, { token });
        if (!alive) return;
        setState(s);
        setLocalLeft(s.secondsLeft);
        setLocalStartsIn(s.startsIn);
        if (s.user) onUser(s.user);

        // Sound/haptic cues on state transitions
        if (prevStatusRef.current === 'pending' && s.status === 'active') {
          play('start');
          speakHost('duel_start');
          navigator.vibrate?.([25, 30, 40]);
        }
        prevStatusRef.current = s.status;

        // Opponent just answered ping!
        if (s.status === 'active' && !s.inReveal && s.opponent.answered && oppAnsweredRoundRef.current !== s.roundIndex) {
          oppAnsweredRoundRef.current = s.roundIndex;
          play('click');
          speakHost('duel_opp_answered');
          navigator.vibrate?.(15);
        }

        // Round reveal cue
        if (s.status === 'active' && s.inReveal && revealedRoundRef.current !== s.roundIndex) {
          revealedRoundRef.current = s.roundIndex;
          if (s.me.correct) {
            playComboCorrect(s.me.score);
            confetti({ particleCount: 38, spread: 58, origin: { y: 0.72 }, colors: ['#FFC832', '#2EE6A6', '#7C5CFF'] });
          } else {
            play('wrong');
          }
        }

        // Auto-retry random match if opponent didn't accept within 60s or declined
        if (s.isRandom && s.isCreator && (s.status === 'expired' || s.status === 'declined') && onRandomRetry && !retriedRef.current) {
          retriedRef.current = true;
          onRandomRetry(s.opponent.id);
          return;
        }

        // Final victory celebration
        if (s.status === 'completed' && !completedRef.current) {
          completedRef.current = true;
          if (s.isWinner) {
            play('win');
            speakHost('duel_win');
            confetti({ particleCount: 150, spread: 105, origin: { y: 0.62 }, colors: ['#FFC832', '#2EE6A6', '#7C5CFF', '#FF7A59'] });
            navigator.vibrate?.([40, 30, 40, 30, 80]);
          } else if (s.isTie) {
            play('coin');
            speakHost('duel_draw');
          } else {
            play('wrong');
          }
        }
      } catch (e: any) {
        if (alive) setErr(e.message || 'Connection issue');
      }
    };
    void poll();
    const t = window.setInterval(() => { void poll(); }, 1100);
    return () => { alive = false; clearInterval(t); };
  }, [code, token, onUser]);

  // Smooth local 1s countdown between polls
  useEffect(() => {
    if (!state || state.status !== 'active') return;
    const t = window.setInterval(() => {
      setLocalStartsIn(v => {
        if (v > 0) {
          play('tick');
          return v - 1;
        }
        return 0;
      });
      setLocalLeft(v => (state.inReveal ? v : Math.max(0, v - 1)));
    }, 1000);
    return () => clearInterval(t);
  }, [state?.status, state?.roundIndex, state?.inReveal]);

  const submitAnswer = async (choice: number) => {
    if (!state || busy || state.me.answered || state.inReveal || state.startsIn > 0) return;
    setBusy(true);
    play('click');
    navigator.vibrate?.(12);
    try {
      const s = await api<LiveDuelState>('live_duel_answer', {
        token,
        body: { code: state.code, roundIndex: state.roundIndex, choice },
      });
      setState(s);
      if (s.user) onUser(s.user);
    } catch (e: any) {
      flash(e.message || 'Could not submit answer');
    }
    setBusy(false);
  };

  const cancelInvite = async () => {
    if (!state || busy) return;
    setBusy(true);
    try {
      await api('live_duel_respond', { token, body: { code: state.code, action: 'cancel' } });
      flash('Duel invite cancelled');
      onClose();
    } catch (e: any) {
      flash(e.message || 'Could not cancel');
    }
    setBusy(false);
  };

  const sendReaction = async (emoji: string, message = '') => {
    if (!state || reactBusy) return;
    setReactBusy(true);
    try {
      const s = await api<LiveDuelState>('live_duel_react', {
        token,
        body: { code: state.code, emoji, message: message.trim() },
      });
      setState(s);
      setReactMsg('');
      flash(`Sent ${emoji}${message.trim() ? ` "${message.trim()}"` : ''} to ${state.opponent.name}!`);
    } catch (e: any) {
      flash(e?.message || 'Could not send reaction');
    }
    setReactBusy(false);
  };

  if (!state) {
    return (
      <Sheet title="⚔️ Live Duel" onClose={onClose}>
        <style>{DUEL_CSS}</style>
        <div className="py-10 text-center">
          <div className="mx-auto w-12 h-12 rounded-2xl bg-[#FFC832]/15 text-[#FFC832] grid place-items-center mb-3">
            <Swords className="w-6 h-6 animate-pulse" />
          </div>
          <p className="text-sm font-bold">{err || 'Entering Aurora Battle Arena…'}</p>
        </div>
      </Sheet>
    );
  }

  // 1. WAITING ROOM (PENDING ACCEPTANCE OR ACCEPTED-AWAITING OPPONENT)
  if (state.status === 'pending' || state.status === 'accepted_waiting') {
    const accepted = state.status === 'accepted_waiting';
    return (
      <Sheet title={accepted ? '⚔️ Opponent Accepted!' : '⚔️ Waiting for Opponent'} onClose={onClose}>
        <style>{DUEL_CSS}</style>
        <div className="grid gap-4 text-center">
          <div className="relative overflow-hidden rounded-[22px] bg-gradient-to-br from-[#FFD447] via-[#FFB82E] to-[#FF9F38] p-4 text-[#140E2E] shadow-lg shadow-amber-500/20">
            <Trophy className="pointer-events-none absolute -right-3 -bottom-3 w-24 h-24 text-[#140E2E] opacity-[0.06] -rotate-12" strokeWidth={1.4} />
            <div className="text-[11px] font-extrabold uppercase tracking-wider opacity-80">Winner Takes All</div>
            <div className="v2-font-disp text-2xl font-extrabold mt-0.5 inline-flex items-center justify-center gap-1.5">⭐ {state.prizeCoins} Instant Points</div>
            <div className="text-xs font-bold opacity-85 mt-0.5">{CATEGORY_EMOJI[state.category] || '🧠'} {state.category} · Level {state.level} · 5 Rounds</div>
          </div>

          <div className="relative py-6 px-4 rounded-[22px] bg-white/[0.06] border border-white/10 overflow-hidden">
            <div className="flex items-center justify-around gap-3">
              <div className="flex flex-col items-center gap-1.5 w-24">
                <PlayerAvatar src={state.me.avatar} name={state.me.name} online className="w-14 h-14 ring-2 ring-[#2EE6A6]" />
                <span className="text-xs font-extrabold truncate max-w-full">{state.me.name}</span>
                <span className="px-2 py-0.5 rounded-full bg-[#2EE6A6]/15 text-[#2EE6A6] text-[10px] font-bold">Ready ✓</span>
              </div>

              <div className="relative grid place-items-center w-14 h-14">
                <span className="duel-radar absolute inset-0 rounded-full border-2 border-[#FFC832]" />
                <span className="duel-radar absolute inset-0 rounded-full border-2 border-[#7C5CFF]" style={{ animationDelay: '0.8s' }} />
                <span className="relative z-10 w-11 h-11 rounded-full bg-gradient-to-br from-[#FFC832] to-[#FF7A59] text-[#140E2E] font-black text-xs grid place-items-center shadow-lg">VS</span>
              </div>

              <div className="flex flex-col items-center gap-1.5 w-24">
                <PlayerAvatar src={state.opponent.avatar} name={state.opponent.name} online={state.opponent.online} className={`w-14 h-14 ring-2 ${accepted ? 'ring-[#2EE6A6]' : 'ring-[#FFC832]/60'}`} />
                <span className="text-xs font-extrabold truncate max-w-full">{state.opponent.name}</span>
                {state.opponent.state && <span className="text-[10px] text-[#A69FC9] -mt-1">{state.opponent.state}</span>}
                {accepted ? (
                  <span className="px-2 py-0.5 rounded-full bg-[#2EE6A6]/20 text-[#2EE6A6] text-[10px] font-extrabold">Accepted ✓</span>
                ) : (
                  <span className="px-2 py-0.5 rounded-full bg-[#FFC832]/15 text-[#FFC832] text-[10px] font-bold animate-pulse">Connecting…</span>
                )}
              </div>
            </div>

            {accepted ? (
              <>
                <p className="mt-5 text-xs text-[#DDD7FA] leading-relaxed">
                  ✅ <b className="text-[#2EE6A6]">{state.opponent.name}</b> accepted your duel! They’re finishing their current run — the battle starts automatically the moment they’re done.
                </p>
                <div className="mt-2 inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#2EE6A6]/15 border border-[#2EE6A6]/35 text-[11px] font-bold text-[#2EE6A6]">
                  ⏳ Awaiting opponent to finish run…
                </div>
              </>
            ) : (
              <>
                <p className="mt-5 text-xs text-[#A69FC9] leading-relaxed">
                  The battle starts the second <b className="text-white">{state.opponent.name}</b> accepts your challenge!
                </p>
                <div className="mt-2 inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/10 text-[11px] font-bold text-[#DDD7FA]">
                  <Clock className="w-3.5 h-3.5 text-[#FFC832]" /> Invite expires in {state.expiresIn}s
                </div>
              </>
            )}
          </div>

          <button
            disabled={busy}
            onClick={cancelInvite}
            className="min-h-[46px] rounded-[16px] bg-white/10 hover:bg-white/15 text-xs font-bold text-white/80 active:scale-95 transition"
          >
            {accepted ? 'Cancel Duel' : 'Cancel Invite'}
          </button>
        </div>
      </Sheet>
    );
  }

  // 2. DECLINED / EXPIRED / CANCELLED
  if (state.status === 'declined' || state.status === 'expired' || state.status === 'cancelled') {
    const msg =
      state.status === 'declined'
        ? `${state.opponent.name} declined the duel invite.`
        : state.status === 'expired'
          ? `${state.opponent.name} didn't accept in time.`
          : 'This duel invite was cancelled.';
    return (
      <Sheet title="⚔️ Duel Invite Ended" onClose={onClose}>
        <style>{DUEL_CSS}</style>
        <div className="py-6 text-center grid gap-4">
          <div className="mx-auto w-14 h-14 rounded-2xl bg-white/10 grid place-items-center text-2xl">⚔️</div>
          <div>
            <div className="v2-font-disp text-xl font-extrabold">{msg}</div>
            <p className="mt-1 text-xs text-[#A69FC9]">Try challenging another online player for instant ⭐200 points!</p>
          </div>
          <button
            onClick={onClose}
            className="min-h-[50px] rounded-[18px] bg-gradient-to-r from-[#FFC832] to-[#FFA62E] text-[#140E2E] font-extrabold text-sm active:scale-95 transition"
          >
            Back to Home
          </button>
        </div>
      </Sheet>
    );
  }

  // 3. COMPLETED FINALE (VICTORY / TIE / DEFEAT)
  if (state.status === 'completed') {
    return (
      <Sheet title="⚔️ Duel Result" onClose={onClose}>
        <style>{DUEL_CSS}</style>
        <div className="grid gap-4 text-center v2-pop">
          <div
            className={`relative overflow-hidden rounded-[24px] p-5 ${state.isWinner
              ? 'bg-gradient-to-br from-[#FFD447] via-[#FFB82E] to-[#FF9F38] text-[#140E2E] shadow-xl shadow-amber-500/25'
              : 'bg-white/[0.06] border border-white/15'
              }`}
          >
            <Trophy className={`pointer-events-none absolute -right-4 -bottom-4 w-28 h-28 opacity-[0.06] -rotate-12 ${state.isWinner ? 'text-[#140E2E]' : 'text-white'}`} strokeWidth={1.4} />
            <div className="text-3xl mb-1">{state.isWinner ? '🏆' : state.isTie ? '🤝' : '⚔️'}</div>
            <div className="v2-font-disp text-[28px] font-extrabold leading-tight">
              {state.isWinner ? 'You Won!' : state.isTie ? "It's a Draw!" : `${state.opponent.name} Won`}
            </div>
            <div className={`mt-1.5 text-sm font-extrabold ${state.isWinner ? 'opacity-90' : 'text-[#A69FC9]'}`}>
              {state.isWinner
                ? `+⭐${state.prizeCoins} instant points added!`
                : state.isTie
                  ? 'Both players tied — no points awarded. Run it back!'
                  : 'Close battle — challenge them to a rematch!'}
            </div>
          </div>

          {/* Final VS Scoreboard */}
          <div className="grid grid-cols-3 items-center gap-2 p-4 rounded-[20px] bg-white/[0.06] border border-white/10">
            <div className="flex flex-col items-center gap-1">
              <PlayerAvatar src={state.me.avatar} name={state.me.name} online className={`w-12 h-12 ${state.isWinner ? 'ring-2 ring-[#FFC832]' : ''}`} />
              <span className="text-xs font-bold truncate max-w-full">{state.me.name}</span>
              {state.me.state && <span className="text-[10px] text-[#A69FC9] -mt-0.5">{state.me.state}</span>}
              <span className="v2-font-disp text-2xl font-extrabold text-[#2EE6A6]">{state.me.score}</span>
            </div>
            <div className="text-xs font-extrabold uppercase tracking-widest text-[#A69FC9]">
              Final<br />of {state.totalRounds}
            </div>
            <div className="flex flex-col items-center gap-1">
              <PlayerAvatar src={state.opponent.avatar} name={state.opponent.name} online={state.opponent.online} className={`w-12 h-12 ${!state.isWinner && !state.isTie ? 'ring-2 ring-[#FFC832]' : ''}`} />
              <span className="text-xs font-bold truncate max-w-full">{state.opponent.name}</span>
              {state.opponent.state && <span className="text-[10px] text-[#A69FC9] -mt-0.5">{state.opponent.state}</span>}
              <span className="v2-font-disp text-2xl font-extrabold text-[#FFC832]">{state.opponent.score}</span>
            </div>
          </div>

          {state.playingAs && (
            <div className="inline-flex items-center justify-center gap-1.5 rounded-full bg-[#7C5CFF]/15 border border-[#7C5CFF]/30 px-3 py-1 text-[11px] font-semibold text-[#CBC5E8] mx-auto">
              <span>🎭 Hey {state.playingAs.realName || 'William'}, you played as <b className="text-white">{state.playingAs.name}</b>{state.playingAs.state ? ` (${state.playingAs.state})` : ''}</span>
            </div>
          )}

          {/* Post-Duel Reactions & Short Note */}
          <div className="rounded-[20px] bg-white/[0.05] border border-white/10 p-3.5 text-left grid gap-2.5">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-extrabold uppercase tracking-wider text-[#FFC832]">React to {state.opponent.name}</span>
              <span className="text-[10px] text-white/40">Tap or send note</span>
            </div>

            {state.reactions && state.reactions.length > 0 && (
              <div className="grid gap-1.5 max-h-24 overflow-y-auto">
                {state.reactions.map(r => (
                  <div key={r.id} className={`flex ${r.isMe ? 'justify-end' : 'justify-start'}`}>
                    <span className={`inline-flex items-center gap-1.5 rounded-2xl px-2.5 py-1 text-xs font-bold ${r.isMe ? 'bg-[#FFC832]/20 text-[#FFD966]' : 'bg-[#7C5CFF]/25 text-white'}`}>
                      <span>{r.emoji}</span>
                      {r.message && <span className="font-semibold">{r.message}</span>}
                    </span>
                  </div>
                ))}
              </div>
            )}

            <div className="flex flex-wrap gap-1.5">
              {DUEL_QUICK_REACTIONS.map(r => (
                <button
                  key={r.emoji}
                  type="button"
                  disabled={reactBusy}
                  onClick={() => { setReactEmoji(r.emoji); void sendReaction(r.emoji, r.label); }}
                  className="rounded-full bg-white/[0.08] hover:bg-white/15 border border-white/10 px-2.5 py-1 text-[11px] font-bold text-white/90 active:scale-95 transition disabled:opacity-40"
                >
                  {r.emoji} {r.label}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-1.5">
              <input
                value={reactMsg}
                onChange={e => setReactMsg(e.target.value.slice(0, 80))}
                onKeyDown={e => { if (e.key === 'Enter' && reactMsg.trim()) void sendReaction(reactEmoji, reactMsg); }}
                maxLength={80}
                placeholder={`Short note to ${state.opponent.name}…`}
                className="min-h-[38px] min-w-0 flex-1 rounded-xl bg-white/10 px-3 text-xs outline-none placeholder:text-white/40"
              />
              <button
                type="button"
                disabled={reactBusy || !reactMsg.trim()}
                onClick={() => void sendReaction(reactEmoji, reactMsg)}
                className="min-h-[38px] shrink-0 rounded-xl bg-[#FFC832] px-3 text-xs font-extrabold text-[#140E2E] disabled:opacity-40 active:scale-95 transition"
              >
                Send
              </button>
            </div>
          </div>

          <div className="grid gap-2">
            {onRematch && (
              <button
                onClick={() => onRematch(
                  { id: state.opponent.id, name: state.opponent.name, avatar: state.opponent.avatar, online: state.opponent.online },
                  state.category,
                  state.level,
                )}
                className="min-h-[52px] rounded-[18px] bg-gradient-to-r from-[#FFC832] to-[#FFA62E] text-[#140E2E] font-extrabold text-sm inline-flex items-center justify-center gap-2 active:scale-95 transition"
              >
                <RefreshCw className="w-4 h-4" /> Rematch {state.opponent.name}
              </button>
            )}
            <button onClick={onClose} className="min-h-[46px] rounded-[16px] bg-white/10 font-bold text-xs active:scale-95 transition">
              Back to Home
            </button>
          </div>
        </div>
      </Sheet>
    );
  }

  // 4. PRE-BATTLE 3-2-1 COUNTDOWN
  if (localStartsIn > 0) {
    return (
      <Sheet title="⚔️ Battle Starting!" onClose={onClose}>
        <style>{DUEL_CSS}</style>
        <div className="py-8 text-center grid gap-5">
          <div className="flex items-center justify-center gap-5 duel-clash">
            <div className="flex flex-col items-center gap-1">
              <PlayerAvatar src={state.me.avatar} name={state.me.name} online className="w-14 h-14 ring-2 ring-[#2EE6A6]" />
              <span className="text-xs font-bold">{state.me.name}</span>
              {state.me.state && <span className="text-[10px] text-[#A69FC9] -mt-0.5">{state.me.state}</span>}
            </div>
            <span className="v2-font-disp text-2xl font-extrabold text-[#FFC832]">⚔️ VS</span>
            <div className="flex flex-col items-center gap-1">
              <PlayerAvatar src={state.opponent.avatar} name={state.opponent.name} online className="w-14 h-14 ring-2 ring-[#FF7A59]" />
              <span className="text-xs font-bold">{state.opponent.name}</span>
              {state.opponent.state && <span className="text-[10px] text-[#A69FC9] -mt-0.5">{state.opponent.state}</span>}
            </div>
          </div>
          {state.playingAs && (
            <div className="inline-flex items-center justify-center gap-1.5 rounded-full bg-[#7C5CFF]/15 border border-[#7C5CFF]/30 px-3 py-1 text-[11px] font-semibold text-[#CBC5E8] mx-auto">
              <span>🎭 Hey {state.playingAs.realName || 'William'}, you’re playing as <b className="text-white">{state.playingAs.name}</b>{state.playingAs.state ? ` (${state.playingAs.state})` : ''}</span>
            </div>
          )}
          <div key={localStartsIn} className="duel-count v2-font-disp text-[72px] font-extrabold leading-none bg-gradient-to-b from-[#FFC832] to-[#FF7A59] bg-clip-text text-transparent">
            {localStartsIn}
          </div>
          <div className="text-xs font-bold text-[#A69FC9]">
            {CATEGORY_EMOJI[state.category] || '🧠'} {state.category} · Level {state.level} · 🏆 ⭐{state.prizeCoins} pts
          </div>
        </div>
      </Sheet>
    );
  }

  // 5. ACTIVE SYNCHRONIZED ROUND
  const q = state.question;
  const urgent = !state.inReveal && localLeft > 0 && localLeft <= 10;

  return (
    <Sheet
      title={
        <span className="inline-flex items-center gap-2">
          <ClashingSwords size={18} />
          <span>Round {state.roundIndex + 1} of {state.totalRounds}</span>
        </span>
      }
      onClose={onClose}
    >
      <style>{DUEL_CSS + SWORD_CLASH_CSS}</style>
      <div className="grid gap-3.5">
        {state.playingAs && (
          <div className="flex items-center justify-center gap-1.5 rounded-full bg-[#7C5CFF]/15 border border-[#7C5CFF]/30 px-3 py-1 text-[10px] font-semibold text-[#CBC5E8]">
            <span>🎭 Hey {state.playingAs.realName || 'William'}, you’re playing as <b className="text-white">{state.playingAs.name}</b>{state.playingAs.state ? ` (${state.playingAs.state})` : ''}</span>
          </div>
        )}
        {/* Live VS Scoreboard + Opponent Status Hint */}
        <div className="p-3 rounded-[20px] bg-white/[0.06] border border-white/10">
          <div className="flex items-center justify-between gap-2">
            {/* Me */}
            <div className="flex items-center gap-2 min-w-0 flex-1">
              <PlayerAvatar src={state.me.avatar} name={state.me.name} online className="w-9 h-9 shrink-0 ring-2 ring-[#2EE6A6]/70" />
              <div className="min-w-0">
                <div className="text-xs font-extrabold truncate">{state.me.name}</div>
                <div className="flex items-center gap-1.5">
                  <span className="v2-font-disp text-base font-extrabold text-[#2EE6A6]">{state.me.score}</span>
                  {state.me.answered && !state.inReveal && (
                    <span className="px-1.5 py-0.5 rounded-full bg-[#2EE6A6]/15 text-[#2EE6A6] text-[9px] font-extrabold">Locked</span>
                  )}
                </div>
              </div>
            </div>

            {/* Timer */}
            <div className="shrink-0 text-center px-2">
              {state.inReveal ? (
                <span className="px-2.5 py-1 rounded-full bg-[#FFC832]/20 text-[#FFC832] text-[11px] font-extrabold">
                  Next in {Math.max(1, state.revealLeft)}s
                </span>
              ) : (
                <span className={`font-mono text-lg font-extrabold inline-block ${urgent ? 'text-[#FF5252] animate-pulse scale-110 drop-shadow-[0_0_8px_rgba(255,64,64,.85)]' : 'text-[#FFC832]'}`}>
                  {urgent ? '🔥 ' : ''}{localLeft}s
                </span>
              )}
            </div>

            {/* Opponent + Live Answered Hint */}
            <div className="flex items-center justify-end gap-2 min-w-0 flex-1 text-right">
              <div className="min-w-0">
                <div className="text-xs font-extrabold truncate">{state.opponent.name}</div>
                <div className="flex items-center justify-end gap-1.5">
                  {state.opponent.answered ? (
                    <span
                      key={`opp-ans-${state.roundIndex}`}
                      className="duel-ping inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full bg-[#FFC832]/20 border border-[#FFC832]/50 text-[#FFC832] text-[10px] font-extrabold"
                    >
                      <Zap className="w-2.5 h-2.5 fill-current" /> Answered!
                    </span>
                  ) : (
                    <span className="text-[10px] font-semibold text-[#A69FC9] animate-pulse">Thinking…</span>
                  )}
                  <span className="v2-font-disp text-base font-extrabold text-[#FFC832]">{state.opponent.score}</span>
                </div>
              </div>
              <PlayerAvatar src={state.opponent.avatar} name={state.opponent.name} online={state.opponent.online} className={`w-9 h-9 shrink-0 ring-2 ${state.opponent.answered ? 'ring-[#FFC832]' : 'ring-white/20'}`} />
            </div>
          </div>

          {/* Synced Round Timer Bar */}
          <div className="mt-2.5 h-1.5 rounded-full bg-white/10 overflow-hidden">
            <div
              className={`h-full rounded-full transition-all duration-1000 linear ${state.inReveal ? 'bg-[#FFC832]' : urgent ? 'bg-gradient-to-r from-[#FF3B30] via-[#FF5E3A] to-[#FF9500] shadow-[0_0_12px_rgba(255,56,42,.8)]' : 'bg-gradient-to-r from-[#2EE6A6] to-[#FFC832]'
                }`}
              style={{ width: `${state.inReveal ? 100 : Math.max(0, (localLeft / state.roundSeconds) * 100)}%` }}
            />
          </div>
        </div>

        {/* Question & Same 4 Options */}
        {q && (
          <div key={`round-${state.roundIndex}`} className="v2-pop grid gap-3">
            <div className="flex items-center justify-between text-[11px] font-bold text-[#A69FC9]">
              <span>{CATEGORY_EMOJI[q.category] || '🧠'} {q.category} · Level {state.level}</span>
              <span className="text-[#FFC832]">🏆 ⭐{state.prizeCoins} pts</span>
            </div>

            <QuestionMedia src={q.imageUrl} revealed={state.inReveal} compact />
            <h3 className={`v2-font-disp font-extrabold leading-snug ${q.text.length > 115 ? 'text-base' : q.text.length > 80 ? 'text-lg' : 'text-xl'}`}>{q.text}</h3>

            <div className="grid gap-2">
              {q.options.map((opt, idx) => {
                const isMine = state.me.choice === idx;
                const isOpp = state.inReveal && state.opponent.choice === idx;
                const isCorrect = state.inReveal && q.correctIndex === idx;
                const isWrongMine = state.inReveal && isMine && !isCorrect;

                let cls = 'bg-white/[0.06] border-white/12 hover:bg-white/10';
                if (state.inReveal) {
                  if (isCorrect) cls = 'bg-[#2EE6A6]/20 border-[#2EE6A6] text-[#2EE6A6]';
                  else if (isWrongMine) cls = 'bg-[#FF6B6B]/20 border-[#FF6B6B] text-[#FF6B6B]';
                  else cls = 'bg-white/[0.03] border-white/10 opacity-50';
                } else if (isMine) {
                  cls = 'bg-[#FFC832]/20 border-[#FFC832] shadow-[0_0_20px_rgba(255,200,50,0.25)]';
                }

                return (
                  <button
                    key={idx}
                    type="button"
                    disabled={busy || state.me.answered || state.inReveal}
                    onClick={() => submitAnswer(idx)}
                    className={`min-h-[52px] px-3.5 py-2.5 rounded-[16px] border text-left font-bold ${opt.length > 42 ? 'text-xs leading-snug' : 'text-sm leading-snug'} flex items-center gap-3 active:scale-[.98] transition ${cls}`}
                  >
                    <span className={`w-7 h-7 shrink-0 rounded-[9px] grid place-items-center text-xs font-extrabold ${isMine && !state.inReveal ? 'bg-[#FFC832] text-[#140E2E]' : 'bg-white/10'
                      }`}>
                      {LETTERS[idx]}
                    </span>
                    <span className="flex-1">{opt}</span>
                    {state.inReveal && isCorrect && <CheckCircle2 className="w-4 h-4 shrink-0 text-[#2EE6A6]" />}
                    {state.inReveal && isWrongMine && <XCircle className="w-4 h-4 shrink-0 text-[#FF6B6B]" />}
                    {state.inReveal && isOpp && (
                      <span className="px-1.5 py-0.5 rounded-full bg-[#7C5CFF]/30 border border-[#7C5CFF]/60 text-[10px] font-extrabold text-[#DDD7FA] shrink-0">
                        {state.opponent.name.split(' ')[0]}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>

            {/* Waiting for opponent status or Round Reveal Explanation */}
            {!state.inReveal && state.me.answered && !state.opponent.answered && (
              <div className="rounded-2xl bg-[#FFC832]/10 border border-[#FFC832]/30 px-3.5 py-2.5 text-center text-xs font-bold text-[#FFC832] animate-pulse">
                ✨ Answer locked! Waiting for {state.opponent.name} (or timer)…
              </div>
            )}

            {state.inReveal && (
              <div className="rounded-2xl bg-white/[0.06] border border-white/10 p-3.5 text-xs leading-relaxed v2-pop">
                <div className="flex items-center justify-between font-extrabold mb-1">
                  <span className={state.me.correct ? 'text-[#2EE6A6]' : 'text-[#FF6B6B]'}>
                    {state.me.correct ? '✅ You got it right!' : state.me.answered ? '❌ Missed this round' : '⏱️ Time up!'}
                  </span>
                  <span className={state.opponent.correct ? 'text-[#2EE6A6]' : 'text-[#A69FC9]'}>
                    {state.opponent.name}: {state.opponent.correct ? '✓ Correct' : '✕ Missed'}
                  </span>
                </div>
                {q.explanation && <p className="text-[#CBC5E8] mt-1">💡 {q.explanation}</p>}
              </div>
            )}
          </div>
        )}
      </div>
    </Sheet>
  );
}

export function DuelSetupSheet({
  token,
  user,
  target: initialTarget,
  initialCode,
  onUser,
  onClose,
  flash,
}: {
  token: string;
  user: TUser;
  target?: DuelTarget | null;
  initialCode?: string;
  onUser: (u: TUser) => void;
  onClose: () => void;
  flash: (m: string) => void;
}) {
  const [target, setTarget] = useState<DuelTarget | null>(initialTarget ?? null);
  const [picking, setPicking] = useState(!initialTarget && !initialCode);
  const [tab, setTab] = useState<'friends' | 'players'>('players');
  const [mode, setMode] = useState<'random' | 'friend'>(initialTarget ? 'friend' : 'random');
  const [query, setQuery] = useState('');
  const [friends, setFriends] = useState<DuelTarget[]>([]);
  const [players, setPlayers] = useState<DuelTarget[]>([]);
  const [loadingList, setLoadingList] = useState(!initialTarget && !initialCode);
  const [category, setCategory] = useState<string>('Random');
  const [level, setLevel] = useState(() => (initialTarget?.bestLevel ? Math.max(1, Math.min(15, initialTarget.bestLevel)) : 2));
  const [busy, setBusy] = useState(false);
  const [matching, setMatching] = useState(false);
  const [reelIdx, setReelIdx] = useState(0);
  const [lockedMatch, setLockedMatch] = useState<{ name: string; state?: string; avatar: string } | null>(null);
  const [randomAttempt, setRandomAttempt] = useState(1);
  const [triedOppIds, setTriedOppIds] = useState<string[]>([]);
  const [noMatchExhausted, setNoMatchExhausted] = useState(false);
  const [activeCode, setActiveCode] = useState(initialCode || '');
  const [err, setErr] = useState('');

  useEffect(() => {
    if (initialCode && initialCode !== activeCode) {
      setActiveCode(initialCode);
      setPicking(false);
    }
  }, [initialCode]);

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
        .map(f => ({ id: f.id, name: f.name, avatar: f.avatar, online: !!f.online }))
        .sort((a, b) => Number(!!b.online) - Number(!!a.online));
      const map = new Map<string, DuelTarget>();
      for (const r of [...(wk.leaders || []), ...(all.leaders || [])]) {
        if (!r.id || r.id === user.id || map.has(r.id)) continue;
        map.set(r.id, { id: r.id, name: r.name, avatar: r.avatar, online: !!r.online, bestLevel: r.best_level });
      }
      const pList = Array.from(map.values()).sort((a, b) => Number(!!b.online) - Number(!!a.online));
      setFriends(fList);
      setPlayers(pList);
      if (fList.some(f => f.online)) setTab('friends');
      setLoadingList(false);
    });
    return () => { alive = false; };
  }, [picking, token, user.id]);

  const filtered = useMemo(() => {
    const src = tab === 'friends' ? friends : players;
    const q = query.trim().toLowerCase();
    return q ? src.filter(p => p.name.toLowerCase().includes(q)) : src;
  }, [tab, friends, players, query]);

  const sendInvite = async (overrideTarget?: DuelTarget, overrideCat?: string, overrideLvl?: number) => {
    const t = overrideTarget || target;
    if (busy || !t) return;
    setBusy(true);
    setErr('');
    try {
      const r = await api<LiveDuelState & { rejoined?: boolean }>('live_duel_invite', {
        token,
        body: { mode: 'friend', targetId: t.id, category: overrideCat || category, level: overrideLvl || level },
      });
      if (r.rejoined) flash('Switching to your active duel!');
      setActiveCode(r.code);
    } catch (e: any) {
      setErr(e.message || 'Could not send duel invite');
    }
    setBusy(false);
  };

  const startRandomMatch = async (attempt = 1, excluded: string[] = []) => {
    if (busy || matching) return;
    if (attempt > 5) {
      setMatching(false);
      setNoMatchExhausted(true);
      setRandomAttempt(5);
      return;
    }
    setNoMatchExhausted(false);
    setRandomAttempt(attempt);
    setTriedOppIds(excluded);
    setMatching(true);
    setLockedMatch(null);
    setErr('');
    play('start');

    // Start API matchmaking in parallel with decelerating roulette animation
    const apiPromise = api<LiveDuelState>('live_duel_invite', {
      token,
      body: { mode: 'random', category, level, excludeIds: excluded },
    });

    const delays = [70, 75, 80, 90, 100, 115, 130, 150, 175, 205, 240, 290, 350];
    let idx = Math.floor(Math.random() * ROULETTE_POOL.length);
    for (const ms of delays) {
      idx = (idx + 1) % ROULETTE_POOL.length;
      setReelIdx(idx);
      play('tick');
      await new Promise(res => setTimeout(res, ms));
    }

    try {
      const r = await apiPromise;
      setLockedMatch({
        name: r.opponent.name,
        state: r.opponent.state || 'Online',
        avatar: r.opponent.avatar,
      });
      play('coin');
      navigator.vibrate?.([25, 30, 45]);
      await new Promise(res => setTimeout(res, 750));
      setMatching(false);
      setActiveCode(r.code);
    } catch (e: any) {
      setMatching(false);
      setErr(e.message || 'Could not find an opponent right now');
    }
  };

  if (activeCode) {
    return (
      <LiveDuelArena
        key={activeCode}
        token={token}
        code={activeCode}
        onUser={onUser}
        onClose={onClose}
        onRematch={(opp, cat, lvl) => {
          setTarget(opp);
          setCategory(cat);
          setLevel(lvl);
          setActiveCode('');
          void sendInvite(opp, cat, lvl);
        }}
        onRandomRetry={failedId => {
          setActiveCode('');
          const nextExcluded = failedId && !failedId.startsWith('match_')
            ? Array.from(new Set([...triedOppIds, failedId]))
            : triedOppIds;
          const nextAttempt = randomAttempt + 1;
          if (nextAttempt > 5) {
            setNoMatchExhausted(true);
            setRandomAttempt(5);
          } else {
            void startRandomMatch(nextAttempt, nextExcluded);
          }
        }}
        flash={flash}
      />
    );
  }

  const selectTarget = (p: DuelTarget) => {
    setTarget(p);
    setPicking(false);
    if (p.bestLevel) setLevel(Math.max(1, Math.min(15, p.bestLevel)));
  };

  return (
    <Sheet title={mode === 'friend' && target && !picking ? `⚔️ Duel ${target.name}` : '⚔️ Live 1v1 Duel'} onClose={onClose}>
      <style>{DUEL_CSS}</style>
      <div className="grid gap-4">
        {/* Luminous Aurora Prize Hero */}
        <div className="relative overflow-hidden rounded-[22px] bg-gradient-to-br from-[#FFD447] via-[#FFB82E] to-[#FF9F38] p-4 text-[#140E2E] shadow-lg shadow-amber-500/20">
          <Swords className="pointer-events-none absolute -right-4 -bottom-4 w-24 h-24 text-[#140E2E] opacity-[0.06] -rotate-12" strokeWidth={1.4} />
          <div className="flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider opacity-85">
            <Sparkles className="w-3.5 h-3.5" /> Real-Time Head-to-Head
          </div>
          <div className="v2-font-disp text-2xl font-extrabold leading-tight mt-0.5 inline-flex items-center gap-1.5 flex-wrap">
            Winner gets ⭐ 200 instant points!
          </div>
          <p className="mt-1 text-xs font-bold opacity-85">
            Same 5 questions, live together. Battle a random opponent or challenge a friend!
          </p>
        </div>

        {/* Mode Switcher: Random Opponent vs Challenge a Friend */}
        {!matching && (
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => { setMode('random'); setErr(''); }}
              className={`min-h-[46px] rounded-[16px] text-xs font-extrabold transition flex items-center justify-center gap-1.5 ${mode === 'random'
                ? 'bg-gradient-to-r from-[#7C5CFF] to-[#9B6BFF] text-white shadow-lg shadow-violet-500/25'
                : 'bg-white/[0.07] border border-white/10 text-white/75 hover:bg-white/10'
                }`}
            >
              🎲 Random Opponent
            </button>
            <button
              type="button"
              onClick={() => { setMode('friend'); setErr(''); }}
              className={`min-h-[46px] rounded-[16px] text-xs font-extrabold transition flex items-center justify-center gap-1.5 ${mode === 'friend'
                ? 'bg-gradient-to-r from-[#FFC832] to-[#FFA62E] text-[#140E2E] shadow-lg shadow-amber-500/25'
                : 'bg-white/[0.07] border border-white/10 text-white/75 hover:bg-white/10'
                }`}
            >
              👥 Challenge a Friend
            </button>
          </div>
        )}

        {matching ? (
          <div className="py-6 px-4 rounded-[24px] bg-white/[0.06] border border-[#FFC832]/35 text-center grid gap-4 relative overflow-hidden">
            <div className="text-[11px] font-extrabold uppercase tracking-widest text-[#FFC832]">
              {lockedMatch
                ? '⚡ Opponent Matched!'
                : randomAttempt > 1
                  ? `🔄 No response — matching again (${randomAttempt}/5)…`
                  : '🎲 Scanning online players…'}
            </div>
            <div className="relative mx-auto w-28 h-28 grid place-items-center">
              <span className="duel-radar absolute inset-0 rounded-full border-2 border-[#FFC832]" />
              <span className="duel-radar absolute inset-0 rounded-full border-2 border-[#7C5CFF]" style={{ animationDelay: '0.6s' }} />
              {(() => {
                const shown = lockedMatch || ROULETTE_POOL[reelIdx];
                return (
                  <div key={shown.name + reelIdx} className="duel-reel relative z-10">
                    <img
                      src={shown.avatar}
                      alt={shown.name}
                      className={`w-24 h-24 rounded-full object-cover shadow-xl ${lockedMatch ? 'ring-4 ring-[#2EE6A6] scale-105 transition' : 'ring-4 ring-[#FFC832]/80'}`}
                    />
                  </div>
                );
              })()}
            </div>
            {(() => {
              const shown = lockedMatch || ROULETTE_POOL[reelIdx];
              return (
                <div key={shown.name + '-txt'} className="duel-reel">
                  <div className="v2-font-disp text-xl font-extrabold text-white">{shown.name}</div>
                  <div className="text-xs font-bold text-[#2EE6A6] mt-0.5">📍 {shown.state} · ● Online</div>
                </div>
              );
            })()}
          </div>
        ) : noMatchExhausted && mode === 'random' ? (
          <div className="p-5 rounded-[22px] bg-white/[0.06] border border-white/12 text-center grid gap-3">
            <div className="text-3xl">😅</div>
            <div className="v2-font-disp text-lg font-extrabold">No opponents jumped in right now</div>
            <p className="text-xs text-[#CBC5E8] leading-relaxed">
              We checked 5 matches and everyone seems mid-round! Try scanning again in a moment, or challenge a friend directly for <b>⭐200 points</b>.
            </p>
            <div className="grid gap-2 mt-1">
              <button
                type="button"
                onClick={() => void startRandomMatch(1, [])}
                className="min-h-[48px] rounded-[16px] bg-gradient-to-r from-[#2EE6A6] via-[#FFC832] to-[#FF9F38] text-[#140E2E] text-sm font-extrabold active:scale-95 transition"
              >
                🎲 Try Random Match Again
              </button>
              <button
                type="button"
                onClick={() => { setNoMatchExhausted(false); setMode('friend'); setPicking(true); }}
                className="min-h-[44px] rounded-[16px] bg-white/10 hover:bg-white/15 text-xs font-extrabold text-white active:scale-95 transition"
              >
                👥 Challenge a Friend Instead
              </button>
            </div>
          </div>
        ) : mode === 'random' ? (
          <div className="grid gap-3.5">
            <div className="grid gap-2">
              <label htmlFor="duel-category-rnd" className="text-xs font-bold text-[#A69FC9]">Category</label>
              <select
                id="duel-category-rnd"
                value={category}
                onChange={e => setCategory(e.target.value)}
                className="min-h-[48px] rounded-xl bg-slate-800 px-3 text-sm font-semibold outline-none"
              >
                <option value="Random">🎲 Random Mix (All Categories)</option>
                {CATEGORIES.filter(c => isNigeria(user.countryCode) || !isNgOnlyCategory(c)).map(c => (
                  <option key={c} value={c}>{CATEGORY_EMOJI[c] || '🧠'} {c}</option>
                ))}
              </select>
            </div>

            <div className="grid gap-2">
              <label htmlFor="duel-level-rnd" className="text-xs font-bold text-[#A69FC9]">Difficulty (Simple by default)</label>
              <select
                id="duel-level-rnd"
                value={level}
                onChange={e => setLevel(Number(e.target.value))}
                className="min-h-[48px] rounded-xl bg-slate-800 px-3 text-sm font-semibold outline-none"
              >
                {Array.from({ length: 15 }, (_, i) => i + 1).map(n => (
                  <option key={n} value={n}>Level {n} · {LEVEL_HINTS[n] || 'Trivia'}</option>
                ))}
              </select>
            </div>

            {err && <p className="rounded-xl border border-rose-400/25 bg-rose-500/10 px-3 py-2 text-xs text-rose-200">{err}</p>}

            <button
              type="button"
              disabled={busy || matching}
              onClick={() => void startRandomMatch(1, [])}
              className="min-h-[54px] rounded-[18px] bg-gradient-to-r from-[#2EE6A6] via-[#FFC832] to-[#FF9F38] text-[#140E2E] text-sm font-extrabold shadow-lg shadow-amber-500/25 disabled:opacity-50 active:scale-95 transition inline-flex items-center justify-center gap-2"
            >
              <Swords className="w-4 h-4" />
              <span className="inline-flex items-center gap-1">Find Random Opponent · <GoldCoin className="w-4 h-4" />500</span>
            </button>
          </div>
        ) : picking || !target ? (
          <div className="grid gap-3">
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setTab('players')}
                className={`flex-1 min-h-[38px] rounded-xl text-xs font-extrabold transition ${tab === 'players' ? 'bg-amber-400 text-slate-900' : 'bg-white/10 text-white/75'}`}
              >
                All Players ({players.length})
              </button>
              <button
                type="button"
                onClick={() => setTab('friends')}
                className={`flex-1 min-h-[38px] rounded-xl text-xs font-extrabold transition ${tab === 'friends' ? 'bg-amber-400 text-slate-900' : 'bg-white/10 text-white/75'}`}
              >
                Friends ({friends.length})
              </button>
            </div>
            <div className="relative">
              <Search className="w-4 h-4 text-[#A69FC9] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={query}
                onChange={e => setQuery(e.target.value)}
                placeholder="Search player name…"
                className="w-full min-h-[42px] rounded-xl bg-white/10 pl-10 pr-3.5 text-sm outline-none placeholder:text-white/40"
              />
            </div>
            {loadingList ? (
              <p className="py-6 text-center text-xs text-[#A69FC9]">Loading players…</p>
            ) : filtered.length === 0 ? (
              <p className="py-6 text-center text-xs text-[#A69FC9]">
                {tab === 'friends' ? 'No friends found. Switch to All Players to challenge anyone!' : 'No players found.'}
              </p>
            ) : (
              <div className="grid max-h-[42vh] gap-2 overflow-y-auto pr-0.5">
                {filtered.map(p => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => selectTarget(p)}
                    className={`flex items-center gap-3 rounded-[18px] border px-3 py-2.5 text-left transition active:scale-[.99] ${p.online
                      ? 'border-[#2EE6A6]/35 bg-[#2EE6A6]/[0.07] hover:bg-[#2EE6A6]/15'
                      : 'border-white/10 bg-white/[0.05] hover:bg-white/10'
                      }`}
                  >
                    <PlayerAvatar src={p.avatar || ''} name={p.name} online={p.online} className="h-10 w-10 shrink-0" />
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-sm font-bold">{p.name}</div>
                      <div className={`text-[11px] font-semibold ${p.online ? 'text-[#2EE6A6]' : 'text-[#A69FC9]'}`}>
                        {p.online ? '● Online now · Ready to battle' : 'Offline · gets push alert'}
                      </div>
                    </div>
                    <span className="shrink-0 rounded-full bg-[#FFC832]/20 px-3 py-1 text-[11px] font-extrabold text-[#FFC832]">
                      Duel →
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>
        ) : (
          <>
            <div className="flex items-center gap-3 rounded-[20px] border border-white/12 bg-white/[0.06] p-3.5">
              <PlayerAvatar src={target.avatar || ''} name={target.name} online={target.online} className="h-11 w-11" />
              <div className="min-w-0 flex-1">
                <div className="truncate text-sm font-extrabold">{target.name}</div>
                <div className={`text-[11px] font-semibold ${target.online ? 'text-[#2EE6A6]' : 'text-[#A69FC9]'}`}>
                  {target.online ? '● Online now' : 'Offline · must open app & accept'}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setPicking(true)}
                className="shrink-0 rounded-full bg-white/10 px-3 py-1 text-[11px] font-bold hover:bg-white/20"
              >
                Change
              </button>
            </div>

            <div className="grid gap-2">
              <label htmlFor="duel-category" className="text-xs font-bold text-[#A69FC9]">Category</label>
              <select
                id="duel-category"
                value={category}
                onChange={e => setCategory(e.target.value)}
                className="min-h-[48px] rounded-xl bg-slate-800 px-3 text-sm font-semibold outline-none"
              >
                <option value="Random">🎲 Random Mix (All Categories)</option>
                {CATEGORIES.filter(c => isNigeria(user.countryCode) || !isNgOnlyCategory(c)).map(c => (
                  <option key={c} value={c}>{CATEGORY_EMOJI[c] || '🧠'} {c}</option>
                ))}
              </select>
            </div>

            <div className="grid gap-2">
              <label htmlFor="duel-level" className="text-xs font-bold text-[#A69FC9]">Difficulty Level</label>
              <select
                id="duel-level"
                value={level}
                onChange={e => setLevel(Number(e.target.value))}
                className="min-h-[48px] rounded-xl bg-slate-800 px-3 text-sm font-semibold outline-none"
              >
                {Array.from({ length: 15 }, (_, i) => i + 1).map(n => (
                  <option key={n} value={n}>Level {n} · {LEVEL_HINTS[n] || 'Trivia'}</option>
                ))}
              </select>
            </div>

            {err && <p className="rounded-xl border border-rose-400/25 bg-rose-500/10 px-3 py-2 text-xs text-rose-200">{err}</p>}

            <button
              disabled={busy}
              onClick={() => sendInvite()}
              className="min-h-[54px] rounded-[18px] bg-gradient-to-r from-[#FFC832] to-[#FFA62E] text-[#140E2E] text-sm font-extrabold shadow-lg shadow-amber-500/25 disabled:opacity-50 active:scale-95 transition inline-flex items-center justify-center gap-2"
            >
              <Swords className="w-4 h-4" />
              {busy ? 'Sending invite…' : <span className="inline-flex items-center gap-1">Challenge {target.name} · <GoldCoin className="w-4 h-4" />500</span>}
            </button>
          </>
        )}
      </div>
    </Sheet>
  );
}
