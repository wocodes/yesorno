import { useEffect, useRef, useState } from 'react';
import { Flame, Heart, Smartphone, Trophy, Play, Calendar, Swords, Target, Users, Gift, Share2, Flag, Zap, CheckCircle2, ChevronRight, ChevronDown, Sun, Moon, Volume2 } from 'lucide-react';
import confetti from 'canvas-confetti';
import type { ViewProps } from './TriviaApp';
import { Overlays, ExplanationCard, LETTERS } from './TriviaApp';
import { AvatarMenu } from './UserMenu';
import { play, playComboCorrect, playHeartbeat, playIceFreeze, playZap, playWhoosh } from './sound';
import { speakHost, speakPraise, speakTextAloud, stopReading } from './voice';
import { AnimatedNumber } from './Juice';
import { NotificationBell } from './Notifications';
import { MasteryUpCard } from './MasteryBadge';
import { FriendHelpStatus } from './Friends';
import { WeeklyPrizeBanner } from './WeeklyPrize';
import { LivePulseBar, PwaInstallBanner } from './GrowthWidgets';
import { inviteLink, shareText } from './Social';
import { CheckpointCard } from './CheckpointCard';
import { RunRecap } from './RunRecap';
import { GuestTrialCard, RecentPayoutsFeed } from './GuestTrial';
import { AppTour } from './AppTour';
import { ZeroReferralModal, EnjoyingModal, shouldShowEnjoyingModal } from './GrowthModals';
import { GoldCoin } from './CoinIcon';
import { QuestionMedia } from './QuestionMedia';
import { AnnouncementsBanner } from './Announcements';
import { getCountry, isNigeria } from './countries';

const CAT_EMOJI: Record<string, string> = {
  'Science': '🔬', 'Music': '🎵', 'Movies': '🎬', 'General Knowledge': '💡', 'Arts': '🎨', 'Football': '⚽',
  'Naija Culture': '🇳🇬', 'World Facts': '🌍', 'History': '🏛️', 'Geography': '🗺️', 'Technology': '💻',
  'Literature': '📚', 'Nature & Animals': '🦁', 'Other Sports': '🏅',
  'Food & Drinks': '🍲', 'Business & Money': '💰', 'Maths & Logic': '🧮', 'Health & Medicine': '🩺', 'Politics & Civics': '🗳️'
};


function timeGreeting(firstName: string, streak: number, totalCorrect: number) {
  if (streak <= 1 && totalCorrect >= 3) return `Good to have you back, ${firstName} — ready for a warm-up?`;
  const h = new Date().getHours();
  if (h >= 5 && h < 12) return `Good morning, ${firstName} ☀️`;
  if (h >= 12 && h < 17) return `Good afternoon, ${firstName} 👋`;
  if (h >= 17 && h < 22) return `Good evening, ${firstName} ✨`;
  return `Late-night grind, ${firstName} 🌙`;
}

function praiseFor(combo: number, level: number) {
  if (combo >= 5) return ['Unstoppable!', 'E choke!', 'On fire!'][level % 3];
  if (combo >= 3) return ['You sabi book!', 'No dulling!', 'Smooth!'][level % 3];
  return ['Sharp!', 'Spot on!', 'Correct!'][level % 3];
}

const tap = (ms = 10) => { try { navigator.vibrate?.(ms); } catch { /* ignore */ } };
const reward = (l: number) => (l > 15 ? 35 + (l % 5 === 0 ? 100 : 0) : l * 5 + (l % 5 === 0 ? l * 10 : 0));
const stageOf = (lvl: number) => Math.max(1, Math.ceil(lvl / 5));
const stepInStage = (lvl: number) => ((Math.max(1, lvl) - 1) % 5) + 1;

function stageMeta(stage: number) {
  if (stage === 1) return { icon: '⚡', badge: 'Stage 1 Cleared', title: 'STAGE 1 COMPLETE!', sub: 'Warm-up crushed! Ready to turn up the heat in Stage 2?', cta: '📤 Share Stage 1 Win', grand: false };
  if (stage === 2) return { icon: '🔥', badge: 'Stage 2 Cleared', title: 'SHARP MIND!', sub: '10 questions conquered! One more stage to claim the Champion crown.', cta: '📤 Share Stage 2 Win', grand: false };
  if (stage === 3) return { icon: '🏆', badge: '👑 Level 15 Conquered', title: '3VIA-GO CHAMPION!', sub: 'Unstoppable! You conquered Level 15 and joined 3VIA-GO’s Hall of Champions!', cta: '📤 Share Champion Crown', grand: true };
  if (stage === 4) return { icon: '💎', badge: 'Stage 4 Cleared', title: 'GRANDMASTER!', sub: '20 levels conquered! Elite territory — very few players ever reach here.', cta: '📤 Share Grandmaster Badge', grand: true };
  if (stage === 5) return { icon: '🌟', badge: 'Stage 5 Cleared', title: '3VIA-GO LEGEND!', sub: '25 levels conquered! Your knowledge is operating on another level.', cta: '📤 Share Legend Badge', grand: true };
  if (stage === 6) return { icon: '🚀', badge: 'Stage 6 Cleared', title: 'MYTHIC TIER!', sub: '30 levels cleared! Pure genius — show off your crown!', cta: '📤 Share Mythic Crown', grand: true };
  return { icon: '🏆', badge: `Stage ${stage} Cleared`, title: 'UNSTOPPABLE!', sub: `${stage * 5} levels conquered! You’re rewriting 3VIA-GO history.`, cta: `📤 Share Stage ${stage} Crown`, grand: true };
}

function StagePills({ step, cleared = false }: { step: number; cleared?: boolean }) {
  return (
    <div className="flex items-center gap-1.5">
      {[1, 2, 3, 4, 5].map(n => {
        const done = cleared || n < step;
        const cur = !cleared && n === step;
        return (
          <span
            key={n}
            className={`flex-1 rounded-full transition-all duration-300 ${
              cur
                ? 'h-2.5 bg-[#FFC832] shadow-[0_0_12px_rgba(255,200,50,.75)]'
                : done
                  ? 'h-2 bg-gradient-to-r from-[#2EE6A6] to-[#5CF2C4]'
                  : 'h-2 bg-white/15'
            }`}
          />
        );
      })}
    </div>
  );
}

const CSS = `
.v2-font-disp { font-family: 'Bricolage Grotesque', Inter, system-ui, sans-serif; }
.v2-aurora {
  background:
    radial-gradient(420px 320px at 88% -4%, rgba(124,92,255,.38), transparent 62%),
    radial-gradient(360px 280px at -8% 42%, rgba(255,107,74,.20), transparent 60%),
    radial-gradient(340px 260px at 72% 102%, rgba(46,230,166,.13), transparent 62%);
}
.v2-glass { background: rgba(255,255,255,.055); backdrop-filter: blur(14px); -webkit-backdrop-filter: blur(14px); border: 1px solid rgba(255,255,255,.11); }
.v2-voucher { background: linear-gradient(135deg,#FFD447 0%,#FFB82E 60%,#FF9F38 100%); color: #140E2E; box-shadow: 0 16px 38px rgba(255,190,46,.26); }
.v2-voucher-shimmer::after {
  content: '';
  position: absolute;
  inset: -20% -60%;
  background: linear-gradient(115deg, transparent 38%, rgba(255,255,255,.36) 50%, transparent 62%);
  transform: translateX(-70%);
  animation: v2-shimmer 4.6s ease-in-out infinite;
  pointer-events: none;
}
.v2-voucher-ready { animation: v2-ready-glow 2.8s ease-in-out infinite; }
.v2-btn-gold { background: linear-gradient(90deg,#FFC832,#FFA62E); color: #140E2E; box-shadow: 0 12px 28px rgba(255,196,46,.28); }
@keyframes v2-pop { 0% { transform: scale(.94); opacity: 0; } 100% { transform: scale(1); opacity: 1; } }
@keyframes v2-shimmer { 0%, 62% { transform: translateX(-75%); } 100% { transform: translateX(75%); } }
@keyframes v2-ready-glow { 0%, 100% { box-shadow: 0 16px 38px rgba(255,190,46,.28), 0 0 0 0 rgba(255,200,50,.35); } 50% { box-shadow: 0 20px 44px rgba(255,190,46,.42), 0 0 0 6px rgba(255,200,50,.0); } }
@keyframes v2-opt-in { 0% { opacity: 0; transform: translateY(12px) scale(.98); } 100% { opacity: 1; transform: translateY(0) scale(1); } }
@keyframes v2-lock-pulse { 0% { transform: scale(.97); } 55% { transform: scale(1.018); } 100% { transform: scale(1); } }
@keyframes v2-shake { 0%, 100% { transform: translateX(0); } 18% { transform: translateX(-9px); } 36% { transform: translateX(8px); } 54% { transform: translateX(-6px); } 72% { transform: translateX(4px); } 88% { transform: translateX(-2px); } }
@keyframes v2-heart-crack { 0% { transform: scale(.5) rotate(0deg); opacity: 0; } 30% { transform: scale(1.22) rotate(-10deg); opacity: 1; } 55% { transform: scale(1.08) rotate(10deg); opacity: 1; } 100% { transform: scale(1) rotate(0deg); opacity: 1; } }
@keyframes v2-timer-thump { 0%, 100% { transform: scale(1); } 35% { transform: scale(1.26); } }
@keyframes v2-urgent-pulse { 0%, 100% { opacity: .65; } 50% { opacity: 1; } }
@keyframes v2-urgent-fire {
  0%, 100% { transform: scaleY(1) translateY(0); opacity: .78; }
  50% { transform: scaleY(1.16) translateY(-4px); opacity: 1; }
}
@keyframes v2-coin-fly {
  0% { opacity: 0; transform: translate(var(--dx, 0px), 160px) scale(.65) rotate(0deg); }
  18% { opacity: 1; transform: translate(calc(var(--dx, 0px) * .8), 115px) scale(1.1) rotate(90deg); }
  85% { opacity: 1; transform: translate(calc(var(--dx, 0px) * .12), -36px) scale(.95) rotate(320deg); }
  100% { opacity: 0; transform: translate(0px, -68px) scale(.55) rotate(420deg); }
}
@keyframes v2-wallet-bump { 0%, 100% { transform: scale(1); } 45% { transform: scale(1.032); } }
@keyframes v2-fire-pulse { 0%, 100% { box-shadow: 0 0 0 1px rgba(255,168,46,.32), 0 0 22px rgba(255,122,45,.18); } 50% { box-shadow: 0 0 0 1px rgba(255,200,50,.65), 0 0 32px rgba(255,122,45,.36); } }
@keyframes v2-ember { 0% { transform: translateY(8px) scale(.6); opacity: 0; } 30% { opacity: .95; } 100% { transform: translateY(-28px) scale(.2); opacity: 0; } }
@keyframes v2-flame-lick { 0%, 100% { transform: scaleY(1) skewX(-3deg); opacity: .88; } 50% { transform: scaleY(1.24) skewX(4deg); opacity: 1; } }
@keyframes v2-ember-rise { 0% { transform: translateY(0) translateX(0) scale(.5); opacity: 0; } 25% { opacity: .85; } 100% { transform: translateY(-120px) translateX(var(--ex, 10px)) scale(.15); opacity: 0; } }
@keyframes v2-ice-flash { 0% { opacity: 0; } 18% { opacity: .95; } 100% { opacity: 0; } }
@keyframes v2-ice-shard { 0% { opacity: 0; transform: translate(0, 0) scale(.5) rotate(0deg); } 20% { opacity: 1; } 100% { opacity: 0; transform: translate(var(--ix, 0px), var(--iy, -36px)) scale(1.1) rotate(140deg); } }
@keyframes v2-zap-out { 0% { filter: brightness(2.2); border-color: rgba(167,139,250,.95); transform: scale(1.02); } 35% { filter: brightness(1.5); transform: translateX(-4px) scale(.98); } 65% { transform: translateX(3px) scale(.96); } 100% { filter: none; transform: scale(1); } }
@keyframes v2-bolt-sweep { 0% { transform: translateX(-110%) skewX(-18deg); opacity: 0; } 25% { opacity: .9; } 100% { transform: translateX(180%) skewX(-18deg); opacity: 0; } }
@keyframes v2-skip-whoosh { 0% { transform: translateX(0) scale(1); opacity: 1; } 45% { transform: translateX(-28px) scale(.97); opacity: .25; } 100% { transform: translateX(0) scale(1); opacity: 1; } }
@keyframes v2-champ-spin { 0% { transform: rotate(0deg); } 100% { transform: rotate(360deg); } }
@keyframes v2-champ-trophy { 0% { transform: scale(.35) rotate(-14deg); opacity: 0; } 55% { transform: scale(1.16) rotate(6deg); opacity: 1; } 78% { transform: scale(.96) rotate(-3deg); } 100% { transform: scale(1) rotate(0deg); opacity: 1; } }
@keyframes v2-champ-float { 0%, 100% { transform: translateY(0) scale(1); } 50% { transform: translateY(-7px) scale(1.04); } }
@keyframes v2-champ-ring { 0% { transform: scale(.75); opacity: .85; } 100% { transform: scale(1.85); opacity: 0; } }
@keyframes v2-champ-spark { 0% { transform: translateY(18px) scale(.4); opacity: 0; } 35% { opacity: 1; } 100% { transform: translateY(-70px) scale(1.1); opacity: 0; } }
.v2-champ-rays { background: repeating-conic-gradient(from 0deg, rgba(255,200,50,.22) 0deg 14deg, transparent 14deg 30deg); animation: v2-champ-spin 16s linear infinite; }
.v2-champ-trophy { animation: v2-champ-trophy .65s cubic-bezier(.22,1,.36,1) both, v2-champ-float 2.4s ease-in-out .7s infinite; }
.v2-champ-ring { animation: v2-champ-ring 1.8s cubic-bezier(.22,1,.36,1) infinite; }
.v2-champ-spark { animation: v2-champ-spark 1.8s ease-out infinite; }
.v2-pop { animation: v2-pop .26s ease-out; }
.v2-opt-in { animation: v2-opt-in .22s cubic-bezier(.22,1,.36,1) both; }
.v2-lock-in { animation: v2-lock-pulse .22s ease-out; border-color: rgba(255,200,50,.8) !important; background: rgba(255,200,50,.16) !important; box-shadow: 0 0 24px rgba(255,200,50,.28); }
.v2-shake { animation: v2-shake .34s ease-out; }
.v2-heart-crack { animation: v2-heart-crack .45s cubic-bezier(.22,1,.36,1); }
.v2-timer-thump { animation: v2-timer-thump .55s ease-out infinite; }
.v2-urgent-vignette {
  background: radial-gradient(ellipse at 50% 45%, transparent 38%, rgba(255,56,42,.38) 78%, rgba(255,36,36,.68) 100%);
  box-shadow: inset 0 0 42px rgba(255,56,42,.68), inset 0 0 95px rgba(255,98,32,.42);
  animation: v2-urgent-pulse .85s ease-in-out infinite;
}
.v2-urgent-vignette.v2-urgent-critical {
  background: radial-gradient(ellipse at 50% 45%, transparent 32%, rgba(255,42,42,.48) 74%, rgba(255,24,24,.82) 100%);
  box-shadow: inset 0 0 64px rgba(255,36,36,.88), inset 0 0 130px rgba(255,92,28,.58);
  animation: v2-urgent-pulse .48s ease-in-out infinite;
}
.v2-urgent-flame-floor {
  background: radial-gradient(ellipse 95% 58% at 50% 105%, rgba(255,48,32,.72), rgba(255,112,32,.36) 45%, transparent 74%);
  animation: v2-urgent-fire .6s ease-in-out infinite;
}
.v2-ice-vignette {
  background: radial-gradient(circle at 50% 45%, transparent 46%, rgba(56,217,255,.32) 100%);
  animation: v2-ice-flash 1.05s ease-out forwards;
}
.v2-flame-floor {
  background: radial-gradient(ellipse 85% 42% at 50% 105%, rgba(255,112,42,.34), rgba(255,184,46,.12) 45%, transparent 72%);
}
.v2-flame-lick { transform-origin: bottom center; animation: v2-flame-lick .65s ease-in-out infinite; }
.v2-ember-rise { animation: v2-ember-rise 2.2s ease-out infinite; }
.v2-ice-shard { animation: v2-ice-shard .9s cubic-bezier(.22,1,.36,1) both; }
.v2-ice-bar {
  background: linear-gradient(90deg, #38D9FF, #A5F3FC, #60A5FA) !important;
  box-shadow: 0 0 14px rgba(56,217,255,.65);
}
.v2-zap-out { animation: v2-zap-out .55s ease-out; }
.v2-bolt-flash::after {
  content: '';
  position: absolute;
  inset: 0;
  width: 45%;
  background: linear-gradient(90deg, transparent, rgba(255,220,90,.5), transparent);
  animation: v2-bolt-sweep .75s ease-out 1;
  pointer-events: none;
}
.v2-skip-whoosh { animation: v2-skip-whoosh .36s ease-out; }
.v2-coin-orb { animation: v2-coin-fly .72s cubic-bezier(.22,.85,.36,1) both; }
.v2-wallet-bump { animation: v2-wallet-bump .36s ease-out .38s; }
.v2-fire-aura { border-color: rgba(255,180,50,.45) !important; box-shadow: 0 0 24px rgba(255,140,40,.18); }
.v2-fire-blaze { animation: v2-fire-pulse 1.5s ease-in-out infinite; }
.v2-ember { animation: v2-ember 1.4s ease-out infinite; }
@media (prefers-reduced-motion: reduce) {
  .v2-pop, .v2-opt-in, .v2-lock-in, .v2-shake, .v2-heart-crack, .v2-timer-thump,
  .v2-urgent-vignette, .v2-ice-vignette, .v2-flame-lick, .v2-ember-rise, .v2-ice-shard,
  .v2-zap-out, .v2-bolt-flash::after, .v2-skip-whoosh,
  .v2-coin-orb, .v2-wallet-bump, .v2-fire-blaze, .v2-ember,
  .v2-voucher-ready, .v2-voucher-shimmer::after {
    animation: none !important;
  }
}
html[data-trivia-v2="1"] .v2-sheet-box {
  background:
    radial-gradient(320px 220px at 90% 0%, rgba(124,92,255,.28), transparent 62%),
    radial-gradient(280px 220px at 0% 100%, rgba(255,107,74,.14), transparent 60%),
    #0C0822 !important;
  border: 1px solid rgba(255,255,255,.12);
  box-shadow: 0 28px 80px rgba(0,0,0,.65);
}
html[data-trivia-v2="1"] h1,
html[data-trivia-v2="1"] h2,
html[data-trivia-v2="1"] h3,
html[data-trivia-v2="1"] h4,
html[data-trivia-v2="1"] .v2-font-disp,
html[data-trivia-v2="1"] .v2-sheet-title {
  font-family: 'Bricolage Grotesque', Inter, system-ui, sans-serif !important;
  letter-spacing: -0.02em;
}
html[data-trivia-v2="1"] .v2-sheet-title {
  font-size: 1.45rem;
  font-weight: 800;
}
html[data-trivia-v2="1"] .v2-kpi-num {
  font-family: 'Bricolage Grotesque', Inter, system-ui, sans-serif !important;
  font-weight: 800;
  letter-spacing: -0.02em;
}
html[data-trivia-v2="1"] .v2-sheet-box input:not([type="range"]),
html[data-trivia-v2="1"] .v2-sheet-box select,
html[data-trivia-v2="1"] .v2-sheet-box textarea {
  background: rgba(255,255,255,.06) !important;
  border: 1px solid rgba(255,255,255,.12);
  border-radius: 14px;
}
html[data-trivia-v2="1"] .v2-sheet-box select option {
  background: #0E0A28;
  color: #F7F5FF;
}
html[data-trivia-v2="1"] .v2-sheet-box .bg-white\/5,
html[data-trivia-v2="1"] .v2-sheet-box .bg-white\/10 {
  border-color: rgba(255,255,255,.10);
}
html[data-trivia-v2="1"] .v2-sheet-box .bg-amber-400 {
  background: linear-gradient(90deg,#FFC832,#FFA62E) !important;
  color: #140E2E !important;
}
html[data-trivia-v2="1"] .bg-slate-900\/95 {
  background: rgba(14, 10, 40, 0.96) !important;
  border-color: rgba(255,255,255,.14) !important;
}

/* ═══ LIGHT MODE (Aurora Porcelain) ═══ */
html[data-trivia-v2="1"][data-trivia-mode="light"] body {
  background-color: #F6F4FF;
  color: #140E2E;
}
html[data-trivia-v2="1"][data-trivia-mode="light"] .v2-root {
  background-color: #F6F4FF !important;
  color: #140E2E !important;
}
html[data-trivia-v2="1"][data-trivia-mode="light"] .v2-aurora {
  background:
    radial-gradient(460px 340px at 88% -4%, rgba(124,92,255,.14), transparent 64%),
    radial-gradient(380px 300px at -8% 42%, rgba(255,122,89,.10), transparent 62%),
    radial-gradient(360px 280px at 72% 102%, rgba(46,230,166,.10), transparent 64%);
}
html[data-trivia-v2="1"][data-trivia-mode="light"] .v2-glass {
  background: rgba(255,255,255,.88) !important;
  border-color: rgba(20,14,46,.10) !important;
  box-shadow: 0 6px 20px rgba(20,14,46,.055);
  color: #140E2E;
}
html[data-trivia-v2="1"][data-trivia-mode="light"] .v2-dock {
  background: rgba(255,255,255,.94) !important;
  border-color: rgba(20,14,46,.10) !important;
  box-shadow: 0 12px 32px rgba(20,14,46,.14) !important;
}
html[data-trivia-v2="1"][data-trivia-mode="light"] .v2-root .text-\[\#A69FC9\],
html[data-trivia-v2="1"][data-trivia-mode="light"] .v2-sheet-box .text-\[\#A69FC9\] {
  color: #5E5682 !important;
}
html[data-trivia-v2="1"][data-trivia-mode="light"] .v2-root .text-\[\#DDD7FA\],
html[data-trivia-v2="1"][data-trivia-mode="light"] .v2-root .text-\[\#CBC5E8\],
html[data-trivia-v2="1"][data-trivia-mode="light"] .v2-sheet-box .text-\[\#DDD7FA\],
html[data-trivia-v2="1"][data-trivia-mode="light"] .v2-sheet-box .text-\[\#CBC5E8\] {
  color: #2C2350 !important;
}
html[data-trivia-v2="1"][data-trivia-mode="light"] .v2-root .text-\[\#2EE6A6\],
html[data-trivia-v2="1"][data-trivia-mode="light"] .v2-sheet-box .text-\[\#2EE6A6\] {
  color: #059669 !important;
}
html[data-trivia-v2="1"][data-trivia-mode="light"] .v2-root .text-\[\#FFC832\],
html[data-trivia-v2="1"][data-trivia-mode="light"] .v2-sheet-box .text-\[\#FFC832\] {
  color: #B45309 !important;
}
html[data-trivia-v2="1"][data-trivia-mode="light"] .v2-root .text-white,
html[data-trivia-v2="1"][data-trivia-mode="light"] .v2-sheet-box .text-white {
  color: #140E2E !important;
}
html[data-trivia-v2="1"][data-trivia-mode="light"] .v2-root .text-white\/85,
html[data-trivia-v2="1"][data-trivia-mode="light"] .v2-root .text-white\/80,
html[data-trivia-v2="1"][data-trivia-mode="light"] .v2-root .text-white\/75,
html[data-trivia-v2="1"][data-trivia-mode="light"] .v2-root .text-white\/70,
html[data-trivia-v2="1"][data-trivia-mode="light"] .v2-sheet-box .text-white\/85,
html[data-trivia-v2="1"][data-trivia-mode="light"] .v2-sheet-box .text-white\/80,
html[data-trivia-v2="1"][data-trivia-mode="light"] .v2-sheet-box .text-white\/75,
html[data-trivia-v2="1"][data-trivia-mode="light"] .v2-sheet-box .text-white\/70 {
  color: rgba(20,14,46,.82) !important;
}
html[data-trivia-v2="1"][data-trivia-mode="light"] .v2-root .text-white\/65,
html[data-trivia-v2="1"][data-trivia-mode="light"] .v2-root .text-white\/60,
html[data-trivia-v2="1"][data-trivia-mode="light"] .v2-root .text-white\/55,
html[data-trivia-v2="1"][data-trivia-mode="light"] .v2-root .text-white\/50,
html[data-trivia-v2="1"][data-trivia-mode="light"] .v2-root .text-white\/45,
html[data-trivia-v2="1"][data-trivia-mode="light"] .v2-root .text-white\/40,
html[data-trivia-v2="1"][data-trivia-mode="light"] .v2-sheet-box .text-white\/65,
html[data-trivia-v2="1"][data-trivia-mode="light"] .v2-sheet-box .text-white\/60,
html[data-trivia-v2="1"][data-trivia-mode="light"] .v2-sheet-box .text-white\/55,
html[data-trivia-v2="1"][data-trivia-mode="light"] .v2-sheet-box .text-white\/50,
html[data-trivia-v2="1"][data-trivia-mode="light"] .v2-sheet-box .text-white\/45,
html[data-trivia-v2="1"][data-trivia-mode="light"] .v2-sheet-box .text-white\/40 {
  color: rgba(20,14,46,.56) !important;
}
html[data-trivia-v2="1"][data-trivia-mode="light"] .v2-root .bg-white\/10,
html[data-trivia-v2="1"][data-trivia-mode="light"] .v2-root .bg-white\/15,
html[data-trivia-v2="1"][data-trivia-mode="light"] .v2-root .bg-white\/5,
html[data-trivia-v2="1"][data-trivia-mode="light"] .v2-root .bg-white\/\[0\.04\],
html[data-trivia-v2="1"][data-trivia-mode="light"] .v2-root .bg-white\/\[0\.06\],
html[data-trivia-v2="1"][data-trivia-mode="light"] .v2-root .bg-black\/25,
html[data-trivia-v2="1"][data-trivia-mode="light"] .v2-sheet-box .bg-white\/10,
html[data-trivia-v2="1"][data-trivia-mode="light"] .v2-sheet-box .bg-white\/5,
html[data-trivia-v2="1"][data-trivia-mode="light"] .v2-sheet-box .bg-white\/\[0\.06\] {
  background-color: rgba(20,14,46,.06) !important;
}
html[data-trivia-v2="1"][data-trivia-mode="light"] .v2-root .border-white\/10,
html[data-trivia-v2="1"][data-trivia-mode="light"] .v2-sheet-box .border-white\/10 {
  border-color: rgba(20,14,46,.10) !important;
}
html[data-trivia-v2="1"][data-trivia-mode="light"] .v2-sheet-box {
  background:
    radial-gradient(320px 220px at 90% 0%, rgba(124,92,255,.10), transparent 62%),
    radial-gradient(280px 220px at 0% 100%, rgba(255,107,74,.07), transparent 60%),
    #FFFFFF !important;
  color: #140E2E !important;
  border-color: rgba(20,14,46,.10) !important;
  box-shadow: 0 24px 64px rgba(20,14,46,.18) !important;
}
html[data-trivia-v2="1"][data-trivia-mode="light"] .v2-sheet-box input:not([type="range"]),
html[data-trivia-v2="1"][data-trivia-mode="light"] .v2-sheet-box select,
html[data-trivia-v2="1"][data-trivia-mode="light"] .v2-sheet-box textarea {
  background: rgba(20,14,46,.045) !important;
  border-color: rgba(20,14,46,.14) !important;
  color: #140E2E !important;
}
html[data-trivia-v2="1"][data-trivia-mode="light"] .v2-sheet-box select option {
  background: #FFFFFF;
  color: #140E2E;
}
html[data-trivia-v2="1"][data-trivia-mode="light"] .bg-slate-900\/95 {
  background: rgba(255,255,255,.98) !important;
  color: #140E2E !important;
  border-color: rgba(20,14,46,.12) !important;
}
html[data-trivia-v2="1"][data-trivia-mode="light"] .bg-slate-900\/95 .text-white\/90,
html[data-trivia-v2="1"][data-trivia-mode="light"] .bg-slate-900\/95 .text-white\/80,
html[data-trivia-v2="1"][data-trivia-mode="light"] .bg-slate-900\/95 .text-white {
  color: #140E2E !important;
}
html[data-trivia-v2="1"][data-trivia-mode="light"] .bg-slate-900\/95 .text-white\/50,
html[data-trivia-v2="1"][data-trivia-mode="light"] .bg-slate-900\/95 .text-white\/40 {
  color: rgba(20,14,46,.55) !important;
}
html[data-trivia-v2="1"][data-trivia-mode="light"] .v2-voucher,
html[data-trivia-v2="1"][data-trivia-mode="light"] .v2-voucher * {
  color: #140E2E !important;
}
html[data-trivia-v2="1"][data-trivia-mode="light"] .v2-ann-card {
  color: #F7F5FF !important;
}
html[data-trivia-v2="1"][data-trivia-mode="light"] .v2-ann-card h3,
html[data-trivia-v2="1"][data-trivia-mode="light"] .v2-ann-card p,
html[data-trivia-v2="1"][data-trivia-mode="light"] .v2-ann-card strong,
html[data-trivia-v2="1"][data-trivia-mode="light"] .v2-ann-card u,
html[data-trivia-v2="1"][data-trivia-mode="light"] .v2-ann-card em {
  color: #F7F5FF !important;
}
html[data-trivia-v2="1"][data-trivia-mode="light"] .v2-ann-card .text-white\/85 {
  color: rgba(247,245,255,.88) !important;
}
html[data-trivia-v2="1"][data-trivia-mode="light"] .v2-ann-card .text-white\/50 {
  color: rgba(247,245,255,.65) !important;
}
html[data-trivia-v2="1"][data-trivia-mode="light"] .v2-ann-card,
html[data-trivia-v2="1"][data-trivia-mode="light"] .v2-ann-card h2,
html[data-trivia-v2="1"][data-trivia-mode="light"] .v2-ann-card p,
html[data-trivia-v2="1"][data-trivia-mode="light"] .v2-ann-card strong,
html[data-trivia-v2="1"][data-trivia-mode="light"] .v2-ann-card u,
html[data-trivia-v2="1"][data-trivia-mode="light"] .v2-ann-card em {
  color: #F7F5FF !important;
}
`;

function QuestionReviewToggle({
  text,
  options,
  correctIndex,
  picked,
}: {
  text: string;
  options: { text: string; removed?: boolean }[];
  correctIndex: number;
  picked: number | null;
}) {
  const [open, setOpen] = useState(false);
  return (
    <div className="mt-3">
      <button
        type="button"
        onClick={() => { tap(8); setOpen(v => !v); }}
        className="w-full px-3.5 py-2.5 rounded-[16px] v2-glass flex items-center justify-between text-xs font-bold text-[#DDD7FA] hover:bg-white/10 active:scale-[.99] transition"
      >
        <span>{open ? 'Hide question & options' : 'View question & options'}</span>
        <ChevronDown className={`w-4 h-4 text-[#A69FC9] transition-transform duration-200 ${open ? 'rotate-180' : ''}`} />
      </button>
      {open && (
        <div className="mt-2 p-3.5 rounded-[18px] v2-glass text-left v2-pop">
          <div className="text-sm font-bold leading-snug text-white mb-2.5">{text}</div>
          <div className="grid gap-1.5">
            {options.map((o, i) => {
              const isCorrect = i === correctIndex;
              const isWrongPick = picked === i && !isCorrect;
              const cls = isCorrect
                ? 'bg-[#2EE6A6]/15 border-[#2EE6A6]/50 text-[#2EE6A6]'
                : isWrongPick
                  ? 'bg-[#FF6B6B]/15 border-[#FF6B6B]/50 text-[#FF6B6B]'
                  : 'bg-white/[0.04] border-white/10 text-[#CBC5E8]';
              return (
                <div key={i} className={`px-3 py-2 rounded-xl border text-xs font-semibold flex items-center gap-2.5 ${cls} ${o.removed ? 'opacity-40' : ''}`}>
                  <span className="w-5 h-5 shrink-0 rounded-md bg-black/25 grid place-items-center text-[10px] font-extrabold">{LETTERS[i]}</span>
                  <span className="flex-1">{o.removed ? '—' : o.text}</span>
                  {isCorrect && <span className="shrink-0 font-extrabold">✓</span>}
                  {isWrongPick && <span className="shrink-0 font-extrabold">✕</span>}
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

export default function V2View(P: ViewProps) {
  const {
    token, reportQuestion, shareMilestoneForLifeline, ackPaidAlert, saveRun,
    user, run, runOver, q, result, picked, left, busy, btnRef, setPanel, openLeaders, openAskFriend, openDaily,
    shareRun, signOut, start, answer, lifeline, next, checkpointChoice, setRun, setRunOver, setResult, flash,
    colorMode, toggleColorMode, setTheme
  } = P;

  const [previewLanding, setPreviewLanding] = useState(false);
  const [trialOpen, setTrialOpen] = useState(false);
  const [saveLeft, setSaveLeft] = useState(0);
  const [saveDeclined, setSaveDeclined] = useState(false);
  const [dismissedNotify, setDismissedNotify] = useState(() => localStorage.getItem('3via_notify_prompt_dismissed') === '1');
  const confettiFor = useRef<typeof result>(null);
  const prevBestRef = useRef<number>(user?.bestLevel ?? 0);
  const calcReadyNaira = (c: number) => (c >= 2000 ? Math.floor(c / 1000) * 100 : 0);
  const prevNairaRef = useRef<number>(calcReadyNaira(user?.coins ?? 0));
  const [newBestHit, setNewBestHit] = useState(false);
  const [airtimeUnlocked, setAirtimeUnlocked] = useState(false);
  const [stageModal, setStageModal] = useState<number | null>(null);
  const [enjoyOpen, setEnjoyOpen] = useState(false);
  const sessionCorrectRef = useRef(0);
  const [awayMsg, setAwayMsg] = useState<string | null>(null);
  const checkedAwayRef = useRef(false);
  const [lockingIdx, setLockingIdx] = useState<number | null>(null);
  const [coinBurst, setCoinBurst] = useState<{ id: number; earned: number } | null>(null);
  const lastBeatRef = useRef<number>(-1);
  const [fxFreeze, setFxFreeze] = useState<number | null>(null);
  const [fxFifty, setFxFifty] = useState<number | null>(null);
  const [fxSkip, setFxSkip] = useState<number | null>(null);

  const triggerLifeline = (kind: 'fifty' | 'freeze' | 'skip') => {
    tap(14);
    stopReading();
    if (kind === 'freeze') {
      playIceFreeze();
      speakHost('freeze');
      setFxFreeze(Date.now());
      setTimeout(() => setFxFreeze(null), 1100);
    } else if (kind === 'fifty') {
      playZap();
      speakHost('fifty');
      setFxFifty(Date.now());
      setTimeout(() => setFxFifty(null), 750);
    } else if (kind === 'skip') {
      playWhoosh();
      speakHost('skip');
      setFxSkip(Date.now());
      setTimeout(() => setFxSkip(null), 400);
    }
    lifeline(kind);
  };

  useEffect(() => {
    if (!user || checkedAwayRef.current) return;
    checkedAwayRef.current = true;
    try {
      const prevCoins = parseInt(localStorage.getItem('3via_last_coins') || '-1', 10);
      const prevHearts = parseInt(localStorage.getItem('3via_last_hearts') || '-1', 10);
      const curHearts = user.hearts ?? 5;
      const maxH = user.maxHearts ?? 5;
      if (prevCoins >= 0 && user.coins > prevCoins) {
        setAwayMsg(`🎉 +${(user.coins - prevCoins).toLocaleString()} ${isNigeria(user.countryCode) ? 'coins' : 'points'} landed while you were away!`);
      } else if (prevHearts >= 0 && prevHearts < maxH && curHearts >= maxH) {
        setAwayMsg('❤️ Your hearts are full again — ready to climb!');
      }
    } catch { /* ignore */ }
  }, [user]);

  useEffect(() => {
    if (!user) return;
    try {
      localStorage.setItem('3via_last_coins', String(user.coins));
      localStorage.setItem('3via_last_hearts', String(user.hearts ?? 5));
    } catch { /* ignore */ }
  }, [user?.coins, user?.hearts, user]);
  useEffect(() => {
    document.documentElement.dataset.triviaV2 = '1';
    document.documentElement.dataset.triviaMode = colorMode;
    return () => {
      delete document.documentElement.dataset.triviaV2;
      delete document.documentElement.dataset.triviaMode;
    };
  }, [colorMode]);

  useEffect(() => {
    if (!result && user) {
      prevBestRef.current = user.bestLevel;
      prevNairaRef.current = calcReadyNaira(user.coins);
      setNewBestHit(false);
      setAirtimeUnlocked(false);
      setLockingIdx(null);
    }
  }, [result, user, q?.id, q?.text]);

  // Auto-read question aloud when enabled in Settings
  useEffect(() => {
    if (!q || result || run?.checkpoint || !P.readAloudOn) { stopReading(); return; }
    speakTextAloud(q.text);
    return () => stopReading();
  }, [q?.id, q?.text, result, P.readAloudOn, run?.checkpoint]);

  useEffect(() => {
    if (!q || !run || result || run.paused || run.checkpoint || left <= 0 || left > 5) {
      lastBeatRef.current = -1;
      return;
    }
    if (lastBeatRef.current !== left) {
      lastBeatRef.current = left;
      playHeartbeat(6 - left);
      if (left === 5) speakHost('five_sec');
    }
  }, [q, run, result, left]);

  useEffect(() => {
    if (!result || confettiFor.current === result) return;
    confettiFor.current = result;
    setLockingIdx(null);
    if (result.correct) {
      const ngUser = isNigeria(result.state.user.countryCode);
      const hitBest = (result.state.user.bestLevel > prevBestRef.current) && prevBestRef.current > 0;
      const newReady = calcReadyNaira(result.state.user.coins);
      const hitNaira = ngUser && newReady > prevNairaRef.current;
      setNewBestHit(hitBest);
      setAirtimeUnlocked(hitNaira);
      setCoinBurst({ id: Date.now(), earned: result.earned });
      const clearedStage = run && (run.level % 5 === 0 || result.champion) ? stageOf(run.level) : null;
      if (clearedStage) {
        const meta = stageMeta(clearedStage);
        setStageModal(clearedStage);
        play('win');
        speakHost(clearedStage === 3 ? 'champion' : 'stage_clear');
        const colors = ['#FFC832', '#2EE6A6', '#7C5CFF', '#FF7A59', '#FFFFFF'];
        confetti({ particleCount: meta.grand ? 150 : 95, spread: meta.grand ? 120 : 85, origin: { y: 0.6 }, colors });
        window.setTimeout(() => confetti({ particleCount: meta.grand ? 95 : 55, angle: 60, spread: 75, origin: { x: 0.1, y: 0.65 }, colors }), 240);
        if (meta.grand) {
          window.setTimeout(() => confetti({ particleCount: 95, angle: 120, spread: 75, origin: { x: 0.9, y: 0.65 }, colors }), 500);
        }
        navigator.vibrate?.(meta.grand ? [40, 30, 50, 30, 90] : [30, 30, 60]);
      } else {
        playComboCorrect(result.combo ?? 1);
        if (hitNaira) speakHost('airtime_ready');
        else if (hitBest) speakHost('new_best');
        else speakPraise(result.combo ?? 1, run?.level ?? 1);
        confetti({ particleCount: hitBest || hitNaira ? 160 : 55, spread: hitBest ? 110 : 65, origin: { y: 0.7 }, colors: ['#FFC832', '#2EE6A6', '#7C5CFF', '#FF7A59'] });
        navigator.vibrate?.(hitBest || hitNaira ? [30, 30, 50] : 30);
        sessionCorrectRef.current += 1;
        if (sessionCorrectRef.current === 4 && shouldShowEnjoyingModal()) {
          window.setTimeout(() => setEnjoyOpen(true), 650);
        }
      }
    } else {
      speakHost(result.timedOut ? 'times_up' : 'so_close');
      navigator.vibrate?.([60, 40, 60]);
      setSaveDeclined(false);
      if (result.canSaveRun && (user?.coins ?? 0) >= 50) setSaveLeft(6);
      else setSaveLeft(0);
    }
  }, [result, user?.coins]);

  useEffect(() => {
    if (!coinBurst) return;
    const t = setTimeout(() => setCoinBurst(null), 1000);
    return () => clearTimeout(t);
  }, [coinBurst]);

  useEffect(() => {
    if (saveLeft <= 0) return;
    const t = setInterval(() => setSaveLeft(s => Math.max(0, s - 1)), 1000);
    return () => clearInterval(t);
  }, [saveLeft]);

  const ng = isNigeria(user?.countryCode);
  const country = getCountry(user?.countryCode);
  const unitFull = ng ? 'coins' : 'points';
  const coins = user?.coins ?? 0;
  const readyNaira = calcReadyNaira(coins);
  const nextNaira = readyNaira > 0 ? readyNaira + 100 : 200;
  const remCoins = coins % 1000;
  const coinsToNext = readyNaira > 0 ? 1000 - remCoins : Math.max(0, 2000 - coins);
  const pctToNext = readyNaira > 0
    ? Math.min(100, Math.round((remCoins / 1000) * 100))
    : Math.min(100, Math.round((coins / 2000) * 100));
  const nextStartLevel = user ? ((user.bestLevel >= 15 ? 15 : user.bestLevel >= 10 ? 10 : user.bestLevel >= 5 ? 5 : 0) + 1) : 1;

  const showLanding = !user || previewLanding;
  const isUrgent = !showLanding && !!user && !!q && !!run && !result && !run.paused && !run.checkpoint && left > 0 && left <= 10;
  const isCritical = isUrgent && left <= 5;
  const activeCombo = result?.correct ? (result.combo ?? 1) : (run?.combo ?? 0);

  return (
    <div className="v2-root relative min-h-screen bg-[#09061A] text-[#F7F5FF] font-sans overflow-x-hidden">
      <style>{CSS}</style>
      <div className={`pointer-events-none fixed inset-0 v2-aurora ${q ? 'opacity-65' : 'opacity-100'}`} />
      {isUrgent && (
        <>
          <div className={`pointer-events-none fixed inset-0 z-30 v2-urgent-vignette ${isCritical ? 'v2-urgent-critical' : ''}`} />
          <div className="pointer-events-none fixed inset-x-0 bottom-0 h-44 z-20 v2-urgent-flame-floor overflow-hidden">
            {[8, 18, 29, 41, 52, 64, 76, 87, 94].map((leftPct, i) => (
              <span
                key={i}
                className="v2-ember-rise absolute bottom-0 w-2 h-2 rounded-full"
                style={{
                  left: `${leftPct}%`,
                  background: i % 2 === 0 ? '#FF4D3A' : '#FF9F38',
                  boxShadow: '0 0 12px rgba(255,68,42,.95)',
                  animationDuration: isCritical ? '1.15s' : '1.65s',
                  animationDelay: `${i * 0.19}s`,
                  ['--ex' as any]: `${(i % 2 === 0 ? 1 : -1) * 18}px`,
                }}
              />
            ))}
          </div>
        </>
      )}
      {fxFreeze && <div key={fxFreeze} className="pointer-events-none fixed inset-0 z-20 v2-ice-vignette" />}
      {!showLanding && !!q && !!run && activeCombo >= 5 && (
        <div className="pointer-events-none fixed inset-x-0 bottom-0 h-44 z-0 v2-flame-floor overflow-hidden">
          {[12, 26, 42, 58, 74, 88].map((leftPct, i) => (
            <span
              key={i}
              className="v2-ember-rise absolute bottom-0 w-1.5 h-1.5 rounded-full"
              style={{
                left: `${leftPct}%`,
                background: i % 2 === 0 ? '#FFC832' : '#FF7A59',
                boxShadow: '0 0 8px rgba(255,168,46,.85)',
                animationDelay: `${i * 0.36}s`,
                ['--ex' as any]: `${(i % 2 === 0 ? 1 : -1) * 14}px`,
              }}
            />
          ))}
        </div>
      )}

      <div className="relative z-10 max-w-md mx-auto px-5 pb-12 min-h-screen flex flex-col">
        {P.toast && (
          <div className="fixed top-4 left-1/2 -translate-x-1/2 z-[80] max-w-[92vw] px-4 py-2.5 rounded-2xl bg-[#140E2E]/95 border border-[#FFC832]/40 text-xs font-extrabold text-[#FFD966] shadow-xl backdrop-blur-md text-center">
            {P.toast}
          </div>
        )}
        {/* Header */}
        <header className="flex items-center justify-between py-4">
          <div className="flex items-center gap-2">
            <a href="/trivia/" className="v2-font-disp text-2xl font-extrabold tracking-tight">
              3<span className="bg-gradient-to-r from-[#FFC832] to-[#FF7A59] bg-clip-text text-transparent">VIA</span><span className="opacity-95">-GO</span>
            </a>
          </div>

          {showLanding ? (
            <div className="flex items-center gap-2">
              {previewLanding && (
                <button onClick={() => setPreviewLanding(false)} className="px-3 py-1.5 rounded-full v2-glass text-xs font-bold text-[#FFC832]">← Back to Home</button>
              )}
              <button
                type="button"
                onClick={() => { tap(8); toggleColorMode(); }}
                aria-label={colorMode === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
                title={colorMode === 'dark' ? 'Light mode' : 'Dark mode'}
                className="w-8 h-8 rounded-full v2-glass grid place-items-center text-[#DDD7FA] active:scale-95 transition"
              >
                {colorMode === 'dark' ? <Sun className="w-4 h-4 text-[#FFC832]" /> : <Moon className="w-4 h-4 text-[#7C5CFF]" />}
              </button>
              <span className="px-3 py-1.5 rounded-full v2-glass text-[11px] font-bold text-[#DDD7FA]">⚡ Live Trivia</span>
            </div>
          ) : user && (
            <div className="flex items-center gap-1.5">
              <div data-tour="menu" className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => { tap(8); toggleColorMode(); }}
                  aria-label={colorMode === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
                  title={colorMode === 'dark' ? 'Light mode' : 'Dark mode'}
                  className="w-8 h-8 rounded-full v2-glass grid place-items-center text-[#DDD7FA] active:scale-95 transition"
                >
                  {colorMode === 'dark' ? <Sun className="w-4 h-4 text-[#FFC832]" /> : <Moon className="w-4 h-4 text-[#7C5CFF]" />}
                </button>
              </div>
              <button data-tour="hearts" onClick={() => setPanel('hearts')} className="px-2.5 py-1.5 rounded-full v2-glass text-xs font-bold text-[#DDD7FA] active:scale-95 transition">
                <span className="inline-flex items-center gap-1.5"><Flame className="w-3.5 h-3.5 text-[#FFC832]" />{user.streak}d · <Heart className="w-3.5 h-3.5 text-[#FF6B6B]" />{user.hearts ?? 5}/{user.maxHearts ?? 5}</span>
              </button>
              <NotificationBell
                token={token}
                user={user}
                onOpenFriends={() => setPanel('friends')}
                onOpenHistory={() => setPanel('history')}
                onUser={P.setUser}
                ackPaidAlert={ackPaidAlert}
                flash={flash}
                className="v2-glass"
              />
              <AvatarMenu user={user} onOpen={p => setPanel(p)} onSignOut={signOut} />
            </div>
          )}
        </header>

        {/* 01 · LANDING */}
        {showLanding && (
          <section className="pt-2 v2-pop">
            <h1 className="v2-font-disp text-[42px] font-extrabold leading-[1.03] tracking-tight">
              Think fast.<br />
              <span className="bg-gradient-to-r from-[#FFC832] to-[#FF7A59] bg-clip-text text-transparent">Win airtime.</span>
            </h1>
            <p className="mt-3 text-sm text-[#A69FC9] leading-relaxed">
              Answer questions, earn coins, and swap them for real airtime. 1,000 coins = ₦100.
            </p>

            {!trialOpen ? (
              <>
                <div
                  onClick={() => setTrialOpen(true)}
                  className="mt-5 p-4 rounded-[22px] border border-[#7C5CFF]/40 bg-gradient-to-br from-[#7C5CFF]/20 to-white/[0.04] backdrop-blur-md -rotate-1 cursor-pointer active:scale-[.99] transition"
                >
                  <div className="flex justify-between text-[11px] font-bold uppercase tracking-wider text-[#FFC832] mb-2">
                    <span>🍲 Food & Drinks</span>
                    <span>Try 1 →</span>
                  </div>
                  <div className="v2-font-disp text-[17px] font-bold leading-snug mb-3">
                    What dried flower is used to brew Zobo?
                  </div>
                  <div className="grid grid-cols-2 gap-2 text-xs font-bold">
                    <div className="px-3 py-2.5 rounded-xl bg-[#09061A]/60 border border-white/10 text-[#CBC5E8]">Jasmine</div>
                    <div className="px-3 py-2.5 rounded-xl bg-[#2EE6A6]/15 border border-[#2EE6A6] text-[#2EE6A6]">Hibiscus ✓</div>
                    <div className="px-3 py-2.5 rounded-xl bg-[#09061A]/60 border border-white/10 text-[#CBC5E8]">Lavender</div>
                    <div className="px-3 py-2.5 rounded-xl bg-[#09061A]/60 border border-white/10 text-[#CBC5E8]">Chamomile</div>
                  </div>
                </div>

                <button onClick={() => setTrialOpen(true)} className="mt-5 w-full min-h-[56px] rounded-[18px] v2-btn-gold font-extrabold text-base active:scale-95 transition">
                  ▶ Try 3 free questions
                </button>
              </>
            ) : (
              <GuestTrialCard onFinish={() => undefined} />
            )}

            {!user && (
              <div className="mt-3 v2-glass rounded-[18px] p-3 flex justify-center">
                <div ref={btnRef} />
              </div>
            )}

            <RecentPayoutsFeed />
            <p className="mt-4 text-xs text-[#A69FC9] font-medium">
              19 categories · 6,000+ verified questions ·{' '}
              <a href="/trivia-terms.html" target="_blank" rel="noopener noreferrer" className="underline hover:text-white">Terms</a>
            </p>
          </section>
        )}

        {/* RUN OVER RECAP */}
        {!showLanding && user && !q && runOver && (
          <section className="flex-1 flex flex-col pt-2 v2-pop">
            <RunRecap
              run={runOver}
              user={user}
              champion={runOver.status === 'won'}
              onPlayAgain={() => { setRunOver(null); start(); }}
              onShare={shareRun}
              onMenu={() => setRunOver(null)}
              busy={busy}
              neo
            />
          </section>
        )}

        {/* 02 · HOME */}
        {!showLanding && user && !q && !runOver && (
          <section className="flex-1 flex flex-col pb-24 v2-pop">
            {!P.notifyOn && !dismissedNotify && (
              <div className="mb-3 rounded-2xl border border-[#FFC832]/35 bg-[#FFC832]/10 p-3.5 text-left">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="text-xs font-extrabold text-[#FFC832]">🔔 Turn on Rank & Streak Alerts?</div>
                    <p className="mt-0.5 text-[11px] text-white/75">{ng ? 'Get notified when someone overtakes your spot or weekly prizes drop.' : 'Get notified when someone overtakes your spot or sends a duel.'}</p>
                  </div>
                  <button onClick={() => { localStorage.setItem('3via_notify_prompt_dismissed', '1'); setDismissedNotify(true); }} className="text-white/40 text-xs px-1">✕</button>
                </div>
                <div className="mt-2.5 flex gap-2">
                  <button onClick={() => { void P.handleToggleNotify(); setDismissedNotify(true); }} className="flex-1 min-h-[36px] rounded-xl bg-[#FFC832] text-[#140E2E] font-extrabold text-xs">Turn On</button>
                  <button onClick={() => { localStorage.setItem('3via_notify_prompt_dismissed', '1'); setDismissedNotify(true); }} className="px-3 min-h-[36px] rounded-xl bg-white/10 text-white/70 font-bold text-xs">Not now</button>
                </div>
              </div>
            )}

            <LivePulseBar />
            <AnnouncementsBanner token={token} user={user} flash={flash} />
            {token && ng && <WeeklyPrizeBanner token={token} user={user} />}
            {ng && user.paidAlerts && user.paidAlerts.length > 0 && (
              <div className="mb-3 grid gap-2">
                {user.paidAlerts.map(a => (
                  <div key={a.id} className="v2-pop rounded-2xl border border-[#2EE6A6]/40 bg-[#2EE6A6]/15 p-4">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="text-sm font-extrabold text-[#2EE6A6]">🎉 Airtime Paid!</div>
                        <p className="mt-0.5 text-xs text-white/85">Your <b>₦{a.naira.toLocaleString()} {a.network}</b> reward has been sent.</p>
                      </div>
                      <button onClick={() => ackPaidAlert(a.id)} className="text-white/50 text-xs px-1">✕</button>
                    </div>
                    <button onClick={() => ackPaidAlert(a.id, { naira: a.naira, network: a.network })} className="mt-3 w-full min-h-[42px] rounded-xl v2-btn-gold font-extrabold text-xs">
                      📤 Share Your Win Card
                    </button>
                  </div>
                ))}
              </div>
            )}

            {awayMsg && (
              <div className="mb-3 v2-pop rounded-2xl border border-[#2EE6A6]/30 bg-[#2EE6A6]/10 px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs font-bold text-[#2EE6A6]">
                <span>{awayMsg}</span>
                <button onClick={() => setAwayMsg(null)} aria-label="Dismiss" className="text-white/50 hover:text-white px-1">✕</button>
              </div>
            )}
            <div className="flex items-center justify-between gap-2 mb-1.5 flex-wrap">
              <span className="text-xs font-semibold text-[#A69FC9]">{timeGreeting(user.name.split(' ')[0], user.streak, user.totalCorrect)}</span>
              <div className="flex items-center gap-1.5">
                {user.rank && <span className="px-2 py-0.5 rounded-full bg-[#FFC832]/15 text-[#FFC832] text-[11px] font-bold"><span className="mr-1 text-[9px] leading-none">{user.rank.badge}</span>{user.rank.title}</span>}
                {ng ? (
                  <button onClick={() => setPanel('state')} className="px-2 py-0.5 rounded-full v2-glass text-[11px] font-bold text-[#DDD7FA] hover:bg-white/10">🇳🇬 {user.state || 'Pick State'}</button>
                ) : (
                  <button onClick={() => P.openPrefs('country')} className="px-2 py-0.5 rounded-full v2-glass text-[11px] font-bold text-[#DDD7FA] hover:bg-white/10">{country.flag} {country.name}</button>
                )}
              </div>
            </div>
            <h1 className="v2-font-disp text-[30px] font-extrabold leading-[1.1] tracking-tight">
              {ng ? `You’re ${coinsToNext.toLocaleString()} coins from ₦${nextNaira.toLocaleString()}.` : `Ready to climb, ${user.name.split(' ')[0]}?`}
            </h1>

            {/* Luminous Recharge Card Voucher (NG) or Aurora Points Card (Global) */}
            {ng ? (
              <button data-tour="voucher" onClick={() => { tap(12); setPanel('redeem'); }} className={`mt-4 w-full text-left p-5 rounded-[24px] v2-voucher v2-voucher-shimmer ${readyNaira > 0 ? 'v2-voucher-ready' : ''} active:scale-[.99] transition relative overflow-hidden`}>
                <Smartphone className="pointer-events-none absolute -right-4 -bottom-5 w-28 h-28 text-[#140E2E] opacity-[0.05] -rotate-12" strokeWidth={1.4} />
                <div className="relative z-10 flex justify-between items-center text-xs font-extrabold opacity-85">
                  <span className="inline-flex items-center gap-1.5"><Smartphone className="w-3.5 h-3.5" />{readyNaira > 0 ? 'Airtime ready' : 'Next airtime reward'}</span>
                  <span>{readyNaira > 0 ? 'Redeem →' : `${pctToNext}%`}</span>
                </div>
                <div className="v2-font-disp text-[44px] font-extrabold leading-none tracking-tight my-2">
                  ₦{(readyNaira > 0 ? readyNaira : 200).toLocaleString()}
                </div>
                {readyNaira === 0 && (
                  <div className="h-2 rounded-full bg-[#140E2E]/15 overflow-hidden mb-3">
                    <div className="h-full bg-[#140E2E] rounded-full" style={{ width: `${pctToNext}%` }} />
                  </div>
                )}
                <div className="border-t-2 border-dashed border-[#140E2E]/25 pt-2.5 flex justify-between items-center text-xs font-bold">
                  <span className="inline-flex items-center gap-1"><GoldCoin className="w-3.5 h-3.5" /><AnimatedNumber value={coins} /> coins</span>
                  <span>1,000 = ₦100 · Min ₦200</span>
                </div>
              </button>
            ) : (
              <button data-tour="voucher" onClick={() => { tap(12); openLeaders(); }} className="mt-4 w-full text-left p-5 rounded-[24px] v2-voucher v2-voucher-shimmer active:scale-[.99] transition relative overflow-hidden">
                <Trophy className="pointer-events-none absolute -right-4 -bottom-5 w-28 h-28 text-[#140E2E] opacity-[0.06] -rotate-12" strokeWidth={1.4} />
                <div className="relative z-10 flex justify-between items-center text-xs font-extrabold opacity-85">
                  <span className="inline-flex items-center gap-1.5">⭐ Your Score</span>
                  <span>Leaderboard →</span>
                </div>
                <div className="v2-font-disp text-[42px] font-extrabold leading-none tracking-tight my-2">
                  <AnimatedNumber value={coins} /> <span className="text-xl font-extrabold opacity-80">pts</span>
                </div>
                <div className="border-t-2 border-dashed border-[#140E2E]/25 pt-2.5 flex justify-between items-center text-xs font-bold">
                  <span>{country.flag} {country.name}</span>
                  <span>Best L{user.bestLevel} · {user.totalCorrect.toLocaleString()} right</span>
                </div>
              </button>
            )}

            {/* Stage Progress Card (5-question chunks) */}
            <div className="mt-3.5 p-4 rounded-[20px] v2-glass relative overflow-hidden">
              <Trophy className="pointer-events-none absolute -right-3 -bottom-3 w-20 h-20 text-white opacity-[0.04] -rotate-12" strokeWidth={1.4} />
              <div className="flex justify-between items-center text-sm mb-2.5">
                <span className="font-extrabold">Stage {stageOf(nextStartLevel)} · Q{stepInStage(nextStartLevel)} of 5</span>
                <span className="text-xs font-semibold text-[#A69FC9]">Best: L{user.bestLevel}</span>
              </div>
              <StagePills step={stepInStage(nextStartLevel)} />
            </div>

            <button data-tour="play" disabled={busy} onClick={() => { tap(15); start(); }} className="mt-3.5 w-full min-h-[58px] rounded-[18px] v2-btn-gold font-extrabold text-[17px] active:scale-95 transition disabled:opacity-50">
              {busy ? 'Loading…' : <span className="inline-flex items-center justify-center gap-2"><Play className="w-4 h-4 fill-current" />Play Stage {stageOf(nextStartLevel)} (L{nextStartLevel})</span>}
            </button>

            <div data-tour="modes" className="mt-3 grid gap-2.5">
              <button onClick={openDaily} className="w-full min-h-[60px] px-4 rounded-[20px] v2-glass relative overflow-hidden flex items-center justify-between text-left active:scale-[.99] transition">
                <Calendar className="pointer-events-none absolute -right-3 -bottom-3 w-16 h-16 text-white opacity-[0.04] -rotate-12" strokeWidth={1.4} />
                <span className="relative z-10 flex items-center gap-3">
                  <span className="w-9 h-9 rounded-xl bg-[#FFC832]/15 text-[#FFC832] grid place-items-center shrink-0"><Calendar className="w-4 h-4" /></span>
                  <span><span className="block font-bold text-sm">Daily challenge</span><span className="block text-xs text-[#A69FC9]">5 questions · {user.dailyStreak ?? 0}d streak</span></span>
                </span>
                <ChevronRight className="relative z-10 w-4 h-4 text-[#A69FC9]" />
              </button>

              <button onClick={() => setPanel('duel')} className="w-full min-h-[60px] px-4 rounded-[20px] v2-glass relative overflow-hidden flex items-center justify-between text-left active:scale-[.99] transition">
                <Swords className="pointer-events-none absolute -right-3 -bottom-3 w-16 h-16 text-white opacity-[0.04] -rotate-12" strokeWidth={1.4} />
                <span className="relative z-10 flex items-center gap-3">
                  <span className="w-9 h-9 rounded-xl bg-[#7C5CFF]/20 text-[#B8A6FF] grid place-items-center shrink-0"><Swords className="w-4 h-4" /></span>
                  <span><span className="block font-bold text-sm">Live 1v1 Duel</span><span className="inline-flex items-center gap-1 text-xs text-[#A69FC9]">{ng ? <>Friend or random · <GoldCoin className="w-3.5 h-3.5" />500 prize</> : <>Friend or random · ⭐ 500 pts</>}</span></span>
                </span>
                <ChevronRight className="relative z-10 w-4 h-4 text-[#A69FC9]" />
              </button>
            </div>

            <div className="mt-2.5 grid grid-cols-2 gap-2.5">
              <button onClick={() => setPanel('mastery')} className="p-3.5 rounded-[18px] v2-glass relative overflow-hidden text-left active:scale-[.99] transition">
                <Target className="pointer-events-none absolute -right-2.5 -bottom-2.5 w-16 h-16 text-white opacity-[0.04] -rotate-12" strokeWidth={1.4} />
                <div className="relative z-10 flex items-center gap-1.5 font-bold text-xs"><Target className="w-4 h-4 text-[#FFC832]" />Mastery</div>
                <div className="relative z-10 text-[11px] text-[#A69FC9] mt-0.5">19 categories</div>
              </button>
              <button onClick={() => setPanel('friends')} className="p-3.5 rounded-[18px] v2-glass relative overflow-hidden text-left active:scale-[.99] transition">
                <Users className="pointer-events-none absolute -right-2.5 -bottom-2.5 w-16 h-16 text-white opacity-[0.04] -rotate-12" strokeWidth={1.4} />
                <div className="relative z-10 flex items-center gap-1.5 font-bold text-xs"><Users className="w-4 h-4 text-[#2EE6A6]" />Friends</div>
                <div className="relative z-10 text-[11px] text-[#A69FC9] mt-0.5">Play & duel</div>
              </button>
            </div>

            <PwaInstallBanner />

            <div className="mt-3 rounded-[22px] v2-glass p-4 text-left border-[#7C5CFF]/25">
              <div className="text-xs font-extrabold text-[#FFC832]">💜 Enjoying 3VIA-GO so far?</div>
              <p className="mt-1 text-xs text-[#A69FC9] leading-relaxed">
                Share 3VIA-GO with friends & family — you both earn <b className="text-[#FFC832] inline-flex items-center gap-0.5">{ng ? <><GoldCoin className="w-3.5 h-3.5" />100 coins</> : '⭐ 100 points'}</b> when they play.
              </p>
              {!user.appRating && (
                <div className="mt-2.5 flex items-center justify-between rounded-xl bg-black/25 px-3 py-2">
                  <span className="text-[11px] text-[#DDD7FA] font-semibold">Rate 3VIA-GO:</span>
                  <div className="flex gap-1">
                    {[1, 2, 3, 4, 5].map(n => (
                      <button key={n} onClick={() => P.openRate(n)} aria-label={`Rate ${n} stars`} className="text-lg text-white/30 hover:text-[#FFC832] active:scale-90 transition">★</button>
                    ))}
                  </div>
                </div>
              )}
              <div className="mt-3 grid grid-cols-2 gap-2">
                <button
                  onClick={() => {
                    const link = inviteLink(user);
                    const msg = ng
                      ? "🧠 I've been playing 3VIA-GO — Nigeria's trivia game where you learn, compete, and win real airtime! Join with my link and we both get 100 coins:"
                      : "🧠 I've been playing 3VIA-GO — fast-paced global trivia where you learn, compete, and climb the leaderboards! Join with my link and we both get 100 points:";
                    void shareText(msg, link).then(r => { if (r === 'copied') flash('Invite link copied!'); });
                  }}
                  className="min-h-[42px] rounded-xl v2-btn-gold font-extrabold text-xs active:scale-95 transition"
                >
                  Share Everywhere
                </button>
                <button onClick={() => setPanel('feedback')} className="min-h-[42px] rounded-xl v2-glass font-bold text-xs active:scale-95 transition">
                  Send Feedback
                </button>
              </div>
            </div>

            <div className="mt-4 flex items-center justify-center gap-3 text-[11px] font-bold">
              <button
                type="button"
                onClick={() => { tap(8); setTheme('neo'); }}
                className="py-1.5 px-3 rounded-full v2-glass text-[#A69FC9] hover:text-white transition"
              >
                Switch to v1 view
              </button>
              {user.isAdmin && (
                <>
                  <button onClick={() => setPreviewLanding(true)} className="py-1.5 px-3 rounded-full text-white/40 hover:text-white/80 transition">👁️ Preview Landing</button>
                  <button
                    type="button"
                    onClick={() => {
                      setStageModal(3);
                      play('win');
                      speakHost('champion');
                      const colors = ['#FFC832', '#2EE6A6', '#7C5CFF', '#FF7A59', '#FFFFFF'];
                      confetti({ particleCount: 150, spread: 120, origin: { y: 0.6 }, colors });
                      window.setTimeout(() => confetti({ particleCount: 95, angle: 60, spread: 75, origin: { x: 0.1, y: 0.65 }, colors }), 260);
                      window.setTimeout(() => confetti({ particleCount: 95, angle: 120, spread: 75, origin: { x: 0.9, y: 0.65 }, colors }), 520);
                      navigator.vibrate?.([40, 30, 50, 30, 90]);
                    }}
                    className="py-1.5 px-3 rounded-full text-[#FFC832]/70 hover:text-[#FFC832] transition"
                  >
                    👑 Test Champion
                  </button>
                </>
              )}
            </div>
          </section>
        )}

        {/* 03 / 04 / 05 · GAMEPLAY */}
        {!showLanding && user && q && run && (
          <section className={`flex-1 flex flex-col v2-pop ${fxSkip ? 'v2-skip-whoosh' : ''}`}>
            {/* Top progress (5-question stage) */}
            <div className="flex items-center justify-between mb-2 gap-2">
              <div className="flex items-center gap-2">
                <span className="v2-font-disp text-lg font-extrabold">
                  Stage {stageOf(run.level)} <span className="text-sm font-bold text-[#A69FC9]">· {stepInStage(run.level)}/5</span>
                </span>
                {activeCombo >= 3 && (
                  <span className={`relative inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-extrabold ${activeCombo >= 5 ? 'bg-gradient-to-r from-[#FF7A59] to-[#FFC832] text-[#140E2E] v2-fire-blaze' : 'bg-[#FFC832]/20 border border-[#FFC832]/45 text-[#FFC832]'}`}>
                    <span className={activeCombo >= 5 ? 'inline-block v2-flame-lick' : ''}>🔥</span> {activeCombo}x
                    {activeCombo >= 5 && (
                      <>
                        <span className="pointer-events-none absolute -top-1.5 left-2 w-1.5 h-2 rounded-full bg-[#FFC832] v2-ember" />
                        <span className="pointer-events-none absolute -top-1.5 right-2 w-1.5 h-2 rounded-full bg-[#FF7A59] v2-ember" style={{ animationDelay: '0.45s' }} />
                      </>
                    )}
                  </span>
                )}
              </div>
              <span className="px-3 py-1 rounded-full v2-glass text-xs font-bold text-[#DDD7FA] truncate inline-flex items-center gap-1">
                {CAT_EMOJI[q.category] || '❓'} {q.category} · +{reward(run.level)} {ng ? <GoldCoin className="w-3.5 h-3.5" /> : 'pts'}
              </span>
            </div>
            <StagePills step={stepInStage(run.level)} cleared={!!result?.correct && stepInStage(run.level) === 5} />

            {/* QUESTION STATE */}
            {!result && (
              run.checkpoint ? (
                <div className="mt-4">
                  <CheckpointCard
                    checkpoint={run.checkpoint}
                    busy={busy}
                    onBank={() => checkpointChoice('bank')}
                    onPush={() => checkpointChoice('push')}
                    neo
                  />
                </div>
              ) : (
              <>
                <div className="relative mt-3.5 flex items-center gap-3">
                  <span className={`font-mono text-sm font-extrabold inline-flex items-center gap-1 ${run.frozen ? 'text-[#67E8F9]' : isUrgent ? 'text-[#FF5252] v2-timer-thump drop-shadow-[0_0_8px_rgba(255,64,64,.85)]' : 'text-[#2EE6A6]'}`}>
                    {run.frozen ? <span>❄️</span> : isUrgent ? <span>🔥</span> : null}{left}s
                  </span>
                  <div className={`relative flex-1 h-2.5 rounded-full overflow-hidden ${run.frozen ? 'bg-[#38D9FF]/20 ring-1 ring-[#67E8F9]/55' : isUrgent ? 'bg-[#FF4D4D]/25 ring-1 ring-[#FF5252]/70 shadow-[0_0_14px_rgba(255,56,42,.55)]' : 'bg-white/10'}`}>
                    <div
                      className={`h-full rounded-full transition-all duration-1000 linear ${run.frozen ? 'v2-ice-bar' : isUrgent ? 'bg-gradient-to-r from-[#FF3B30] via-[#FF5E3A] to-[#FF9500]' : left <= 15 ? 'bg-[#FFC832]' : 'bg-gradient-to-r from-[#2EE6A6] to-[#5CF2C4]'}`}
                      style={{ width: `${Math.max(0, (left / run.seconds) * 100)}%` }}
                    />
                    {run.frozen && (
                      <svg className="pointer-events-none absolute inset-0 w-full h-full opacity-70" viewBox="0 0 200 10" preserveAspectRatio="none">
                        <path d="M18 0 L24 5 L20 10 M62 0 L57 6 L65 10 M112 0 L118 4 L114 10 M162 0 L156 5 L164 10" stroke="#E0F2FE" strokeWidth="1.2" fill="none" />
                      </svg>
                    )}
                  </div>
                  {fxFreeze && (
                    <div key={fxFreeze} className="pointer-events-none absolute inset-0 flex items-center justify-center">
                      {[-75, -35, 0, 38, 78].map((ix, i) => (
                        <span
                          key={i}
                          className="v2-ice-shard absolute text-sm text-[#A5F3FC] drop-shadow-[0_0_8px_#38D9FF]"
                          style={{ ['--ix' as any]: `${ix}px`, ['--iy' as any]: `${i % 2 === 0 ? -28 : 24}px`, animationDelay: `${i * 45}ms` }}
                        >
                          {i % 2 === 0 ? '❄️' : '✦'}
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                <div className={`mt-5 mb-4 rounded-[22px] ${activeCombo >= 5 ? 'p-4 v2-glass v2-fire-blaze' : activeCombo >= 3 ? 'p-4 v2-glass v2-fire-aura' : ''}`}>
                  <QuestionMedia src={q.imageUrl} revealed={!!result} />
                  <div className="flex items-start gap-2.5">
                    <h2 className="flex-1 v2-font-disp text-[26px] font-extrabold leading-[1.22] tracking-tight">{q.text}</h2>
                    <button
                      type="button"
                      onClick={() => { tap(8); speakTextAloud(q.text); }}
                      aria-label="Read question aloud"
                      title="Listen to question"
                      className="shrink-0 mt-1 w-9 h-9 rounded-full v2-glass grid place-items-center text-[#FFC832] hover:bg-white/15 active:scale-90 transition"
                    >
                      <Volume2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                <div key={q.id || q.text} className="mt-auto grid gap-2.5">
                  {q.options.map((o, i) => (
                    <button
                      key={i}
                      disabled={o.removed || busy}
                      onClick={() => { tap(12); stopReading(); setLockingIdx(i); answer(i); }}
                      style={{ animationDelay: `${i * 35}ms` }}
                      className={`relative overflow-hidden v2-opt-in min-h-[58px] text-left px-4 rounded-[18px] v2-glass font-bold text-[15px] flex items-center gap-3.5 active:scale-[.98] transition ${lockingIdx === i ? 'v2-lock-in' : ''} ${o.removed ? `opacity-20 ${fxFifty ? 'v2-zap-out' : ''}` : 'hover:bg-white/10'}`}
                    >
                      {o.removed && fxFifty && (
                        <svg className="pointer-events-none absolute inset-0 w-full h-full" viewBox="0 0 320 58" preserveAspectRatio="none">
                          <path d="M0 30 L85 18 L110 38 L205 14 L235 36 L320 26" stroke="#C4B5FD" strokeWidth="2.5" fill="none" />
                        </svg>
                      )}
                      <span className={`w-7 h-7 shrink-0 rounded-[10px] grid place-items-center text-xs font-extrabold ${lockingIdx === i ? 'bg-[#FFC832] text-[#140E2E]' : 'bg-white/10 text-[#DDD7FA]'}`}>{LETTERS[i]}</span>
                      <span className="flex-1">{o.removed ? '—' : o.text}</span>
                    </button>
                  ))}
                </div>

                <div className="mt-5">
                  {(user.freeLifelines ?? 0) > 0 && (
                    <p className="mb-2 text-center text-xs font-bold text-[#2EE6A6]">🎁 {user.freeLifelines} Free Lifeline{(user.freeLifelines ?? 0) > 1 ? 's' : ''} ready</p>
                  )}
                  <FriendHelpStatus token={token} run={run} onRun={P.onRun} flash={flash} />
                <div className="grid grid-cols-4 gap-1.5">
                    <button disabled={busy || q.options.some(o => o.removed)} onClick={() => triggerLifeline('fifty')} className="py-2.5 rounded-[16px] v2-glass text-xs font-extrabold disabled:opacity-30 active:scale-95 transition">
                      <div>50:50</div>
                      <div className={(user.freeLifelines ?? 0) > 0 ? 'text-[#2EE6A6]' : 'text-[#FFC832]'}>{(user.freeLifelines ?? 0) > 0 ? 'FREE' : <span className="inline-flex items-center gap-0.5">{ng ? <GoldCoin className="w-3 h-3" /> : '⭐'}30</span>}</div>
                    </button>
                    <button disabled={busy || !!run.frozen} onClick={() => triggerLifeline('freeze')} className="py-2.5 rounded-[16px] v2-glass text-xs font-extrabold disabled:opacity-30 active:scale-95 transition">
                      <div>+15 sec</div>
                      <div className={(user.freeLifelines ?? 0) > 0 ? 'text-[#2EE6A6]' : 'text-[#FFC832]'}>{(user.freeLifelines ?? 0) > 0 ? 'FREE' : <span className="inline-flex items-center gap-0.5">{ng ? <GoldCoin className="w-3 h-3" /> : '⭐'}25</span>}</div>
                    </button>
                    <button disabled={busy || !openAskFriend || !!run.help || !!run.paused} onClick={() => { tap(12); openAskFriend(); }} className="py-2.5 rounded-[16px] v2-glass text-[11px] font-extrabold disabled:opacity-30 active:scale-95 transition">
                      <div>Ask friend</div>
                      <div className={run.helpUsed ? 'text-[#FFC832]' : 'text-[#2EE6A6]'}>{run.helpUsed ? <span className="inline-flex items-center gap-0.5">{ng ? <GoldCoin className="w-3 h-3" /> : '⭐'}10</span> : 'FREE'}</div>
                    </button>
                    <button disabled={busy} onClick={() => triggerLifeline('skip')} className="py-2.5 rounded-[16px] v2-glass text-xs font-extrabold disabled:opacity-30 active:scale-95 transition">
                      <div>Skip</div>
                      <div className={(user.freeLifelines ?? 0) > 0 ? 'text-[#2EE6A6]' : 'text-[#FFC832]'}>{(user.freeLifelines ?? 0) > 0 ? 'FREE' : <span className="inline-flex items-center gap-0.5">{ng ? <GoldCoin className="w-3 h-3" /> : '⭐'}60</span>}</div>
                    </button>
                  </div>
                </div>
              </>
              )
            )}

            {/* CORRECT ANSWER STATE */}
            {result && result.correct && (
              <div className="flex-1 flex flex-col pt-6 v2-pop">
                <div className="text-center">
                  <div className="v2-font-disp inline-flex items-center justify-center gap-2 text-[30px] font-extrabold text-[#2EE6A6]"><CheckCircle2 className="w-7 h-7" />{praiseFor(result.combo ?? 1, run.level)} +{result.earned}</div>
                  {(newBestHit || airtimeUnlocked) && (
                    <div className="mt-2 flex justify-center gap-2 flex-wrap">
                      {newBestHit && <span className="px-3 py-1 rounded-full bg-[#FFC832]/20 border border-[#FFC832]/40 text-[#FFC832] text-xs font-extrabold">🏆 New Personal Best · Level {result.state.user.bestLevel}!</span>}
                      {airtimeUnlocked && <span className="px-3 py-1 rounded-full bg-[#2EE6A6]/20 border border-[#2EE6A6]/40 text-[#2EE6A6] text-xs font-extrabold">🎉 +₦100 Airtime Unlocked!</span>}
                    </div>
                  )}
                  {result.champion && (
                    <div className="mt-2 inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full bg-gradient-to-r from-[#FFD447] to-[#FF9F38] text-[#140E2E] text-xs font-extrabold shadow-lg shadow-amber-500/25">
                      👑 3VIA-GO CHAMPION · Level 15 Conquered!
                    </div>
                  )}
                </div>

                <QuestionReviewToggle
                  key={`rev-ok-${q.id || q.text}`}
                  text={q.text}
                  options={q.options}
                  correctIndex={result.correctIndex}
                  picked={picked}
                />

                <ExplanationCard
                  explanation={result.explanation}
                  source={result.source}
                  sourceUrl={result.sourceUrl}
                  share={{ user, category: q.category, text: q.text, options: q.options, correctIndex: result.correctIndex, picked, correct: true, timedOut: false, explanation: result.explanation, source: result.source, sourceUrl: result.sourceUrl, context: `Level ${run.level}` }}
                  flash={P.flash}
                />

                {/* Luminous Airtime Progress Voucher (NG) or Score Card (Global) */}
                {ng ? (
                  <div className={`mt-4 p-4 rounded-[22px] v2-voucher v2-voucher-shimmer ${coinBurst ? 'v2-wallet-bump' : ''} relative overflow-hidden`}>
                    {coinBurst && (
                      <div key={coinBurst.id} className="pointer-events-none fixed inset-x-0 top-[42%] z-40 flex justify-center">
                        {[-58, -32, -10, 14, 36, 62].map((dx, idx) => (
                          <span
                            key={idx}
                            className="v2-coin-orb absolute"
                            style={{ ['--dx' as any]: `${dx}px`, animationDelay: `${idx * 55}ms` }}
                          >
                            <GoldCoin className="w-6 h-6" />
                          </span>
                        ))}
                      </div>
                    )}
                    <Smartphone className="pointer-events-none absolute -right-4 -bottom-4 w-24 h-24 text-[#140E2E] opacity-[0.05] -rotate-12" strokeWidth={1.4} />
                    <div className="text-xs font-extrabold opacity-80">{readyNaira > 0 ? 'Airtime ready' : 'Airtime progress'}</div>
                    <div className="v2-font-disp text-[38px] font-extrabold leading-none my-1">₦{(readyNaira > 0 ? readyNaira : 200).toLocaleString()}</div>
                    <div className="h-2 rounded-full bg-[#140E2E]/15 overflow-hidden my-2">
                      <div className="h-full bg-[#140E2E] rounded-full transition-all duration-500" style={{ width: `${pctToNext}%` }} />
                    </div>
                    <div className="flex justify-between items-center text-xs font-bold">
                      <span>{coinsToNext.toLocaleString()} coins to ₦{nextNaira.toLocaleString()}.</span>
                      <span className="inline-flex items-center gap-1"><AnimatedNumber value={coins} /> <GoldCoin className="w-3.5 h-3.5" /></span>
                    </div>
                  </div>
                ) : (
                  <div className={`mt-4 p-4 rounded-[22px] v2-voucher v2-voucher-shimmer ${coinBurst ? 'v2-wallet-bump' : ''} relative overflow-hidden`}>
                    <Trophy className="pointer-events-none absolute -right-4 -bottom-4 w-24 h-24 text-[#140E2E] opacity-[0.06] -rotate-12" strokeWidth={1.4} />
                    <div className="text-xs font-extrabold opacity-80">Total points</div>
                    <div className="v2-font-disp text-[36px] font-extrabold leading-none my-1">
                      <AnimatedNumber value={coins} /> <span className="text-lg opacity-80">pts</span>
                    </div>
                    <div className="flex justify-between items-center text-xs font-bold mt-2">
                      <span>+{result.earned} pts earned</span>
                      <span>Best L{result.state.user.bestLevel}</span>
                    </div>
                  </div>
                )}

                {((result.speedBonus ?? 0) > 0 || (result.comboBonus ?? 0) > 0) && (
                  <div className={`mt-3 p-3.5 rounded-[18px] v2-glass ${(result.speedBonus ?? 0) > 0 ? 'v2-bolt-flash border-[#FFC832]/35' : ''} relative overflow-hidden flex items-center justify-between text-xs font-bold`}>
                    <Zap className="pointer-events-none absolute -right-2 -bottom-2 w-14 h-14 text-white opacity-[0.04] -rotate-12" strokeWidth={1.4} />
                    <div className="flex gap-2 flex-wrap">
                      {(result.speedBonus ?? 0) > 0 && <span className="text-[#FFC832]">⚡ Fast Fingers +{result.speedBonus}</span>}
                      {(result.comboBonus ?? 0) > 0 && <span className="text-orange-300">🔥 {result.combo}x Combo +{result.comboBonus}</span>}
                    </div>
                    <span className="text-[#2EE6A6]">Bonus</span>
                  </div>
                )}

                {result.masteryUp && <div className="mt-3"><MasteryUpCard up={result.masteryUp} /></div>}
                {result.state.checkpoint && (
                  <div className="mt-3">
                    <CheckpointCard
                      checkpoint={result.state.checkpoint}
                      chest={result.chest}
                      busy={busy}
                      onBank={() => checkpointChoice('bank')}
                      onPush={() => checkpointChoice('push')}
                      neo
                    />
                  </div>
                )}
                {result.milestoneLifeline && (
                  <div className="mt-3 p-3.5 rounded-[18px] border border-[#2EE6A6]/35 bg-[#2EE6A6]/10 text-center">
                    <div className="text-xs font-extrabold text-[#2EE6A6]">⭐ Checkpoint! +1 Free Lifeline earned</div>
                    <button onClick={() => shareMilestoneForLifeline(run.level)} className="mt-2 w-full min-h-[40px] rounded-xl bg-[#2EE6A6] text-[#140E2E] font-extrabold text-xs">
                      📤 Share milestone for +1 Bonus Free Lifeline
                    </button>
                  </div>
                )}

                {result.state.status !== 'active' && (
                  <div className="mt-4">
                    <RunRecap
                      run={result.state}
                      user={result.state.user}
                      champion={!!result.champion}
                      onPlayAgain={() => { tap(15); start(); }}
                      onShare={shareRun}
                      onMenu={() => { setRun(null); setResult(null); }}
                      busy={busy}
                      neo
                    />
                  </div>
                )}

                <div className="mt-auto pt-5">
                  {!result.state.checkpoint && result.state.status === 'active' && (
                    <button disabled={busy} onClick={() => { tap(10); next(); }} className="w-full min-h-[56px] rounded-[18px] v2-btn-gold font-extrabold text-base active:scale-95 transition">
                      {busy ? 'Loading…' : 'Next question ▶'}
                    </button>
                  )}
                  <div className="mt-3 flex justify-between text-xs font-bold text-[#A69FC9]">
                    <button onClick={shareRun} className="inline-flex items-center gap-1.5 hover:text-white"><Share2 className="w-3.5 h-3.5" />Share</button>
                    {q.id && <button onClick={() => reportQuestion(q.id!)} className="inline-flex items-center gap-1.5 hover:text-white"><Flag className="w-3.5 h-3.5" />Report</button>}
                  </div>
                </div>
              </div>
            )}

            {/* MISS STATE (TEACH FIRST → SAVE MY RUN → RUN COMPLETE) */}
            {result && !result.correct && (
              <div className="flex-1 flex flex-col pt-5 v2-pop">
                <div className="v2-shake flex items-start gap-3">
                  <span className="v2-heart-crack shrink-0 w-11 h-11 rounded-2xl bg-[#FF6B6B]/15 border border-[#FF6B6B]/35 grid place-items-center text-2xl">💔</span>
                  <h2 className="v2-font-disp text-[26px] font-extrabold leading-tight">
                    {result.timedOut ? "Time’s up!" : `So close. It’s ${q.options[result.correctIndex]?.text || 'the highlighted answer'}.`}
                  </h2>
                </div>

                {picked !== null && picked >= 0 && q.options[picked] && (
                  <div className="mt-3 text-xs font-bold text-[#FF6B6B]">You picked {q.options[picked].text}</div>
                )}
                {user.bestLevel >= 3 && run.level >= user.bestLevel - 2 && run.level <= user.bestLevel && (
                  <div className="mt-2.5 inline-block self-start px-3 py-1 rounded-full bg-[#FFC832]/15 border border-[#FFC832]/30 text-[#FFC832] text-xs font-bold">
                    {run.level === user.bestLevel
                      ? `So close — 1 question from beating your best (Level ${user.bestLevel})!`
                      : `Just ${user.bestLevel - run.level + 1} levels from a new personal best — you’ve got this!`}
                  </div>
                )}

                <QuestionReviewToggle
                  key={`rev-miss-${q.id || q.text}`}
                  text={q.text}
                  options={q.options}
                  correctIndex={result.correctIndex}
                  picked={picked}
                />

                <ExplanationCard
                  explanation={result.explanation}
                  source={result.source}
                  sourceUrl={result.sourceUrl}
                  share={{ user, category: q.category, text: q.text, options: q.options, correctIndex: result.correctIndex, picked, correct: false, timedOut: result.timedOut, explanation: result.explanation, source: result.source, sourceUrl: result.sourceUrl, context: `Level ${run.level}` }}
                  flash={P.flash}
                />

                {saveLeft > 0 && !saveDeclined && result.canSaveRun && coins >= 50 ? (
                  <div className="mt-auto pt-5">
                    <div className="p-4 rounded-[20px] v2-glass border-[#FFC832]/35">
                      <div className="flex justify-between items-center text-sm font-extrabold">
                        <span>Save this run?</span>
                        <span className="text-[#FFC832]">{saveLeft}s</span>
                      </div>
                      <p className="mt-1 text-xs text-[#A69FC9]">Get your heart back and a fresh question at Level {run.level}. Once per run.</p>
                      <div className="mt-3 h-1.5 rounded-full bg-white/10 overflow-hidden">
                        <div className="h-full bg-gradient-to-r from-[#FFC832] to-[#FFA62E] transition-all duration-1000 linear" style={{ width: `${(saveLeft / 6) * 100}%` }} />
                      </div>
                    </div>
                    <button disabled={busy} onClick={saveRun} className="mt-3 w-full min-h-[54px] rounded-[18px] v2-btn-gold font-extrabold text-sm active:scale-95 transition">
                      💓 Save my run for 50 {unitFull}
                    </button>
                    <button onClick={() => setSaveDeclined(true)} className="mt-2.5 w-full py-2 text-xs font-bold text-[#A69FC9]">
                      End run
                    </button>
                  </div>
                ) : (
                  <div className="mt-4">
                    <RunRecap
                      run={result.state}
                      user={result.state.user}
                      champion={!!result.champion}
                      onPlayAgain={() => { tap(15); start(); }}
                      onShare={shareRun}
                      onMenu={() => { setRun(null); setResult(null); }}
                      busy={busy}
                      neo
                    />
                  </div>
                )}
              </div>
            )}
          </section>
        )}
      </div>

      {/* Sticky Frosted-Glass Bottom Dock (Home only) */}
      {!showLanding && user && !q && !runOver && (
        <nav
          aria-label="Quick navigation"
          className="fixed bottom-0 inset-x-0 z-30 pointer-events-none px-4 pb-[calc(0.75rem+env(safe-area-inset-bottom,0px))]"
        >
          <div data-tour="dock" className="v2-dock pointer-events-auto max-w-[440px] mx-auto grid grid-cols-4 gap-1 p-1.5 rounded-[24px] bg-[#120D2D]/85 backdrop-blur-xl border border-white/15 shadow-[0_12px_36px_rgba(0,0,0,0.6)]">
            <button
              onClick={() => { tap(10); openLeaders(); }}
              className="flex flex-col items-center justify-center gap-1 py-2 rounded-[18px] text-[#DDD7FA] hover:bg-white/[0.08] active:scale-95 transition"
            >
              <Trophy className="w-[18px] h-[18px] text-[#FFC832]" />
              <span className="text-[11px] font-bold leading-none">Ranks</span>
            </button>
            <button
              onClick={() => { tap(10); setPanel('invite'); }}
              className="relative flex flex-col items-center justify-center gap-1 py-2 rounded-[18px] text-[#DDD7FA] hover:bg-white/[0.08] active:scale-95 transition"
            >
              <span className="absolute top-1 right-2 px-1.5 py-[1px] rounded-full bg-[#2EE6A6]/20 border border-[#2EE6A6]/40 text-[#2EE6A6] text-[9px] font-extrabold leading-tight">+100</span>
              <Gift className="w-[18px] h-[18px] text-[#2EE6A6]" />
              <span className="text-[11px] font-bold leading-none">Invite</span>
            </button>
            <button
              onClick={() => { tap(10); setPanel('friends'); }}
              className="flex flex-col items-center justify-center gap-1 py-2 rounded-[18px] text-[#DDD7FA] hover:bg-white/[0.08] active:scale-95 transition"
            >
              <Users className="w-[18px] h-[18px] text-[#B8A6FF]" />
              <span className="text-[11px] font-bold leading-none">Friends</span>
            </button>
            {ng ? (
              <button
                onClick={() => { tap(10); setPanel('redeem'); }}
                className="relative flex flex-col items-center justify-center gap-1 py-2 rounded-[18px] text-[#DDD7FA] hover:bg-white/[0.08] active:scale-95 transition"
              >
                {readyNaira > 0 && (
                  <span className="absolute top-1.5 right-3.5 w-2 h-2 rounded-full bg-[#FFC832] shadow-[0_0_8px_#FFC832]" />
                )}
                <Smartphone className="w-[18px] h-[18px] text-[#FFC832]" />
                <span className="text-[11px] font-bold leading-none">Rewards</span>
              </button>
            ) : (
              <button
                onClick={() => { tap(10); setPanel('mastery'); }}
                className="relative flex flex-col items-center justify-center gap-1 py-2 rounded-[18px] text-[#DDD7FA] hover:bg-white/[0.08] active:scale-95 transition"
              >
                <Target className="w-[18px] h-[18px] text-[#FFC832]" />
                <span className="text-[11px] font-bold leading-none">Mastery</span>
              </button>
            )}
          </div>
        </nav>
      )}

      {/* MASSIVE ANIMATED STAGE CLEARED / CHAMPION CELEBRATION OVERLAY */}
      {stageModal !== null && (() => {
        const m = stageMeta(stageModal);
        return (
          <div className="fixed inset-0 z-[95] bg-[#070414]/88 backdrop-blur-md grid place-items-center p-5">
            <div className="relative w-full max-w-sm rounded-[32px] bg-[#120D2D] border-2 border-[#FFC832]/75 p-7 text-center text-white overflow-hidden shadow-[0_0_80px_rgba(255,200,50,0.4)] v2-pop">
              {/* Rotating Golden Sunburst Rays */}
              <div className="pointer-events-none absolute -inset-24 v2-champ-rays opacity-75" />
              <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_50%_38%,transparent_15%,#120D2D_72%)]" />

              {/* Rising Golden Sparkles */}
              {[14, 28, 46, 66, 82].map((pct, i) => (
                <span
                  key={i}
                  className="pointer-events-none v2-champ-spark absolute bottom-20 text-base"
                  style={{ left: `${pct}%`, animationDelay: `${i * 0.32}s` }}
                >
                  {i % 2 === 0 ? '✨' : '⭐'}
                </span>
              ))}

              <div className="relative z-10 grid gap-4">
                <div className="mx-auto inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full bg-[#FFC832]/20 border border-[#FFC832]/60 text-[#FFC832] text-[11px] font-extrabold uppercase tracking-widest">
                  {m.badge}
                </div>

                <div className="relative mx-auto w-28 h-28 grid place-items-center my-1">
                  <span className="v2-champ-ring absolute inset-0 rounded-full border-2 border-[#FFC832]" />
                  <span className="v2-champ-ring absolute inset-0 rounded-full border-2 border-[#FF7A59]" style={{ animationDelay: '0.75s' }} />
                  <div className="v2-champ-trophy w-24 h-24 rounded-full bg-gradient-to-br from-[#FFE26A] via-[#FFC832] to-[#FF8A2B] grid place-items-center shadow-[0_0_45px_rgba(255,200,50,0.65)] text-5xl">
                    {m.icon}
                  </div>
                </div>

                <div>
                  <h2 className="v2-font-disp text-[32px] font-extrabold leading-[1.04] tracking-tight bg-gradient-to-r from-[#FFE57F] via-[#FFC832] to-[#FF7A59] bg-clip-text text-transparent">
                    {m.title}
                  </h2>
                  <p className="mt-2 text-xs font-semibold text-[#DDD7FA] leading-relaxed">
                    {m.sub}
                  </p>
                </div>

                <div className="grid gap-2.5 mt-1">
                  <button
                    type="button"
                    onClick={() => { tap(15); shareRun(); }}
                    className="min-h-[54px] rounded-[18px] v2-btn-gold font-extrabold text-sm active:scale-95 transition"
                  >
                    {m.cta}
                  </button>
                  <button
                    type="button"
                    onClick={() => { tap(10); setStageModal(null); }}
                    className="min-h-[46px] rounded-[16px] bg-white/10 hover:bg-white/15 font-bold text-xs text-white/85 active:scale-95 transition"
                  >
                    Continue to Stage {stageModal + 1} ▶
                  </button>
                </div>
              </div>
            </div>
          </div>
        );
      })()}

      <AppTour active={!showLanding && !!user && !q && !runOver && !P.panel} />

      {user && (
        <ZeroReferralModal
          user={user}
          active={!showLanding && !q && !runOver && !P.panel && stageModal === null && !enjoyOpen}
          flash={flash}
        />
      )}

      {user && (
        <EnjoyingModal
          user={user}
          open={enjoyOpen && stageModal === null}
          onClose={() => setEnjoyOpen(false)}
          onRate={P.openRate}
          flash={flash}
        />
      )}

      <Overlays P={P} />
    </div>
  );
}
