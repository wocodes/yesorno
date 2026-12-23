import { useEffect, useRef, useState } from 'react';
import confetti from 'canvas-confetti';
import { motion, useReducedMotion } from 'framer-motion';
import type { ViewProps } from './TriviaApp';
import { Overlays, ExplanationCard, LETTERS } from './TriviaApp';
import { AvatarMenu } from './UserMenu';
import { NotificationBell } from './Notifications';
import { LivePulseBar, PwaInstallBanner } from './GrowthWidgets';
import { GuestTrialCard, RecentPayoutsFeed } from './GuestTrial';
import { inviteLink, shareText } from './Social';
import { CATEGORIES, CATEGORY_EMOJI } from './categories';
import { AirtimeProgress } from './AirtimeProgress';
import { MasteryUpCard } from './MasteryBadge';
import { ChampionBanner, RunRecap } from './RunRecap';
import { CheckpointCard, SaveMeCard } from './CheckpointCard';
import { AnimatedNumber } from './Juice';
import { PlayerAvatar } from './Presence';
import { FriendHelpStatus } from './Friends';
import { WeeklyPrizeBanner } from './WeeklyPrize';
import { EASE_OUT, useUIV2 } from './motion';

const reward = (l: number) => (l > 15 ? 35 + (l % 5 === 0 ? 100 : 0) : l * 5 + (l % 5 === 0 ? l * 10 : 0));

const CSS = `
@keyframes nv-float { 0%,100% { transform: translate3d(0,0,0) scale(1);} 50% { transform: translate3d(30px,-40px,0) scale(1.15);} }
@keyframes nv-shake { 0%,100%{transform:translateX(0)} 20%{transform:translateX(-8px)} 40%{transform:translateX(8px)} 60%{transform:translateX(-6px)} 80%{transform:translateX(6px)} }
@keyframes nv-pop { 0% { transform: scale(.8); opacity: 0;} 100% { transform: scale(1); opacity: 1;} }
@keyframes nv-glow { 0%,100% { box-shadow: 0 0 0 0 rgba(251,191,36,.55);} 50% { box-shadow: 0 0 0 14px rgba(251,191,36,0);} }
.nv-shake { animation: nv-shake .45s; } .nv-pop { animation: nv-pop .3s ease-out; } .nv-glow { animation: nv-glow 2s infinite; }
.nv-glass { background: rgba(255,255,255,.06); backdrop-filter: blur(14px); -webkit-backdrop-filter: blur(14px); border: 1px solid rgba(255,255,255,.12); }
`;

function Aurora() {
  return (
    <div className="pointer-events-none fixed inset-0 overflow-hidden -z-0">
      <div className="absolute -top-32 -left-24 w-96 h-96 rounded-full bg-fuchsia-600/30 blur-3xl" style={{ animation: 'nv-float 14s ease-in-out infinite' }} />
      <div className="absolute top-1/3 -right-32 w-96 h-96 rounded-full bg-indigo-500/30 blur-3xl" style={{ animation: 'nv-float 18s ease-in-out infinite reverse' }} />
      <div className="absolute -bottom-32 left-1/4 w-96 h-96 rounded-full bg-emerald-500/20 blur-3xl" style={{ animation: 'nv-float 16s ease-in-out infinite' }} />
    </div>
  );
}

function TimerRing({ left, total }: { left: number; total: number }) {
  const r = 22, c = 2 * Math.PI * r, pct = Math.max(0, left / total);
  const color = left <= 5 ? '#f87171' : left <= 12 ? '#fbbf24' : '#34d399';
  return (
    <div className="relative w-14 h-14 shrink-0">
      <svg viewBox="0 0 56 56" className="w-14 h-14 -rotate-90">
        <circle cx="28" cy="28" r={r} stroke="rgba(255,255,255,.12)" strokeWidth="5" fill="none" />
        <circle cx="28" cy="28" r={r} stroke={color} strokeWidth="5" fill="none" strokeLinecap="round"
          strokeDasharray={c} strokeDashoffset={c * (1 - pct)} style={{ transition: 'stroke-dashoffset 1s linear, stroke .3s' }} />
      </svg>
      <span className={`absolute inset-0 grid place-items-center font-black text-sm ${left <= 5 ? 'text-red-300' : ''}`}>{left}</span>
    </div>
  );
}

function Ladder({ level, max, best }: { level: number; max: number; best: number }) {
  return (
    <div className="flex items-center gap-1">
      {Array.from({ length: max }).map((_, i) => {
        const n = i + 1, done = n < level, cur = n === level, cp = n % 5 === 0, pb = n === best;
        return (
          <div key={n} className="flex-1 flex flex-col items-center gap-1" title={pb ? `Personal best: Level ${best}` : undefined}>
            <span className={`h-2 w-full rounded-full transition-all ${done ? 'bg-gradient-to-r from-emerald-400 to-teal-300' : cur ? 'bg-gradient-to-r from-amber-400 to-orange-400 nv-glow' : 'bg-white/10'} ${pb ? 'ring-2 ring-fuchsia-300/80' : ''}`} />
            <span className={`text-[9px] leading-none ${pb ? 'text-fuchsia-300' : cp ? (done || cur ? 'text-amber-300' : 'text-white/40') : 'text-transparent'}`}>{pb ? '◆' : cp ? '★' : '.'}</span>
          </div>
        );
      })}
    </div>
  );
}

export default function NeoView(P: ViewProps) {
  const [trialOpen, setTrialOpen] = useState(false);
  const [dismissedNotify, setDismissedNotify] = useState(() => localStorage.getItem('3via_notify_prompt_dismissed') === '1');
  const v2 = useUIV2();
  const reducedMotion = useReducedMotion();
  const { token, reportQuestion, shareMilestoneForLifeline, ackPaidAlert, user, run, runOver, q, result, picked, left, busy, btnRef, setPanel, openLeaders, openAskFriend, openDaily, shareRun, signOut, start, answer, lifeline, next, checkpointChoice, saveMe, setRun, setRunOver, setResult, onRun, flash } = P;
  const confettiFor = useRef<AnswerRes | null | undefined>(null);
  const resultRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (result) resultRef.current?.scrollIntoView({ behavior: reducedMotion ? 'auto' : 'smooth', block: v2 ? 'nearest' : 'center' });
  }, [result, v2, reducedMotion]);

  useEffect(() => {
    if (!result || confettiFor.current === result) return;
    confettiFor.current = result;
    const majorWin = Boolean(result.champion || result.state.summary?.newBest);
    if (v2 && reducedMotion) {
      navigator.vibrate?.(result.correct ? 20 : [50, 30, 50]);
      return;
    }
    if (v2) {
      if (majorWin) {
        confetti({ particleCount: 180, spread: 110, origin: { y: 0.7 }, colors: ['#fbbf24', '#34d399', '#a78bfa', '#f472b6'] });
      }
      navigator.vibrate?.(result.correct ? 24 : [50, 30, 50]);
      return;
    }
    if (result.correct) {
      confetti({ particleCount: result.champion ? 220 : 60, spread: result.champion ? 120 : 65, origin: { y: 0.7 }, colors: ['#fbbf24', '#34d399', '#a78bfa', '#f472b6'] });
      navigator.vibrate?.(30);
    } else navigator.vibrate?.([60, 40, 60]);
  }, [result, v2, reducedMotion]);

  return (
    <div className="nv-scope relative min-h-screen bg-[#0b0820] text-white font-sans overflow-x-hidden">
      <style>{CSS}</style>
      <Aurora />

      <div className="relative z-10 max-w-xl mx-auto px-4 pb-24">
        {/* Header */}
        <header className="flex items-center justify-between py-4">
          <div className="flex items-center gap-2">
            <a href="/trivia/" className="text-3xl font-black tracking-tight bg-gradient-to-r from-amber-300 via-orange-400 to-pink-400 bg-clip-text text-transparent">3VIA-GO</a>
            {v2 && <span className="rounded-full border border-amber-300/35 bg-amber-400/15 px-2 py-0.5 text-[9px] font-black uppercase tracking-wider text-amber-200">V2 Preview</span>}
            <a href="/" className="hidden sm:inline text-[11px] px-2.5 py-1 rounded-full nv-glass">YesOrNo</a>
            <a href="/fanzone" className="hidden sm:inline text-[11px] px-2.5 py-1 rounded-full nv-glass">⚽ FanZone</a>
          </div>
          {user && (
            <div className="flex items-center gap-1.5 sm:gap-2">
              <button onClick={() => setPanel('invite')} className="hidden sm:grid min-h-[44px] min-w-[44px] place-items-center rounded-full nv-glass text-lg" aria-label="Invite friends">🎁</button>
              <button onClick={openLeaders} className="min-h-[44px] min-w-[44px] rounded-full nv-glass text-lg" aria-label="Leaderboard">🏆</button>
              <button onClick={() => setPanel('redeem')} className="min-h-[44px] px-3 sm:px-4 rounded-full bg-gradient-to-r from-amber-400 to-orange-400 text-slate-900 font-black text-sm shadow-lg shadow-amber-500/30">🪙 {user.coins.toLocaleString()}</button>
              <NotificationBell
                token={token}
                user={user}
                onOpenFriends={() => setPanel('friends')}
                onOpenHistory={() => setPanel('history')}
                onUser={P.setUser}
                ackPaidAlert={ackPaidAlert}
                flash={flash}
                className="nv-glass"
              />
              <AvatarMenu user={user} onOpen={p => setPanel(p)} onSignOut={signOut} />
            </div>
          )}
        </header>
        {!user && (
          <div className="flex gap-2 sm:hidden pb-2">
            <a href="/" className="text-[11px] px-2.5 py-1 rounded-full nv-glass">← YesOrNo</a>
            <a href="/fanzone" className="text-[11px] px-2.5 py-1 rounded-full nv-glass">⚽ FanZone</a>
          </div>
        )}

        {/* Signed out */}
        {!user && (
          <section className="pt-8 text-center nv-pop">
            <div className="inline-block px-3 py-1 rounded-full nv-glass text-xs text-amber-300 font-bold">🌍 Global trivia challenge</div>
            <h1 className="mt-5 text-5xl sm:text-6xl font-black leading-[1.05]">
              Think fast.<br /><span className="bg-gradient-to-r from-amber-300 to-pink-400 bg-clip-text text-transparent">Climb the ranks.</span>
            </h1>
            <p className="mt-4 text-white/70">15 levels from easy to genius across {CATEGORIES.length} categories. Earn coins on every right answer and cash them out as airtime.</p>
            <div className="mt-6 flex flex-wrap justify-center gap-2">
              {Object.keys(CATEGORY_EMOJI).map(c => <span key={c} className="px-3 py-1.5 rounded-full nv-glass text-xs">{CATEGORY_EMOJI[c]} {c}</span>)}
            </div>
            {!trialOpen ? (
              <button onClick={() => setTrialOpen(true)} className="mt-6 w-full min-h-[56px] rounded-2xl bg-gradient-to-r from-amber-400 via-orange-400 to-pink-500 text-slate-900 text-lg font-black shadow-xl shadow-orange-500/30 active:scale-95 transition">
                ▶ Try 3 Free Questions
              </button>
            ) : (
              <GuestTrialCard onFinish={() => undefined} />
            )}
            <RecentPayoutsFeed />
            <div className="mt-6 nv-glass rounded-3xl p-6">
              <div className="flex justify-center" ref={btnRef} />
              <p className="mt-3 text-xs text-white/40">Sign in with Google to play</p>
            </div>
          </section>
        )}

        {user && runOver && (
          <section className="pt-4">
            <RunRecap
              run={runOver}
              user={runOver.user}
              champion={runOver.status === 'champion'}
              onPlayAgain={start}
              onShare={shareRun}
              onMenu={() => setRunOver(null)}
              busy={busy}
              neo
            />
          </section>
        )}

        {/* Home */}
        {user && !q && !runOver && (
          <motion.section
            className={`pt-4 ${v2 ? '' : 'nv-pop'}`}
            initial={v2 && !reducedMotion ? { opacity: 0, y: 8 } : false}
            animate={v2 ? { opacity: 1, y: 0 } : undefined}
            transition={{ duration: 0.34, ease: EASE_OUT }}
          >
            <LivePulseBar />
            <WeeklyPrizeBanner token={token} user={user} />
            {!P.notifyOn && !dismissedNotify && (
              <div className="mb-3 rounded-2xl border border-amber-400/35 bg-amber-400/10 p-3.5 text-left">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="text-xs font-black text-amber-300">🔔 Turn on Hearts & Rank Alerts?</div>
                    <p className="mt-0.5 text-[11px] text-white/75">Get notified when your hearts refill, someone overtakes your spot, or weekly prizes drop.</p>
                  </div>
                  <button onClick={() => { localStorage.setItem('3via_notify_prompt_dismissed', '1'); setDismissedNotify(true); }} aria-label="Dismiss" className="text-white/40 hover:text-white/80 text-xs px-1">✕</button>
                </div>
                <div className="mt-2.5 flex gap-2">
                  <button onClick={() => { void P.handleToggleNotify(); setDismissedNotify(true); }} className="flex-1 min-h-[38px] rounded-xl bg-amber-400 text-slate-900 font-black text-xs">Turn On Alerts</button>
                  <button onClick={() => { localStorage.setItem('3via_notify_prompt_dismissed', '1'); setDismissedNotify(true); }} className="px-3 min-h-[38px] rounded-xl bg-white/10 text-white/70 font-bold text-xs">Not now</button>
                </div>
              </div>
            )}
            {user.paidAlerts && user.paidAlerts.length > 0 && (
              <div className="mb-3 grid gap-2">
                {user.paidAlerts.map(a => (
                  <div key={a.id} className="nv-pop rounded-2xl border border-emerald-400/40 bg-gradient-to-r from-emerald-500/20 via-teal-500/15 to-amber-500/20 p-4 shadow-lg shadow-emerald-500/15">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="text-sm font-black text-emerald-300">{a.kind === 'weekly' ? '🏆 Weekly Prize Paid!' : '🎉 Airtime Paid!'}</div>
                        <p className="mt-0.5 text-xs text-white/85">
                          Your <b>₦{a.naira.toLocaleString()} {a.network}</b> {a.kind === 'weekly' ? `weekly prize${a.week_rank ? ` for #${a.week_rank}` : ''} has been sent.` : 'reward has been sent.'}
                        </p>
                      </div>
                      <button onClick={() => ackPaidAlert(a.id)} aria-label="Dismiss" className="text-white/40 hover:text-white/80 text-xs px-1.5 py-0.5">✕</button>
                    </div>
                    <button onClick={() => ackPaidAlert(a.id, { naira: a.naira, network: a.network })} className="mt-3 w-full min-h-[44px] rounded-xl bg-amber-400 text-slate-900 font-black text-xs active:scale-95 transition">
                      📤 Share Your Win Card
                    </button>
                  </div>
                ))}
              </div>
            )}
            <div className="nv-glass rounded-3xl p-6 text-center">
              <PlayerAvatar src={user.avatar} name={user.name} online={user.online} className="w-16 h-16 ring-4 ring-amber-400/40" dotSize="h-3.5 w-3.5" />
              <h2 className="mt-3 text-2xl font-black">Hey {user.name.split(' ')[0]} 👋</h2>
              <div className="mt-1.5 flex items-center justify-center gap-2 flex-wrap">
                {user.rank && <span className="px-2.5 py-0.5 rounded-full bg-amber-400/15 text-amber-300 text-xs font-bold"><span className="mr-1 text-[10px] leading-none">{user.rank.badge}</span>{user.rank.title}</span>}
                <button onClick={() => setPanel('state')} className="px-2.5 py-0.5 rounded-full bg-white/10 text-white/80 text-xs font-bold hover:bg-white/15">
                  🇳🇬 {user.state || 'Pick State'}
                </button>
                <button onClick={() => setPanel('hearts')} className="px-2.5 py-0.5 rounded-full bg-rose-500/20 text-rose-300 text-xs font-bold hover:bg-rose-500/30">
                  ❤️ {user.hearts ?? 5}/{user.maxHearts ?? 5}
                </button>
              </div>
              <div className="mt-5 grid grid-cols-3 gap-3">
                {[['🏆', 'Best', `L${user.bestLevel}`], ['🔥', 'Day streak', String(user.streak)], ['🪙', 'Coins', user.coins.toLocaleString()]].map(([ic, lb, v]) => (
                  <div key={lb} className="rounded-2xl bg-white/5 py-3"><div>{ic}</div><div className="font-black text-lg">{v}</div><div className="text-[11px] text-white/50">{lb}</div></div>
                ))}
              </div>
              <AirtimeProgress coins={user.coins} className="mt-4" />
              <button disabled={busy} onClick={start} className="mt-6 w-full min-h-[60px] rounded-2xl bg-gradient-to-r from-amber-400 via-orange-400 to-pink-500 text-slate-900 text-xl font-black shadow-xl shadow-orange-500/30 active:scale-95 transition nv-glow disabled:opacity-50">
                {busy ? 'Loading…' : user.bestLevel >= 5 ? `Continue from level ${user.bestLevel >= 15 ? 16 : user.bestLevel >= 10 ? 11 : 6} ▶` : 'Play now ▶'}
              </button>
              <button onClick={openDaily} className="mt-3 flex w-full min-h-[60px] items-center justify-between rounded-2xl nv-glass px-4 text-left active:scale-[.99] transition">
                <span>
                  <span className="block font-black">📅 Daily Challenge</span>
                  <span className="block text-[11px] text-white/55">5 questions · same for everyone</span>
                </span>
                <span className="rounded-full bg-amber-400/15 px-3 py-1 text-xs font-bold text-amber-300">🔥 {user.dailyStreak ?? 0}</span>
              </button>
              <button onClick={() => setPanel('challenge')} className="mt-2.5 flex w-full min-h-[54px] items-center justify-between rounded-2xl nv-glass px-4 text-left active:scale-[.99] transition">
                <span>
                  <span className="block font-black text-sm">⚔️ Friend Challenge</span>
                  <span className="block text-[11px] text-white/55">5 questions · beat your friend's score</span>
                </span>
                <span className="text-xs font-bold text-emerald-300">Play →</span>
              </button>
              <button onClick={() => setPanel('mastery')} className="mt-2.5 flex w-full min-h-[54px] items-center justify-between rounded-2xl border border-amber-400/25 bg-amber-400/10 px-4 text-left active:scale-[.99] transition">
                <span>
                  <span className="block font-black text-sm">🎓 Category Mastery</span>
                  <span className="block text-[11px] text-white/55">Track your badges across {CATEGORIES.length} categories</span>
                </span>
                <span className="text-xs font-bold text-amber-300">View →</span>
              </button>
            </div>
            <p className="mt-3 text-center text-xs text-amber-300">🔥 Come back tomorrow for a {user.nextDailyBonus}-coin streak bonus</p>
            <button onClick={() => setPanel('invite')} className="mt-3 w-full min-h-[52px] rounded-2xl nv-glass font-bold text-sm">🎁 Invite friends · you both get 🪙100</button>
            <PwaInstallBanner />
            <div className="mt-4 rounded-3xl border border-fuchsia-400/25 bg-gradient-to-br from-fuchsia-500/15 via-indigo-500/10 to-amber-500/15 p-5 text-left">
              <div className="text-sm font-black text-amber-300">💜 Enjoying 3VIA-GO so far?</div>
              <p className="mt-1 text-xs leading-relaxed text-white/75">
                Help us spread the fun! Share 3VIA-GO with your friends, family, WhatsApp groups, and socials — you both get <b className="text-amber-300">🪙100 coins</b> when they play.
              </p>
              {!user.appRating && (
                <div className="mt-2.5 flex items-center justify-between rounded-xl bg-black/20 px-3 py-2">
                  <span className="text-[11px] text-white/70 font-semibold">Rate 3VIA-GO:</span>
                  <div className="flex gap-1">
                    {[1, 2, 3, 4, 5].map(n => (
                      <button key={n} onClick={() => P.openRate(n)} aria-label={`Rate ${n} stars`} className="text-lg text-white/30 hover:text-amber-400 active:scale-90 transition">★</button>
                    ))}
                  </div>
                </div>
              )}
              <div className="mt-3 grid grid-cols-2 gap-2">
                <button
                  onClick={() => {
                    const link = inviteLink(user);
                    const msg = "🧠 I've been playing 3VIA-GO — fast-paced global trivia where you learn, duel friends, and climb the leaderboards! Join with my link and we both get 50 bonus points:";
                    void shareText(msg, link).then(r => { if (r === 'copied') P.flash('Invite link copied!'); });
                  }}
                  className="min-h-[44px] rounded-xl bg-amber-400 text-slate-900 font-black text-xs active:scale-95 transition"
                >
                  📤 Share Everywhere
                </button>
                <button
                  onClick={() => setPanel('feedback')}
                  className="min-h-[44px] rounded-xl bg-white/10 hover:bg-white/15 font-bold text-xs active:scale-95 transition"
                >
                  💬 Send Feedback
                </button>
              </div>
            </div>
            <div className="mt-4 flex justify-center">
              <button
                type="button"
                onClick={() => P.setTheme('v2')}
                className="py-1.5 px-3.5 rounded-full bg-white/10 hover:bg-white/15 text-[11px] font-bold text-amber-300 transition"
              >
                ✨ Switch to v2 view
              </button>
            </div>
            <div className="mt-4 grid grid-cols-3 gap-3 text-center text-xs">
              {[['⏱️', '30s per question'], ['⭐', 'Checkpoints at 5 & 10'], ['📱', '1,000 coins = ₦100']].map(([ic, t]) => (
                <div key={t} className="nv-glass rounded-2xl p-3"><div className="text-xl">{ic}</div><div className="mt-1 text-white/70">{t}</div></div>
              ))}
            </div>
          </motion.section>
        )}

        {/* Game */}
        {user && q && run && (
          <section className="pt-2">
            <div className="flex items-center gap-3">
              <TimerRing left={left} total={run.seconds} />
              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-black text-sm">Level {run.level}<span className="text-white/40">/{run.maxLevel}</span></span>
                  <span className="px-2.5 py-1 rounded-full nv-glass">{CATEGORY_EMOJI[q.category] || '❓'} {q.category}</span>
                </div>
                <div className="mt-1 flex items-center gap-2 flex-wrap text-[11px] font-bold">
                  <span className="text-amber-300">Worth 🪙 {reward(run.level)}</span>
                  {(run.combo ?? 0) >= 2 && (
                    <span className="rounded-full border border-orange-400/35 bg-orange-500/15 px-2 py-0.5 text-orange-200">
                      🔥 {run.combo} in a row <span className="text-orange-300/80">{(run.combo ?? 0) >= 3 ? '· +10 active' : '· 1 more for +10'}</span>
                    </span>
                  )}
                  {(run.nextMult ?? 0) >= 2 && (
                    <span className="rounded-full border border-fuchsia-400/40 bg-fuchsia-500/20 px-2 py-0.5 text-fuchsia-200">🔥 2× next answer</span>
                  )}
                </div>
              </div>
            </div>
            <div className="mt-3"><Ladder level={run.level} max={run.maxLevel} best={user.bestLevel} /></div>

            {run.checkpoint && !result ? (
              <CheckpointCard
                checkpoint={run.checkpoint}
                busy={busy}
                onBank={() => checkpointChoice('bank')}
                onPush={() => checkpointChoice('push')}
                neo
              />
            ) : (
              <>
            {v2 ? (
              <motion.div
                key={q.id ?? q.text}
                initial={reducedMotion ? { opacity: 0 } : { opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.24, ease: EASE_OUT }}
                className="mt-5 nv-glass rounded-3xl p-5 min-h-[7rem] flex items-center"
              >
                <h2 className="text-xl font-bold leading-snug">{q.text}</h2>
              </motion.div>
            ) : (
              <div className={`mt-5 nv-glass rounded-3xl p-5 min-h-[7rem] flex items-center ${result && !result.correct ? 'nv-shake' : ''}`} key={q.text}>
                <h2 className="text-xl font-bold leading-snug nv-pop">{q.text}</h2>
              </div>
            )}

            <div className="mt-4 grid gap-3">
              {q.options.map((o, i) => {
                let cls = 'nv-glass', badge = 'bg-white/10', mark = '';
                if (result) {
                  if (i === result.correctIndex) { cls = 'bg-emerald-500/25 border border-emerald-400 shadow-lg shadow-emerald-500/20'; badge = 'bg-emerald-400 text-slate-900'; mark = '✓'; }
                  else if (i === picked) { cls = 'bg-red-500/25 border border-red-400'; badge = 'bg-red-400 text-slate-900'; mark = '✕'; }
                  else cls = 'nv-glass opacity-40';
                } else if (run.help?.status === 'answered' && run.help.answerIndex === i) {
                  cls = 'nv-glass border border-emerald-400/80 ring-2 ring-emerald-400/40';
                  badge = 'bg-emerald-400 text-slate-900';
                }
                const isWrongPick = Boolean(v2 && result && !result.correct && i === picked);
                return (
                  <motion.button
                    key={`${q.id ?? q.text}-${i}`}
                    disabled={o.removed || busy || !!result}
                    onClick={() => answer(i)}
                    initial={v2 && !reducedMotion ? { opacity: 0, y: 8 } : false}
                    animate={v2 ? {
                      opacity: o.removed ? 0.15 : 1,
                      y: 0,
                      x: isWrongPick ? [0, -7, 7, -5, 5, 0] : 0,
                      scale: result && i === result.correctIndex ? 1.015 : 1,
                    } : undefined}
                    whileTap={v2 ? { scale: 0.98 } : undefined}
                    transition={isWrongPick
                      ? { duration: 0.38, ease: EASE_OUT }
                      : { duration: 0.22, delay: i * 0.035, ease: EASE_OUT }}
                    className={`min-h-[60px] text-left px-4 rounded-2xl font-semibold flex items-center gap-3 active:scale-[.98] transition ${cls} ${o.removed ? 'opacity-15' : 'hover:bg-white/10'}`}
                  >
                    <span className={`w-9 h-9 shrink-0 rounded-xl grid place-items-center text-sm font-black ${badge}`}>{LETTERS[i]}</span>
                    <span className="flex-1">{o.removed ? '—' : o.text}</span>
                    {mark && <span className="text-xl font-black">{mark}</span>}
                  </motion.button>
                );
              })}
            </div>

            <FriendHelpStatus token={token} run={run} onRun={onRun} flash={flash} />

            {!result ? (
              <div className="mt-5">
                {(user.freeLifelines ?? 0) > 0 && (
                  <p className="mb-2 text-center text-xs font-bold text-emerald-300">🎁 {user.freeLifelines} Free Lifeline{(user.freeLifelines ?? 0) > 1 ? 's' : ''} ready (next use is free!)</p>
                )}
                <div className="grid grid-cols-2 gap-2">
                  <button disabled={busy || q.options.some(o => o.removed)} onClick={() => lifeline('fifty')} className="min-h-[52px] rounded-2xl nv-glass text-xs font-bold disabled:opacity-35 active:scale-95 transition">✂️ 50:50<div className={(user.freeLifelines ?? 0) > 0 ? 'text-emerald-300' : 'text-amber-300'}>{(user.freeLifelines ?? 0) > 0 ? 'FREE' : '🪙30'}</div></button>
                  <button disabled={busy || !!run.frozen} onClick={() => lifeline('freeze')} className="min-h-[52px] rounded-2xl nv-glass text-xs font-bold disabled:opacity-35 active:scale-95 transition">❄️ +15s<div className={(user.freeLifelines ?? 0) > 0 ? 'text-emerald-300' : 'text-amber-300'}>{(user.freeLifelines ?? 0) > 0 ? 'FREE' : '🪙25'}</div></button>
                  <button disabled={busy || !!run.help || !!run.paused} onClick={openAskFriend} className="min-h-[52px] rounded-2xl nv-glass text-xs font-bold disabled:opacity-35 active:scale-95 transition">👥 Ask a Friend<div className={run.helpUsed ? 'text-amber-300' : 'text-emerald-300'}>{run.helpUsed ? '🪙10' : 'FREE'}</div></button>
                  <button disabled={busy} onClick={() => lifeline('skip')} className="min-h-[52px] rounded-2xl nv-glass text-xs font-bold disabled:opacity-35 active:scale-95 transition">⏭️ Skip<div className={(user.freeLifelines ?? 0) > 0 ? 'text-emerald-300' : 'text-amber-300'}>{(user.freeLifelines ?? 0) > 0 ? 'FREE' : '🪙60'}</div></button>
                </div>
              </div>
            ) : (
              <motion.div
                className={`mt-5 text-center ${v2 ? '' : 'nv-pop'}`}
                ref={resultRef}
                initial={v2 && !reducedMotion ? { opacity: 0, y: 10, scale: 0.985 } : false}
                animate={v2 ? { opacity: 1, y: 0, scale: 1 } : undefined}
                transition={{ duration: 0.28, ease: EASE_OUT }}
              >
                <p className={`text-2xl font-black ${result.correct ? 'text-emerald-300' : 'text-red-300'}`}>
                  {result.correct ? <>Correct! <AnimatedNumber value={result.earned} prefix="+" suffix=" 🪙" /></> : result.timedOut ? "⏰ Time's up!" : 'Not quite…'}
                </p>
                {result.champion && <ChampionBanner repeat={!!result.championRepeat} />}
                {result.correct && ((result.speedBonus ?? 0) > 0 || (result.comboBonus ?? 0) > 0 || (result.doubleBonus ?? 0) > 0) && (
                  <div className="mt-1.5 flex justify-center gap-2 flex-wrap text-xs font-bold">
                    {(result.speedBonus ?? 0) > 0 && <span className="px-2.5 py-0.5 rounded-full bg-amber-400/20 text-amber-300">⚡ Fast Fingers +{result.speedBonus}</span>}
                    {(result.comboBonus ?? 0) > 0 && <span className="px-2.5 py-0.5 rounded-full bg-orange-500/25 text-orange-300">🔥 {result.combo}x Combo +{result.comboBonus}</span>}
                    {(result.doubleBonus ?? 0) > 0 && <span className="px-2.5 py-0.5 rounded-full bg-fuchsia-500/25 text-fuchsia-200">🔥 Push 2× +{result.doubleBonus}</span>}
                  </div>
                )}
                {result.masteryUp && <MasteryUpCard up={result.masteryUp} />}
                <AirtimeProgress coins={result.state.user.coins} className="mt-3" />
                {result.state.checkpoint && (
                  <CheckpointCard
                    checkpoint={result.state.checkpoint}
                    chest={result.chest}
                    busy={busy}
                    onBank={() => checkpointChoice('bank')}
                    onPush={() => checkpointChoice('push')}
                    neo
                  />
                )}
                {result.saveMe?.available && (
                  <SaveMeCard offer={result.saveMe} coins={result.state.user.coins} busy={busy} onSave={saveMe} neo />
                )}
                {result.state.status !== 'active' && (
                  <RunRecap
                    run={result.state}
                    user={result.state.user}
                    champion={!!result.champion}
                    onPlayAgain={start}
                    onShare={shareRun}
                    onMenu={() => { setRun(null); setResult(null); }}
                    busy={busy}
                    neo
                  />
                )}
                {q.id && (
                  <button onClick={() => reportQuestion(q.id!)} className="mt-2 text-[11px] text-white/40 hover:text-white/75 underline">🚩 Report inaccurate question</button>
                )}
                <ExplanationCard explanation={result.explanation} source={result.source} sourceUrl={result.sourceUrl}
                  share={{ user: user!, category: q.category, text: q.text, options: q.options, correctIndex: result.correctIndex, picked, correct: result.correct, timedOut: result.timedOut, explanation: result.explanation, source: result.source, sourceUrl: result.sourceUrl, context: `Level ${run!.level}` }}
                  flash={flash} />
                {result.milestoneLifeline && (
                  <div className="mt-3 rounded-2xl border border-emerald-400/35 bg-emerald-500/15 p-3 text-center">
                    <p className="text-xs font-black text-emerald-300">⭐ Checkpoint Reached! +1 Free Lifeline earned!</p>
                    <button onClick={() => shareMilestoneForLifeline(run.level)} className="mt-2 w-full min-h-[42px] rounded-xl bg-emerald-400 text-slate-900 font-black text-xs">📤 Share milestone for +1 Bonus Free Lifeline</button>
                  </div>
                )}
                {result.state.status === 'active' && !result.state.checkpoint && (
                  <button onClick={next} className="mt-3 w-full min-h-[56px] rounded-2xl bg-gradient-to-r from-amber-400 to-orange-400 text-slate-900 font-black text-lg shadow-lg shadow-orange-500/30 active:scale-95 transition">Next question ▶</button>
                )}
              </motion.div>
            )}
              </>
            )}
          </section>
        )}
      </div>

      <Overlays P={P} />
    </div>
  );
}

type AnswerRes = NonNullable<ViewProps['result']>;
