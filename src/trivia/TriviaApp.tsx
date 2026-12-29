import NeoView from './NeoView';
import V2View from './V2View';
import DailyChallenge from './DailyChallenge';
import { AdminPanel } from './AdminPanel';
import { AvatarMenu, SettingsSheet } from './UserMenu';
import { NotificationBell } from './Notifications';
import { ReturnNudge } from './ReturnNudge';
import { WeeklyWinnersModal } from './WeeklyWinners';
import { AnnouncementsModal } from './Announcements';
import { GuideSheet } from './GuideSheet';
import { toggleNotifications } from './GrowthWidgets';
import { GUEST_BONUS_KEY } from './GuestTrial';
import { FriendChallenge } from './FriendChallenge';
import { FriendsSheet, AskFriendSheet, FriendHelpStatus, HelpInbox } from './Friends';
import { LeaderboardSheet, InviteSheet, RewardCardSheet, RewardsHistorySheet, StatePickerSheet, FeedbackSheet, HeartsSheet, shareScore, QuestionShareButton } from './Social';
import { WeeklyPrizeBanner } from './WeeklyPrize';
import type { AnswerShareData } from './Social';
import { CategoryMastery } from './CategoryMastery';
import { AirtimeProgress } from './AirtimeProgress';
import { MasteryUpCard } from './MasteryBadge';
import { ChampionBanner, RunRecap } from './RunRecap';
import { CheckpointCard, SaveMeCard } from './CheckpointCard';
import { AnimatedNumber, haptic } from './Juice';
import { CATEGORIES, masteryUpMessage } from './categories';
import type { MasteryUp } from './categories';
import { isSoundOn, setSoundOn, play, getAudioContext } from './sound';
import { isVoiceOn, setVoiceOn, isReadAloudOn, setReadAloudOn, speakTextAloud, stopAllVoice } from './voice';
import { isAndroidApp, nativeGoogleSignIn, nativeGoogleSignOut } from './nativeBridge';
import { getMusicVolume, isMusicOn, setMusicOn, setMusicVolume, startMusic } from './music';
import { AnimatedSheet, EASE_OUT, UI_V2_STORAGE_KEY, UIV2Provider, useUIV2 } from './motion';
import { DuelSetupSheet } from './Duel';
import type { DuelTarget } from './Duel';
import { LiveDuelIncoming } from './LiveDuelIncoming';
import { PromoKitSheet } from './PromoKit';
import { GlobalOnboardingModal } from './GlobalOnboardingModal';
import { NigeriaWelcomeModal } from './NigeriaWelcomeModal';
import { LadderSetupModal } from './LadderSetupModal';
import { ChatsInboxSheet } from './SocialActions';
import { guessCountryFromTimezone, isNigeria } from './countries';
import { AnimatePresence, motion } from 'framer-motion';
import { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Smartphone } from 'lucide-react';

const CLIENT_ID = (import.meta as any).env?.VITE_GOOGLE_CLIENT_ID || '42749724266-mk9ko41eesf20ussp8kdupfbsikf6jr4.apps.googleusercontent.com';
const API = '/api-trivia.php';
const TOKEN_KEY = '3via_token';
try {
  const ref = new URLSearchParams(window.location.search).get('ref');
  if (ref) localStorage.setItem('3via_ref', ref.slice(0, 12));
} catch { /* ignore */ }
const getRef = () => localStorage.getItem('3via_ref') || '';
const getGuestBonus = () => Math.max(0, Math.min(30, parseInt(localStorage.getItem(GUEST_BONUS_KEY) || '0', 10) || 0));
const INITIAL_PARAMS = (() => { try { const u = new URLSearchParams(window.location.search); return { challenge: (u.get('challenge') || '').toUpperCase(), admin: u.get('admin') === '1', friends: u.get('friends') === '1', motionV2: u.get('motion') === 'v2' }; } catch { return { challenge: '', admin: false, friends: false, motionV2: false }; } })();

export interface TUser { id: string; name: string; avatar: string; bestLevel: number; totalCorrect: number; coins: number; totalPoints?: number; globalRank?: number; countryRank?: number; streak: number; refCode: string; referrals: number; referralCoins: number; nextDailyBonus: number; dailyStreak?: number; dailyBestStreak?: number; isAdmin?: boolean; appRating?: number; freeLifelines?: number; hearts?: number; maxHearts?: number; nextHeartIn?: number; rewardPhones?: { phone: string; network: string; lastUsed: number }[]; paidAlerts?: { id: number; naira: number; network: string; created_at: number; kind?: string; week_start?: string | null; week_rank?: number | null }[]; notifyOptIn?: boolean; online?: boolean; state?: string; countryCode?: string; favCategories?: string[]; onboarded?: boolean; isNewAccount?: boolean; rank?: { title: string; badge: string; stone?: string; tier?: string | null; isMythic?: boolean }; friendRequests?: number }
export interface Opt { text: string; removed: boolean }
export interface Question { id?: number; category: string; eventTag?: string; text: string; imageUrl?: string; options: Opt[]; secondsLeft: number }
export interface FriendHelpState {
  id: number;
  mode: string;
  status: string;
  answerIndex?: number | null;
  secondsAdded: number;
  secondsLeft?: number;
  helper?: { id: string; name: string; avatar: string; online: boolean; rank?: { title: string; badge: string }; state?: string } | null;
}
export interface RunSummary {
  earned: number;
  answerEarned: number;
  bankBonus: number;
  chestCoins: number;
  correct: number;
  answered: number;
  accuracy: number;
  bestCombo: number;
  startLevel: number;
  startBest: number;
  completedLevel: number;
  newBest: boolean;
  levelsFromBest: number;
}
export interface RunCheckpoint {
  level: number;
  nextLevel: number;
  bankBonus: number;
  nextMultiplier: number;
}
export interface ChestReward {
  type: 'coins' | 'lifeline' | 'heart';
  amount: number;
  label: string;
}
export interface SaveMeOffer {
  available: boolean;
  cost: number;
  seconds: number;
}
export interface RunState { level: number; combo?: number; frozen?: boolean; maxLevel: number; status: string; chosenTier?: number; tierLabel?: string; tierPoints?: number; chosenCategories?: string[]; seconds: number; user: TUser; question?: Question; paused?: boolean; pauseRemaining?: number; helpUsed?: number; helpCost?: number; help?: FriendHelpState | null; summary?: RunSummary; checkpoint?: RunCheckpoint | null; nextMult?: number }
interface AnswerRes { correct: boolean; speedBonus?: number; combo?: number; comboBonus?: number; doubleBonus?: number; nextMult?: number; chest?: ChestReward | null; saveMe?: SaveMeOffer | null; milestoneLifeline?: boolean; heartLost?: boolean; canSaveRun?: boolean; correctIndex: number; timedOut: boolean; earned: number; fellTo?: number; champion?: boolean; championRepeat?: boolean; explanation?: string; source?: string; sourceUrl?: string; masteryUp?: MasteryUp | null; state: RunState; }

export async function api<T>(action: string, opts: { body?: unknown; token?: string | null; timeoutMs?: number; retries?: number } = {}): Promise<T> {
  const timeoutMs = opts.timeoutMs ?? 10000;
  const maxRetries = opts.retries ?? 2;
  const payload = opts.body ? JSON.stringify(opts.body) : undefined;
  let lastErr: any = null;

  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    const ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const timer = ctrl ? window.setTimeout(() => ctrl.abort(), timeoutMs) : 0;
    try {
      const res = await fetch(`${API}?action=${action}`, {
        method: opts.body ? 'POST' : 'GET',
        headers: { 'Content-Type': 'application/json', ...(opts.token ? { Authorization: `Bearer ${opts.token}` } : {}) },
        body: payload,
        signal: ctrl?.signal,
      });
      if (timer) window.clearTimeout(timer);
      const rawText = await res.text();
      let data: any = null;
      try { data = rawText ? JSON.parse(rawText) : null; } catch { data = null; }

      // Retry transient gateway / overload / empty non-JSON responses
      if ((!data || res.status === 502 || res.status === 503 || res.status === 504 || res.status === 429) && attempt < maxRetries) {
        await new Promise(r => window.setTimeout(r, 350 * (attempt + 1)));
        continue;
      }
      if (!data) throw Object.assign(new Error('Connection hiccup — please try again'), { status: res.status || 0 });
      if (!res.ok) throw Object.assign(new Error(data.error || 'Request failed'), { status: res.status });
      return data as T;
    } catch (e: any) {
      if (timer) window.clearTimeout(timer);
      const isTransient = e?.name === 'AbortError' || e instanceof TypeError || !e?.status || e.status >= 500 || e.status === 429;
      lastErr = e?.name === 'AbortError' ? Object.assign(new Error('Request timed out — please try again'), { status: 0 }) : e;
      if (isTransient && attempt < maxRetries) {
        await new Promise(r => window.setTimeout(r, 350 * (attempt + 1)));
        continue;
      }
      throw lastErr;
    }
  }
  throw lastErr || new Error('Connection hiccup — please try again');
}

const LETTERS = ['A', 'B', 'C', 'D'];
const NAIRA_PER_1000 = 100;

export default function TriviaApp() {
  const [theme, setThemeState] = useState<'classic' | 'neo' | 'v2'>(() => {
    const v = localStorage.getItem('3via_theme_v2');
    return v === 'neo' || v === 'classic' || v === 'v2' ? v : 'v2';
  });
  const setTheme = (n: 'classic' | 'neo' | 'v2') => { localStorage.setItem('3via_theme_v2', n); setThemeState(n); };
  const [colorMode, setColorModeState] = useState<'dark' | 'light'>(() => (localStorage.getItem('3via_color_mode') === 'light' ? 'light' : 'dark'));
  const setColorMode = (m: 'dark' | 'light') => { localStorage.setItem('3via_color_mode', m); setColorModeState(m); };
  const toggleColorMode = () => setColorMode(colorMode === 'dark' ? 'light' : 'dark');
  const [uiV2, setUIV2] = useState(() => {
    try { return localStorage.getItem(UI_V2_STORAGE_KEY) === '1' || INITIAL_PARAMS.motionV2; } catch { return INITIAL_PARAMS.motionV2; }
  });
  const [soundOn, setSoundState] = useState(isSoundOn());
  const toggleSound = () => { const n = !soundOn; setSoundOn(n); setSoundState(n); };
  const [voiceOn, setVoiceState] = useState(isVoiceOn());
  const toggleVoice = () => { const n = !voiceOn; setVoiceOn(n); setVoiceState(n); };
  const [readAloudOn, setReadAloudState] = useState(isReadAloudOn());
  const toggleReadAloud = () => { const n = !readAloudOn; setReadAloudOn(n); setReadAloudState(n); };
  const [musicOn, setMusicState] = useState(isMusicOn());
  const [musicVol, setMusicVolState] = useState(getMusicVolume());
  const toggleMusic = () => { const n = !musicOn; setMusicOn(n); setMusicState(n); };
  const changeMusicVol = (v: number) => { setMusicVolume(v); setMusicVolState(v); };
  const [notifyOn, setNotifyOn] = useState(() => localStorage.getItem('3via_notify') === 'on');
  const applyNotifyState = (on: boolean) => {
    setNotifyOn(on);
    setUser(current => current ? { ...current, notifyOptIn: on } : current);
    try { localStorage.setItem('3via_notify', on ? 'on' : 'off'); } catch { /* storage can be unavailable in private modes */ }
  };
  const handleToggleNotify = async (): Promise<boolean> => {
    const on = await toggleNotifications(notifyOn, token, flash, undefined, user?.id);
    applyNotifyState(on);
    return on;
  };
  const handleEnableNotify = async (): Promise<boolean> => {
    const on = await toggleNotifications(notifyOn, token, flash, true, user?.id);
    applyNotifyState(on);
    return on;
  };
  const toggleTheme = () => setTheme(theme === 'v2' ? 'neo' : 'v2');
  const [token, setToken] = useState<string | null>(() => localStorage.getItem(TOKEN_KEY));
  const [user, setUser] = useState<TUser | null>(null);
  const [restoring, setRestoring] = useState<boolean>(() => Boolean(localStorage.getItem(TOKEN_KEY)));
  const canUseUIV2 = Boolean(user?.isAdmin);
  const effectiveUIV2 = canUseUIV2 && uiV2 && theme === 'neo';
  useEffect(() => {
    if (!user) return;
    const on = Boolean(user.notifyOptIn);
    setNotifyOn(on);
    try { localStorage.setItem('3via_notify', on ? 'on' : 'off'); } catch { /* storage can be unavailable in private modes */ }
  }, [user?.id, user?.notifyOptIn]);
  const [run, setRun] = useState<RunState | null>(null);
  const [result, setResult] = useState<AnswerRes | null>(null);
  const [runOver, setRunOver] = useState<RunState | null>(null);
  const [picked, setPicked] = useState<number | null>(null);
  const [left, setLeft] = useState(30);
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState('');
  const [reward, setReward] = useState<{ naira: number; network: string } | null>(null);
  const [panel, setPanel] = useState<null | 'leaders' | 'redeem' | 'invite' | 'reward' | 'history' | 'state' | 'challenge' | 'duel' | 'admin' | 'settings' | 'feedback' | 'hearts' | 'guide' | 'mastery' | 'friends' | 'askFriend' | 'promo' | 'chats'>(null);
  const [prefsStep, setPrefsStep] = useState<'country' | 'categories' | null>(null);
  const openPrefs = (step: 'country' | 'categories') => { setPanel(null); setPrefsStep(step); };
  const [dailyOpen, setDailyOpen] = useState(false);
  const [ladderSetupOpen, setLadderSetupOpen] = useState(false);
  const [challengeCode, setChallengeCode] = useState(INITIAL_PARAMS.challenge);
  const [liveDuelCode, setLiveDuelCode] = useState('');
  const [initRating, setInitRating] = useState(0);
  useEffect(() => { if (INITIAL_PARAMS.admin) setPanel('admin'); else if (INITIAL_PARAMS.challenge && token) setPanel('challenge'); else if (INITIAL_PARAMS.friends && token) setPanel('friends'); }, [token]);
  const btnRef = useRef<HTMLDivElement>(null);

  const flash = (m: string) => { setToast(m); setTimeout(() => setToast(''), 2800); };
  const toggleUIV2 = () => {
    if (!user?.isAdmin) {
      flash('UI v2 preview is admin-only.');
      return;
    }
    const next = !uiV2;
    setUIV2(next);
    try { localStorage.setItem(UI_V2_STORAGE_KEY, next ? '1' : '0'); } catch { /* storage can be unavailable */ }
    flash(next ? '✨ UI v2 motion preview enabled' : 'UI v2 preview disabled');
  };
  const signOut = useCallback(() => {
    localStorage.removeItem(TOKEN_KEY);
    nativeGoogleSignOut();
    setToken(null); setUser(null); setRun(null); setRunOver(null);
  }, []);

  // Native Android back button & background audio lifecycle hooks
  useEffect(() => {
    window.ThreeViaHandleBack = () => {
      if (panel) { setPanel(null); return true; }
      if (dailyOpen) { setDailyOpen(false); return true; }
      return false;
    };
    window.ThreeViaOnPause = () => {
      stopAllVoice();
      try { void getAudioContext()?.suspend(); } catch { /* ignore */ }
    };
    window.ThreeViaOnResume = () => {
      try { void getAudioContext()?.resume(); } catch { /* ignore */ }
    };
    return () => {
      window.ThreeViaHandleBack = undefined;
      window.ThreeViaOnPause = undefined;
      window.ThreeViaOnResume = undefined;
    };
  }, [panel, dailyOpen]);

  // Start the ambient loop as soon as the app opens (browsers start it on first tap if autoplay is blocked).
  useEffect(() => { startMusic(); }, []);

  // Active time heartbeat (every 60s while tab is visible)
  useEffect(() => {
    if (!token) return;
    const t = setInterval(() => {
      if (document.visibilityState === 'visible') void api('heartbeat', { token, body: { seconds: 60 } }).catch(() => undefined);
    }, 60000);
    return () => clearInterval(t);
  }, [token]);

  // Restore session (only sign out on explicit 401 invalid token, never on transient network errors)
  useEffect(() => {
    if (!token) { setRestoring(false); return; }
    let active = true;
    api<{ user: TUser }>('me', { token })
      .then(r => { if (active) { setUser(r.user); setRestoring(false); } })
      .catch((e: any) => {
        if (!active) return;
        setRestoring(false);
        if (e?.status === 401) signOut();
      });
    return () => { active = false; };
  }, [token, signOut]);

  // Single sign-on: reuse the Google credential from the main YesOrNo login
  useEffect(() => {
    if (token) return;
    const cred = localStorage.getItem('yesorno_google_credential');
    if (!cred) return;
    api<{ token: string; user: TUser; dailyBonus: number }>('login', { body: { idToken: cred, ref: getRef(), guestBonus: getGuestBonus(), countryGuess: guessCountryFromTimezone() } })
      .then(r => { localStorage.setItem(TOKEN_KEY, r.token); setToken(r.token); setUser(r.user); if ((r as any).guestBonus) { localStorage.removeItem(GUEST_BONUS_KEY); flash(`🎉 +${(r as any).guestBonus} trial points claimed!`); } else if (r.dailyBonus) flash(`Daily bonus: +${r.dailyBonus} points`); if ((r as any).isNewUser) { void toggleNotifications(false, r.token, () => undefined, true, r.user.id).then(applyNotifyState); } })
      .catch(() => localStorage.removeItem('yesorno_google_credential'));
  }, [token]);

  // Google button (native Android sign-in inside Flutter WebView, GSI on web)
  useEffect(() => {
    if (user) return;
    const completeLogin = async (idToken: string) => {
      try {
        const r = await api<{ token: string; user: TUser; dailyBonus: number }>('login', { body: { idToken, ref: getRef(), guestBonus: getGuestBonus(), countryGuess: guessCountryFromTimezone() } });
        localStorage.setItem(TOKEN_KEY, r.token); setToken(r.token); setUser(r.user);
        if ((r as any).guestBonus) { localStorage.removeItem(GUEST_BONUS_KEY); flash(`🎉 +${(r as any).guestBonus} trial points claimed!`); } else if (r.dailyBonus) flash(`Daily bonus: +${r.dailyBonus} points`);
        if ((r as any).isNewUser) { void toggleNotifications(false, r.token, () => undefined, true, r.user.id).then(applyNotifyState); }
      } catch (e: any) { flash(e.message); }
    };

    if (isAndroidApp()) {
      const el = btnRef.current;
      if (!el) return;
      el.innerHTML = '';
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'w-full min-h-[46px] px-5 rounded-full bg-white text-slate-900 font-bold text-sm flex items-center justify-center gap-2.5 shadow active:scale-95 transition';
      b.innerHTML = '<span style="font-weight:900;color:#4285F4">G</span><span>Continue with Google</span>';
      b.onclick = async () => {
        b.disabled = true;
        try {
          const idToken = await nativeGoogleSignIn();
          await completeLogin(idToken);
        } catch (e: any) {
          if (e?.message) flash(e.message);
        }
        b.disabled = false;
      };
      el.appendChild(b);
      return () => { el.innerHTML = ''; };
    }

    let timer: number;
    const init = () => {
      const g = (window as any).google?.accounts?.id;
      const el = btnRef.current;
      if (!g || !el) { timer = window.setTimeout(init, 250); return; }
      el.innerHTML = '';
      g.initialize({
        client_id: CLIENT_ID,
        auto_select: false,
        callback: async (resp: { credential: string }) => { await completeLogin(resp.credential); }
      });
      g.renderButton(el, { theme: 'filled_blue', size: 'large', shape: 'pill', text: 'continue_with' });
      g.prompt();
    };
    init();
    return () => clearTimeout(timer);
  }, [user, theme]);

  const applyRun = (s: RunState) => { setRun(s); setUser(s.user); setRunOver(null); setLeft(s.question?.secondsLeft ?? s.seconds); };
  const applyState = (s: RunState) => { applyRun(s); setPicked(null); setResult(null); };

  const launchRun = async (opts?: { categories?: string[]; tier?: number }) => {
    setBusy(true);
    play('start');
    try {
      applyState(await api<RunState>('start', { token, body: opts ?? {} }));
      setLadderSetupOpen(false);
    } catch (e: any) {
      if (e.status === 402) { setLadderSetupOpen(false); setPanel('hearts'); }
      flash(e.message);
    }
    setBusy(false);
  };

  const start = async () => {
    if (run && run.status === 'active') {
      await launchRun();
      return;
    }
    setLadderSetupOpen(true);
  };

  // Countdown
  const answeringRef = useRef(false);
  useEffect(() => {
    if (!run?.question || result || run.paused || run.checkpoint) return;
    const t = setInterval(() => setLeft(l => Math.max(0, l - 1)), 1000);
    return () => clearInterval(t);
  }, [run?.question, result, run?.paused, run?.checkpoint]);
  useEffect(() => { if (left === 0 && run?.question && !result && !run.paused && !run.checkpoint && !answeringRef.current) answer(-1); /* eslint-disable-next-line */ }, [left]);

  // A pause has a hard server-side cap (15s for Ask a Friend, 30s for Share). Mirror it locally so the UI resumes cleanly.
  useEffect(() => {
    if (!token || !run?.paused) return;
    const ms = Math.max(0, (run.pauseRemaining ?? 0) * 1000) + 350;
    const isShare = run.help?.mode === 'share';
    const t = window.setTimeout(() => {
      const action = isShare ? 'friend_help_resume' : 'view';
      void api<RunState>(action, { token, ...(isShare ? { body: {} } : {}) }).then(s => applyRun(s)).catch(() => undefined);
    }, ms);
    return () => window.clearTimeout(t);
  }, [token, run?.paused, run?.pauseRemaining, run?.help?.mode]);

  // While a friend is deciding, refresh the run every 1.5s so their suggestion appears and timers resume immediately.
  useEffect(() => {
    if (!token || !run?.help || run.help.status !== 'pending') return;
    const t = window.setInterval(() => {
      void api<RunState>('view', { token }).then(s => {
        setRun(s); setUser(s.user); setLeft(s.question?.secondsLeft ?? s.seconds);
      }).catch(() => undefined);
    }, 1500);
    return () => window.clearInterval(t);
  }, [token, run?.help?.status, run?.question?.id]);

  const answer = async (choice: number) => {
    if (busy || result || answeringRef.current || run?.checkpoint) return;
    if (choice >= 0) play('click');
    answeringRef.current = true; setBusy(true); setPicked(choice);
    try {
      const r = await api<AnswerRes>('answer', { token, body: { choice: choice < 0 ? 0 : choice, ...(choice < 0 ? { timeout: true } : {}) } });
      setResult(r); setUser(r.state.user);
      if (r.masteryUp) flash(masteryUpMessage(r.masteryUp));
    } catch (e: any) { flash(e.message); }
    answeringRef.current = false; setBusy(false);
  };

  const checkpointChoice = async (choice: 'bank' | 'push') => {
    const activeCheckpoint = result?.state.checkpoint ?? run?.checkpoint;
    if (busy || !activeCheckpoint) return;
    setBusy(true);
    play(choice === 'bank' ? 'coin' : 'start');
    try {
      const s = await api<RunState>('checkpoint_choice', { token, body: { choice } });
      if (choice === 'push') {
        applyState(s);
        flash('🔥 Next question is 2× — make it count!');
        haptic([12, 24, 12]);
      } else {
        setUser(s.user);
        if (result) setResult({ ...result, state: s, saveMe: null });
        else { setRunOver(s); setRun(null); setPicked(null); setResult(null); }
        haptic([18, 28, 18]);
      }
    } catch (e: any) { flash(e.message); }
    setBusy(false);
  };

  const saveMe = async () => {
    if (busy) return;
    setBusy(true);
    play('win');
    try {
      const s = await api<RunState>('save_me', { token, body: {} });
      applyState(s);
      flash('❤️ Heart restored — same level, fresh question.');
      haptic([20, 30, 20]);
    } catch (e: any) { flash(e.message); }
    setBusy(false);
  };

  const shareMilestoneForLifeline = async (level: number) => {
    if (!user || !token) return;
    await shareScore(user, level, flash, level >= 15);
    try {
      const r = await api<{ granted?: boolean; alreadyClaimed?: boolean; user: TUser }>('claim_milestone_share', { token, body: {} });
      setUser(r.user);
      if (r.granted) flash('🎁 +1 Free Lifeline unlocked!');
    } catch { /* ignore */ }
  };

  const ackPaidAlert = async (id: number, openShare?: { naira: number; network: string }) => {
    if (openShare) { setReward(openShare); setPanel('reward'); }
    if (!token) return;
    try { const r = await api<{ user: TUser }>('ack_paid_alert', { token, body: { id } }); setUser(r.user); } catch { /* ignore */ }
  };

  const saveRun = async () => {
    setBusy(true);
    try { applyState(await api<RunState>('save_run', { token, body: {} })); flash('💓 Run saved! Heart restored.'); }
    catch (e: any) { flash(e.message); }
    setBusy(false);
  };

  const reportQuestion = async (qid: number) => {
    if (!token || !qid) return;
    try { await api('report_question', { token, body: { qid, reason: 'Flagged by player' } }); flash('Question reported for review. Thanks!'); }
    catch (e: any) { flash(e.message); }
  };

  const lifeline = async (type: 'fifty' | 'skip' | 'freeze') => {
    if (busy || result || run?.checkpoint) return;
    play('lifeline');
    setBusy(true);
    try { applyState(await api<RunState>('lifeline', { token, body: { type } })); }
    catch (e: any) { flash(e.message); }
    setBusy(false);
  };

  const next = async () => {
    if (!result || busy || result.state.checkpoint || run?.checkpoint) return;
    if (result.state.status !== 'active') { applyState({ ...result.state, question: undefined }); return; }
    setBusy(true);
    try { applyState(await api<RunState>('start', { token, body: {} })); }
    catch (e: any) { flash(e.message); }
    setBusy(false);
  };
  const openLeaders = () => setPanel('leaders');
  const openAskFriend = () => setPanel('askFriend');

  const q = run?.question;

  // Sound effects
  useEffect(() => {
    if (!result) return;
    if (result.champion) { play('win'); haptic([18, 28, 18, 28, 60]); }
    else if (result.correct) { play('correct', result.combo ?? 1); setTimeout(() => play('coin'), 350); haptic(result.combo && result.combo >= 3 ? [12, 24, 12] : 12); }
    else { play('wrong'); haptic([28, 36, 28]); }
  }, [result]);
  useEffect(() => { if (q && !result && left > 0 && left <= 5) play('tick'); }, [left, q, result]);

  const shareRun = () => { if (user) void shareScore(user, result?.state.user.bestLevel ?? user.bestLevel, flash, !!result?.champion); };
  const openDaily = () => setDailyOpen(true);
  const openRate = (stars: number) => { setInitRating(stars); setPanel('feedback'); };
  const P: ViewProps = { openRate, initRating, openPrefs, setTheme, colorMode, setColorMode, toggleColorMode, saveRun, musicOn, toggleMusic, musicVol, changeMusicVol, voiceOn, toggleVoice, readAloudOn, toggleReadAloud, notifyOn, handleToggleNotify, shareMilestoneForLifeline, reportQuestion, ackPaidAlert, challengeCode, setChallengeCode, liveDuelCode, setLiveDuelCode, shareRun, reward, setReward, token, user, run, runOver, q, result, picked, left, busy, toast, btnRef, panel, setPanel, openLeaders, openAskFriend, openDaily, signOut, start, answer, lifeline, next, checkpointChoice, saveMe, setRun, setRunOver, setResult, setUser, onRun: applyRun, flash, theme, toggleTheme, soundOn, toggleSound, uiV2: effectiveUIV2, canUseUIV2, toggleUIV2 };
  if (restoring && !user) {
    return (
      <div className="min-h-screen bg-[#09061A] text-[#F7F5FF] grid place-items-center px-6 text-center">
        <div className="grid gap-3 place-items-center">
          <div className="text-4xl font-extrabold tracking-tight" style={{ fontFamily: "'Bricolage Grotesque', system-ui, sans-serif" }}>
            3<span className="bg-gradient-to-r from-[#FFC832] to-[#FF7A59] bg-clip-text text-transparent">VIA</span><span>-GO</span>
          </div>
          <div className="h-1.5 w-28 overflow-hidden rounded-full bg-white/10">
            <div className="h-full w-1/2 rounded-full bg-gradient-to-r from-[#FFC832] to-[#2EE6A6] animate-pulse" />
          </div>
          <p className="text-xs font-semibold text-white/55">Restoring your session…</p>
        </div>
      </div>
    );
  }

  return (
    <UIV2Provider enabled={effectiveUIV2}>
      {theme === 'v2' ? <V2View {...P} /> : theme === 'classic' ? <ClassicView {...P} /> : <NeoView {...P} />}
      {dailyOpen && user && token && <DailyChallenge user={user} token={token} flash={flash} onUser={u => setUser(u)} onClose={() => setDailyOpen(false)} />}
      <HelpInbox token={token} onRun={applyRun} isAnswering={Boolean(run?.question && !result)} flash={flash} />
      <LiveDuelIncoming
        token={token}
        countryCode={user?.countryCode}
        isMidRun={Boolean((run && run.status === 'active' && !runOver) || dailyOpen)}
        inDuel={panel === 'duel'}
        onRun={applyRun}
        onAccept={code => { setLiveDuelCode(code); setPanel('duel'); }}
        flash={flash}
      />
      <ReturnNudge
        token={token}
        user={user}
        enabled={!run && !result && !runOver && !panel && !dailyOpen && !busy && !prefsStep && Boolean(user?.onboarded)}
        onEnableAlerts={handleEnableNotify}
        onOpenFriends={() => setPanel('friends')}
        onOpenLeaders={() => setPanel('leaders')}
        onOpenRedeem={() => setPanel('redeem')}
        onOpenHistory={() => setPanel('history')}
      />
      {isNigeria(user?.countryCode) && (
        <WeeklyWinnersModal
          token={token}
          user={user}
          enabled={!run && !result && !runOver && !panel && !dailyOpen && !busy && !prefsStep && Boolean(user?.onboarded)}
        />
      )}
      <AnnouncementsModal
        token={token}
        user={user}
        enabled={!run && !result && !runOver && !panel && !dailyOpen && !busy && !prefsStep && Boolean(user?.onboarded)}
        flash={flash}
      />
      {user && token && (!user.onboarded || prefsStep) && (
        <GlobalOnboardingModal
          token={token}
          user={user}
          initialStep={prefsStep ?? (user.isNewAccount ? 'country' : 'categories')}
          onSaved={u => { setUser(u); setPrefsStep(null); }}
          onClose={prefsStep ? () => setPrefsStep(null) : undefined}
          flash={flash}
        />
      )}
      <NigeriaWelcomeModal
        user={user}
        enabled={Boolean(user?.onboarded) && !run && !result && !runOver && !panel && !dailyOpen && !busy && !prefsStep}
        onStartPlay={() => { void start(); }}
      />
      <LadderSetupModal
        open={ladderSetupOpen}
        user={user}
        busy={busy}
        onClose={() => setLadderSetupOpen(false)}
        onStart={opts => { void launchRun(opts); }}
      />
    </UIV2Provider>
  );
}

export type { ViewProps };
export { Sheet, Redeem, Overlays, ThemeToggle, ExplanationCard, LETTERS };

function Stat({ label, value }: { label: string; value: string }) {
  return <div className="rounded-2xl bg-white/10 py-3"><div className="text-xl font-black">{value}</div><div className="text-xs text-white/60">{label}</div></div>;
}

function ExplanationCard({ explanation, source, sourceUrl, share, flash }: { explanation?: string; source?: string; sourceUrl?: string; share?: AnswerShareData; flash?: (m: string) => void }) {
  if (!explanation && !source) return null;
  const href = sourceUrl && /^https?:\/\//i.test(sourceUrl) ? sourceUrl : undefined;
  return (
    <div className="relative mt-4 rounded-2xl border border-white/10 bg-white/5 px-4 py-3 text-left" role="note">
      {share && flash && <div className="absolute right-2 top-2"><QuestionShareButton data={share} flash={flash} /></div>}
      <div className={share && flash ? 'pr-10' : ''}>
        {explanation && (
          <p className="text-sm leading-relaxed text-white/80">
            <span className="font-black text-amber-300">💡 </span>
            {explanation}
            <button
              type="button"
              onClick={() => speakTextAloud(explanation)}
              aria-label="Read explanation aloud"
              title="Listen"
              className="ml-2 inline-flex items-center px-1.5 py-0.5 rounded-md bg-white/10 hover:bg-white/20 text-[11px] font-bold text-amber-300 align-middle active:scale-95 transition"
            >
              🔊
            </button>
          </p>
        )}
        {source && (
          <p className="mt-2 text-[11px] text-white/45">
            Source:{' '}
            {href ? (
              <a href={href} target="_blank" rel="noopener noreferrer" className="underline decoration-white/25 underline-offset-2 hover:text-white/75">{source}</a>
            ) : source}
          </p>
        )}
      </div>
    </div>
  );
}

function Sheet({ title, onClose, children }: { title: React.ReactNode; onClose: () => void; children: React.ReactNode }) {
  const v2 = useUIV2();
  if (v2) return <AnimatedSheet title={title} onClose={onClose}>{children}</AnimatedSheet>;
  return createPortal(
    <div className="fixed inset-0 bg-black/60 flex items-end sm:items-center justify-center z-[75]" onClick={onClose}>
      <div className="w-full max-w-md bg-slate-900 text-white rounded-t-3xl sm:rounded-3xl p-5 max-h-[85dvh] overflow-y-auto pb-[calc(1.25rem+env(safe-area-inset-bottom,0px))]" onClick={e => e.stopPropagation()}>
        <div className="flex justify-between items-center mb-3"><h3 className="v2-sheet-title text-lg font-black">{title}</h3><button onClick={onClose} className="min-h-[44px] min-w-[44px]">✕</button></div>
        {children}
      </div>
    </div>,
    document.body,
  );
}

function Redeem({ token, user, isV2, onDone, onHistory, onClose }: { token: string; user: TUser; isV2?: boolean; onDone: (u: TUser, naira: number, network: string) => void; onHistory: () => void; onClose: () => void }) {
  const recentPhones = user.rewardPhones || [];
  const [phone, setPhone] = useState(() => recentPhones[0]?.phone || '');
  const [network, setNetwork] = useState(() => recentPhones[0]?.network || 'MTN');
  const MIN_PACKS = 2;
  const [packs, setPacks] = useState(MIN_PACKS);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const maxPacks = Math.floor(user.coins / 1000);
  const canRedeem = maxPacks >= MIN_PACKS;
  const submit = async () => {
    setBusy(true); setErr('');
    try { const r = await api<{ naira: number; user: TUser }>('redeem', { token, body: { phone, network, coins: packs * 1000 } }); onDone(r.user, r.naira, network); }
    catch (e: any) { setErr(e.message); }
    setBusy(false);
  };
  const readyNaira = canRedeem ? maxPacks * NAIRA_PER_1000 : 0;
  return (
    <Sheet title={isV2 ? 'My rewards' : 'Redeem airtime'} onClose={onClose}>
      {isV2 ? (
        <div className="relative overflow-hidden mb-3 p-5 rounded-[22px] bg-gradient-to-br from-[#FFD447] via-[#FFB82E] to-[#FF9F38] text-[#140E2E] shadow-lg shadow-amber-500/20">
          <Smartphone className="pointer-events-none absolute -right-4 -bottom-5 w-28 h-28 text-[#140E2E] opacity-[0.05] -rotate-12" strokeWidth={1.4} />
          <div className="flex justify-between text-xs font-extrabold opacity-80">
            <span>{readyNaira > 0 ? 'Ready to redeem' : 'Minimum airtime reward'}</span>
            <button onClick={onHistory} className="underline font-extrabold">History →</button>
          </div>
          <div className="v2-font-disp text-4xl font-extrabold leading-none my-1.5">₦{(readyNaira > 0 ? readyNaira : 200).toLocaleString()}</div>
          <div className="text-xs font-bold opacity-85">
            {readyNaira > 0 ? `Uses ${(maxPacks * 1000).toLocaleString()} of your ${user.coins.toLocaleString()} coins · Min ₦200` : `${(2000 - user.coins).toLocaleString()} more coins to unlock ₦200 minimum`}
          </div>
        </div>
      ) : (
        <>
          <div className="flex items-center justify-between gap-2"><p className="text-sm text-white/70">1,000 coins = ₦{NAIRA_PER_1000} airtime · Min ₦200.</p><button onClick={onHistory} className="text-xs font-bold text-amber-300 underline shrink-0">My rewards</button></div>
          <AirtimeProgress coins={user.coins} className="mt-2" />
        </>
      )}
      {!canRedeem ? null : (
        <div className="mt-4 grid gap-3">
          <div className="grid gap-2">
            <label htmlFor="redeem-phone" className="text-xs font-bold text-white/70">Phone number</label>
            <input id="redeem-phone" value={phone} onChange={e => setPhone(e.target.value)} inputMode="tel" autoComplete="tel" placeholder="080XXXXXXXX" className="min-h-[48px] rounded-xl bg-white/10 px-3 outline-none" />
            {recentPhones.length > 0 && (
              <div className="rounded-xl border border-emerald-400/20 bg-emerald-500/10 p-2.5">
                <div className="text-[10px] font-black uppercase tracking-wider text-emerald-300">Recent numbers</div>
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  {recentPhones.map(p => (
                    <button key={p.phone} type="button" onClick={() => { setPhone(p.phone); setNetwork(p.network); }}
                      className={`min-h-[34px] rounded-lg px-2.5 text-[11px] font-bold ${phone === p.phone ? 'bg-emerald-400 text-slate-900' : 'bg-white/10 text-white/80'}`}>
                      {p.phone} · {p.network}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
          <select value={network} onChange={e => setNetwork(e.target.value)} className="min-h-[48px] rounded-xl bg-slate-800 px-3">{['MTN', 'Airtel', 'Glo', '9mobile'].map(n => <option key={n}>{n}</option>)}</select>
          <label className="text-sm">Amount: ₦{(packs * 100).toLocaleString()} ({(packs * 1000).toLocaleString()} coins)
            {maxPacks > MIN_PACKS && (
              <input type="range" min={MIN_PACKS} max={maxPacks} value={packs} onChange={e => setPacks(+e.target.value)} className="w-full" />
            )}
          </label>
          {err && <p className="text-red-400 text-sm">{err}</p>}
          <button disabled={busy} onClick={submit} className="min-h-[52px] rounded-2xl bg-amber-400 text-slate-900 font-black disabled:opacity-50">Request airtime</button>
        </div>
      )}
    </Sheet>
  );
}

interface ViewProps {
  token: string | null; user: TUser | null; run: RunState | null; runOver: RunState | null; q: Question | undefined;
  result: AnswerRes | null; picked: number | null; left: number; busy: boolean; toast: string;
  btnRef: React.RefObject<HTMLDivElement>; panel: null | 'leaders' | 'redeem' | 'invite' | 'reward' | 'history' | 'state' | 'challenge' | 'duel' | 'admin' | 'settings' | 'feedback' | 'hearts' | 'guide' | 'mastery' | 'friends' | 'askFriend' | 'promo' | 'chats'; setPanel: (p: null | 'leaders' | 'redeem' | 'invite' | 'reward' | 'history' | 'state' | 'challenge' | 'duel' | 'admin' | 'settings' | 'feedback' | 'hearts' | 'guide' | 'mastery' | 'friends' | 'askFriend' | 'promo' | 'chats') => void;
  openLeaders: () => void; openAskFriend: () => void; openPrefs: (step: 'country' | 'categories') => void; onRun: (s: RunState) => void; shareRun: () => void; reward: { naira: number; network: string } | null; setReward: (r: { naira: number; network: string } | null) => void; challengeCode: string; setChallengeCode: (c: string) => void; liveDuelCode: string; setLiveDuelCode: (c: string) => void; openRate: (stars: number) => void; initRating: number; signOut: () => void; start: () => void; answer: (c: number) => void;
  checkpointChoice: (c: 'bank' | 'push') => void; saveMe: () => void;
  lifeline: (t: 'fifty' | 'skip' | 'freeze') => void; reportQuestion: (qid: number) => void; ackPaidAlert: (id: number, openShare?: { naira: number; network: string }) => void; shareMilestoneForLifeline: (level: number) => void; notifyOn: boolean; handleToggleNotify: () => Promise<boolean>; next: () => void; setRun: (r: RunState | null) => void; setRunOver: (r: RunState | null) => void; setResult: (r: AnswerRes | null) => void;
  setUser: (u: TUser) => void; flash: (m: string) => void; theme: 'classic' | 'neo' | 'v2'; setTheme: (t: 'classic' | 'neo' | 'v2') => void; toggleTheme: () => void; colorMode: 'dark' | 'light'; setColorMode: (m: 'dark' | 'light') => void; toggleColorMode: () => void; saveRun: () => void; soundOn: boolean; toggleSound: () => void; musicOn: boolean; toggleMusic: () => void; musicVol: number; changeMusicVol: (v: number) => void; voiceOn: boolean; toggleVoice: () => void; readAloudOn: boolean; toggleReadAloud: () => void; openDaily: () => void; uiV2: boolean; canUseUIV2: boolean; toggleUIV2: () => void;
}

function ThemeToggle({ theme, onToggle, soundOn, onSound }: { theme: 'classic' | 'neo' | 'v2'; onToggle: () => void; soundOn: boolean; onSound: () => void }) {
  const cls = 'fixed bottom-4 z-40 min-h-[44px] px-4 rounded-full bg-black/60 backdrop-blur border border-white/20 text-xs font-bold text-white shadow-lg';
  return (
    <>
      <button onClick={onToggle} className={`${cls} left-4`}>{theme === 'neo' ? '🎨 Classic UI' : '✨ New UI'}</button>
      <button onClick={onSound} aria-label={soundOn ? 'Mute sound' : 'Unmute sound'} className={`${cls} right-4`}>{soundOn ? '🔊 Sound on' : '🔇 Sound off'}</button>
      <MusicControl />
    </>
  );
}

function MusicControl() {
  const [on, setOn] = useState(isMusicOn());
  const [volume, setVolume] = useState(getMusicVolume());
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const close = (e: PointerEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('pointerdown', close);
    return () => document.removeEventListener('pointerdown', close);
  }, [open]);

  const toggle = () => { const next = !on; setMusicOn(next); setOn(next); };
  const change = (v: number) => { setMusicVolume(v); setVolume(v); };

  return (
    <div ref={rootRef} className="fixed bottom-20 right-4 z-40 flex flex-col items-end">
      {open && (
        <div className="mb-2 w-64 rounded-2xl border border-white/20 bg-black/90 p-4 text-white shadow-2xl backdrop-blur">
          <div className="flex items-center justify-between gap-3">
            <div>
              <p className="text-xs font-black">Background music</p>
              <p className="text-[10px] text-white/50">Subtle ambient loop</p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={on}
              aria-label={on ? 'Turn background music off' : 'Turn background music on'}
              onClick={toggle}
              className={`relative h-7 w-12 shrink-0 rounded-full transition-colors ${on ? 'bg-amber-400' : 'bg-white/20'}`}
            >
              <span className={`absolute top-1 h-5 w-5 rounded-full bg-white shadow transition-all ${on ? 'left-6' : 'left-1'}`} />
            </button>
          </div>
          <label htmlFor="music-volume" className="mt-4 flex items-center justify-between text-[11px] text-white/60">
            <span>Volume</span>
            <span className="font-mono text-white/80">{Math.round(volume * 100)}%</span>
          </label>
          <input
            id="music-volume"
            type="range"
            min={0}
            max={100}
            step={1}
            value={Math.round(volume * 100)}
            onChange={e => change(Number(e.target.value) / 100)}
            className="mt-1 w-full accent-amber-400"
          />
        </div>
      )}
      <button
        type="button"
        onClick={() => setOpen(o => !o)}
        aria-label="Background music settings"
        aria-expanded={open}
        className={`grid h-11 w-11 place-items-center rounded-full border border-white/20 bg-black/60 text-lg shadow-lg backdrop-blur transition-colors ${on ? 'text-amber-300' : 'text-white/40 grayscale'}`}
      >
        🎵
      </button>
    </div>
  );
}

function ClassicView(P: ViewProps) {
  const { token, user, run, runOver, q, result, picked, left, busy, btnRef, setPanel, openLeaders, openAskFriend, openDaily, shareRun, signOut, start, answer, lifeline, next, checkpointChoice, saveMe, setRun, setRunOver, setResult, onRun, flash } = P;
  const resultRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (result) resultRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }, [result]);

  return (
    <div className="min-h-screen bg-gradient-to-b from-indigo-950 via-violet-950 to-slate-950 text-white font-sans">
      <header className="flex items-center justify-between px-4 py-3 max-w-xl mx-auto">
        <div className="flex items-center gap-3">
          <a href="/" className="text-2xl font-black tracking-tight">3<span className="text-amber-400">VIA</span>-GO</a>
          <a href="/" className="hidden sm:inline text-xs px-2.5 py-1 rounded-full bg-white/10">← YesOrNo</a>
          <a href="/fanzone" className="hidden sm:inline text-xs px-2.5 py-1 rounded-full bg-white/10">⚽ FanZone</a>
        </div>
        {user && (
          <div className="flex items-center gap-1.5 sm:gap-2">
            <button onClick={() => setPanel('invite')} className="min-h-[44px] px-2.5 rounded-full bg-white/10 text-sm" aria-label="Invite friends">🎁</button>
            <button onClick={openLeaders} className="min-h-[44px] px-2.5 rounded-full bg-white/10 text-sm">🏆</button>
            <button onClick={openLeaders} className="min-h-[44px] px-2.5 rounded-full bg-amber-400 text-slate-900 font-bold text-sm">⭐ {(user.totalPoints ?? user.coins).toLocaleString()}</button>
            <NotificationBell
              token={token}
              user={user}
              onOpenFriends={() => setPanel('friends')}
              onOpenHistory={() => setPanel('history')}
              onUser={P.setUser}
              ackPaidAlert={P.ackPaidAlert}
              flash={flash}
              className="bg-white/10"
            />
            <AvatarMenu user={user} onOpen={p => setPanel(p)} onSignOut={signOut} />
          </div>
        )}
      </header>

      <main className="max-w-xl mx-auto px-4 pb-10">
        {!user && (
          <section className="text-center pt-12">
            <h1 className="text-4xl font-black">Climb. Answer. <span className="text-amber-400">Rule the ranks.</span></h1>
            <p className="mt-3 text-white/70">15 levels from easy to genius. Culture, football, music, movies, science and more. Earn points on every correct answer.</p>
            <div className="mt-8 flex justify-center" ref={btnRef} />
            <p className="mt-4 text-xs text-white/40">Sign in with Google to play.</p>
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
            />
          </section>
        )}

        {user && !q && !runOver && (
          <section className="text-center pt-10">
            <p className="text-white/60">Welcome, {user.name.split(' ')[0]}</p>
            <WeeklyPrizeBanner token={token} user={user} />
            <div className="mt-4 grid grid-cols-3 gap-3 text-center">
              <Stat label="Best level" value={`${user.bestLevel}/15`} />
              <Stat label="Correct" value={String(user.totalCorrect)} />
              <Stat label="Points" value={(user.totalPoints ?? user.coins).toLocaleString()} />
              <Stat label="Day streak" value={`🔥${user.streak}`} />
              <Stat label="Invited" value={String(user.referrals)} />
            </div>
            <button disabled={busy} onClick={start} className="mt-8 w-full min-h-[56px] rounded-2xl bg-amber-400 text-slate-900 text-xl font-black active:scale-95 transition disabled:opacity-50">
              {busy ? 'Loading…' : 'Play'}
            </button>
            <button onClick={openDaily} className="mt-3 flex w-full min-h-[60px] items-center justify-between rounded-2xl border border-white/15 bg-white/5 px-4 text-left active:scale-[.99] transition">
              <span>
                <span className="block text-base font-black">📅 Daily Challenge</span>
                <span className="block text-xs text-white/55">5 questions · same for everyone</span>
              </span>
              <span className="rounded-full bg-amber-400/15 px-3 py-1 text-xs font-bold text-amber-300">🔥 {user.dailyStreak ?? 0}</span>
            </button>
            <button onClick={() => setPanel('mastery')} className="mt-3 flex w-full min-h-[60px] items-center justify-between rounded-2xl border border-amber-400/25 bg-amber-400/10 px-4 text-left active:scale-[.99] transition">
              <span>
                <span className="block text-base font-black">🎓 Category Mastery</span>
                <span className="block text-xs text-white/55">Track your badges across {CATEGORIES.length} categories</span>
              </span>
              <span className="text-xs font-bold text-amber-300">View →</span>
            </button>
            <p className="mt-4 text-xs text-white/50">Wrong answer ends the run — your next run restarts from your last checkpoint (levels 5 and 10). Points you earn are always yours.</p>
          </section>
        )}

        {user && q && (
          <section className="pt-2">
            <div className="flex items-center justify-between text-sm">
              <span className="px-3 py-1 rounded-full bg-white/10">Level {run!.level}/{run!.maxLevel}</span>
              <span className="text-white/60">{q.category}</span>
              <span className={`font-mono font-bold ${left <= 5 ? 'text-red-400' : ''}`}>{left}s</span>
            </div>
            <div className="mt-2 h-2 bg-white/10 rounded-full overflow-hidden"><div className="h-full bg-amber-400 transition-all" style={{ width: `${(left / run!.seconds) * 100}%` }} /></div>
            <div className="mt-1 flex gap-1">{Array.from({ length: run!.maxLevel }).map((_, i) => <span key={i} title={i + 1 === user!.bestLevel ? `Personal best: Level ${user!.bestLevel}` : undefined} className={`h-1 flex-1 rounded ${i < run!.level - 1 ? 'bg-emerald-400' : i === run!.level - 1 ? 'bg-amber-400' : 'bg-white/10'} ${(i + 1) % 5 === 0 ? 'ring-1 ring-white/40' : ''} ${i + 1 === user!.bestLevel ? 'ring-2 ring-fuchsia-300/80' : ''}`} />)}</div>
            {(run!.combo ?? 0) >= 2 && (
              <div className="mt-3 inline-flex items-center gap-1.5 rounded-full border border-orange-400/35 bg-orange-500/15 px-3 py-1 text-xs font-black text-orange-200">
                🔥 {run!.combo} in a row
                <span className="font-bold text-orange-300/80">{(run!.combo ?? 0) >= 3 ? '· +5 bonus active' : '· 1 more for +5'}</span>
              </div>
            )}
            {(run!.nextMult ?? 0) >= 2 && (
              <div className="mt-3 inline-flex items-center gap-1.5 rounded-full border border-fuchsia-400/40 bg-fuchsia-500/20 px-3 py-1 text-xs font-black text-fuchsia-200">
                🔥 2× next answer
              </div>
            )}

            {run!.checkpoint && !result ? (
              <CheckpointCard
                checkpoint={run!.checkpoint}
                busy={busy}
                onBank={() => checkpointChoice('bank')}
                onPush={() => checkpointChoice('push')}
              />
            ) : (
              <>
                <h2 className="mt-6 text-xl font-bold leading-snug min-h-[5rem]">{q.text}</h2>
                <div className="mt-4 grid gap-3">
                  {q.options.map((o, i) => {
                    let cls = 'bg-white/10 border-white/10';
                    if (result) {
                      if (i === result.correctIndex) cls = 'bg-emerald-500 border-emerald-300';
                      else if (i === picked) cls = 'bg-red-500 border-red-300';
                      else cls = 'bg-white/5 opacity-50 border-white/5';
                    } else if (run?.help?.status === 'answered' && run.help.answerIndex === i) {
                      cls += ' ring-2 ring-emerald-400/80';
                    }
                    return (
                      <button key={i} disabled={o.removed || busy || !!result} onClick={() => answer(i)}
                        className={`min-h-[56px] text-left px-4 rounded-2xl border font-semibold flex items-center gap-3 active:scale-[.98] transition ${cls} ${o.removed ? 'opacity-20' : ''}`}>
                        <span className="w-7 h-7 shrink-0 rounded-full bg-black/30 grid place-items-center text-sm">{LETTERS[i]}</span>
                        <span>{o.removed ? '—' : o.text}</span>
                      </button>
                    );
                  })}
                </div>

                <FriendHelpStatus token={token} run={run} onRun={onRun} flash={flash} />

                {!result ? (
                  <div className="mt-5 grid grid-cols-3 gap-2">
                    <button disabled={busy || q.options.some(o => o.removed)} onClick={() => lifeline('fifty')} className="min-h-[48px] rounded-xl bg-white/10 text-xs disabled:opacity-40">✂️ 50:50<div className="text-amber-300">⭐30</div></button>
                    <button disabled={busy || !!run?.help || run?.paused} onClick={openAskFriend} className="min-h-[48px] rounded-xl bg-white/10 text-xs disabled:opacity-40">👥 Ask<div className="text-amber-300">{run?.helpUsed ? '⭐10' : 'FREE'}</div></button>
                    <button disabled={busy} onClick={() => lifeline('skip')} className="min-h-[48px] rounded-xl bg-white/10 text-xs disabled:opacity-40">⏭️ Skip<div className="text-amber-300">⭐60</div></button>
                  </div>
                ) : (
                  <div className="mt-5 text-center" ref={resultRef}>
                    <p className="text-lg font-bold">
                      {result.correct ? <>Correct! <AnimatedNumber value={result.earned} prefix="+" suffix=" pts" /></> : result.timedOut ? "Time's up!" : 'Wrong answer'}
                    </p>
                    {result.champion && <ChampionBanner repeat={!!result.championRepeat} />}
                    {result.correct && ((result.speedBonus ?? 0) > 0 || (result.comboBonus ?? 0) > 0 || (result.doubleBonus ?? 0) > 0) && (
                      <div className="mt-2 flex justify-center gap-2 flex-wrap text-xs font-bold">
                        {(result.speedBonus ?? 0) > 0 && <span className="px-2.5 py-0.5 rounded-full bg-amber-400/20 text-amber-300">⚡ Fast +{result.speedBonus}</span>}
                        {(result.comboBonus ?? 0) > 0 && <span className="px-2.5 py-0.5 rounded-full bg-orange-500/25 text-orange-300">🔥 Combo +{result.comboBonus}</span>}
                        {(result.doubleBonus ?? 0) > 0 && <span className="px-2.5 py-0.5 rounded-full bg-fuchsia-500/25 text-fuchsia-200">🔥 Push 2× +{result.doubleBonus}</span>}
                      </div>
                    )}
                    {result.masteryUp && <MasteryUpCard up={result.masteryUp} />}
                    {result.state.checkpoint && (
                      <CheckpointCard
                        checkpoint={result.state.checkpoint}
                        chest={result.chest}
                        busy={busy}
                        onBank={() => checkpointChoice('bank')}
                        onPush={() => checkpointChoice('push')}
                      />
                    )}
                    {result.saveMe?.available && (
                      <SaveMeCard offer={result.saveMe} coins={result.state.user.coins} busy={busy} onSave={saveMe} />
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
                      />
                    )}
                    <ExplanationCard explanation={result.explanation} source={result.source} sourceUrl={result.sourceUrl}
                      share={{ user: user!, category: q.category, text: q.text, options: q.options, correctIndex: result.correctIndex, picked, correct: result.correct, timedOut: result.timedOut, explanation: result.explanation, source: result.source, sourceUrl: result.sourceUrl, context: `Level ${run!.level}` }}
                      flash={flash} />
                    {result.state.status === 'active' && !result.state.checkpoint && <button onClick={next} className="mt-3 w-full min-h-[52px] rounded-2xl bg-amber-400 text-slate-900 font-black">Next question</button>}
                  </div>
                )}
              </>
            )}
          </section>
        )}
      </main>

      <Overlays P={P} />
    </div>
  );
}

function Overlays({ P }: { P: ViewProps }) {
  const { user, token, panel, setPanel, setUser, flash, toast, reward, setReward, challengeCode, setChallengeCode, run, onRun } = P;
  const v2 = useUIV2();
  const [duelTarget, setDuelTarget] = useState<DuelTarget | null>(null);
  return (
    <>
      {panel === 'leaders' && (
        <LeaderboardSheet
          isV2={P.theme === 'v2'}
          currentUserName={user?.name}
          currentUserCountry={user?.countryCode}
          onPlay={() => { setPanel(null); P.start(); }}
          onClose={() => setPanel(null)}
          token={token}
          currentUserId={user?.id}
          flash={flash}
          onChallenge={target => { setDuelTarget(target); setPanel('duel'); }}
        />
      )}
      {panel === 'friends' && user && token && <FriendsSheet token={token} user={user} onClose={() => setPanel(null)} flash={flash} />}
      {panel === 'askFriend' && user && token && run && <AskFriendSheet token={token} user={user} run={run} onRun={onRun} onClose={() => setPanel(null)} onOpenFriends={() => setPanel('friends')} flash={flash} />}
      {panel === 'reward' && user && reward && <RewardCardSheet user={user} reward={reward} onClose={() => setPanel(null)} flash={flash} />}
      {panel === 'invite' && user && <InviteSheet user={user} isV2={P.theme === 'v2'} onOpenPromo={() => setPanel('promo')} onClose={() => setPanel(null)} flash={flash} />}
      {panel === 'promo' && user && <PromoKitSheet user={user} onClose={() => setPanel(null)} flash={flash} />}
      {panel === 'chats' && user && token && <ChatsInboxSheet token={token} onOpenFriends={() => setPanel('friends')} onClose={() => setPanel(null)} flash={flash} />}
      {panel === 'redeem' && user && token && <RewardsHistorySheet token={token} onShare={r => { setReward(r); setPanel('reward'); }} onClose={() => setPanel(null)} />}
      {panel === 'history' && user && token && <RewardsHistorySheet token={token} onShare={r => { setReward(r); setPanel('reward'); }} onClose={() => setPanel(null)} />}
      {panel === 'state' && user && token && <StatePickerSheet token={token} current={user.state || ''} onSaved={u => setUser(u)} onClose={() => setPanel(null)} flash={flash} />}
      {panel === 'challenge' && user && token && <FriendChallenge token={token} user={user} initialCode={challengeCode || undefined} onUser={u => setUser(u)} onClose={() => { setChallengeCode(''); setPanel(null); }} flash={flash} />}
      {panel === 'duel' && user && token && (
        <DuelSetupSheet
          key={P.liveDuelCode || 'lobby'}
          token={token}
          user={user}
          target={duelTarget}
          initialCode={P.liveDuelCode || undefined}
          onUser={u => setUser(u)}
          onClose={() => { setDuelTarget(null); P.setLiveDuelCode(''); setPanel(null); }}
          flash={flash}
        />
      )}
      {panel === 'hearts' && user && token && <HeartsSheet token={token} user={user} onUser={u => setUser(u)} onClose={() => setPanel(null)} flash={flash} />}
      {panel === 'guide' && user && <GuideSheet user={user} onFeedback={() => setPanel('feedback')} onClose={() => setPanel(null)} flash={flash} />}
      {panel === 'mastery' && user && token && <CategoryMastery token={token} onClose={() => setPanel(null)} />}
      {panel === 'feedback' && user && token && <FeedbackSheet token={token} user={user} initialRating={P.initRating} onUser={u => setUser(u)} onClose={() => setPanel(null)} flash={flash} />}
      {panel === 'admin' && <AdminPanel user={user} token={token} isV2={P.theme === 'v2'} onClose={() => setPanel(null)} flash={flash} />}
      {panel === 'settings' && <SettingsSheet user={user} onEditPrefs={P.openPrefs} theme={P.theme} colorMode={P.colorMode} onSetColorMode={P.setColorMode} isAdmin={user?.isAdmin} onSetTheme={P.setTheme} onToggleTheme={P.toggleTheme} soundOn={P.soundOn} onToggleSound={P.toggleSound} musicOn={P.musicOn} onToggleMusic={P.toggleMusic} musicVol={P.musicVol} onMusicVol={P.changeMusicVol} voiceOn={P.voiceOn} onToggleVoice={P.toggleVoice} readAloudOn={P.readAloudOn} onToggleReadAloud={P.toggleReadAloud} notifyOn={P.notifyOn} onToggleNotify={P.handleToggleNotify} uiV2={P.uiV2} canUseUIV2={P.canUseUIV2} onToggleUIV2={P.toggleUIV2} onClose={() => setPanel(null)} />}
      {v2 ? (
        <AnimatePresence mode="wait">
          {toast && (
            <motion.div
              key={toast}
              role="status"
              aria-live="polite"
              initial={{ opacity: 0, y: 14, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 8, scale: 0.98 }}
              transition={{ duration: 0.22, ease: EASE_OUT }}
              className="pointer-events-none fixed bottom-6 left-1/2 z-[70] max-w-[calc(100vw-2rem)] -translate-x-1/2 break-words rounded-full border border-white/10 bg-black/85 px-4 py-2 text-center text-sm shadow-2xl backdrop-blur"
            >
              {toast}
            </motion.div>
          )}
        </AnimatePresence>
      ) : toast && <div role="status" aria-live="polite" className="pointer-events-none fixed bottom-6 left-1/2 z-[70] max-w-[calc(100vw-2rem)] -translate-x-1/2 break-words rounded-full bg-black/80 px-4 py-2 text-center text-sm shadow-lg">{toast}</div>}
    </>
  );
}
