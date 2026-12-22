import { useEffect, useRef, useState } from 'react';
import { api } from './TriviaApp';
import type { TUser } from './TriviaApp';
import type { NotificationsData } from './Notifications';
import { MIN_REDEEM_COINS, MIN_REDEEM_NAIRA } from './AirtimeProgress';
import { isNigeria } from './countries';

type NudgeAction = 'friends' | 'leaders' | 'redeem' | 'history';
type NudgeTone = 'amber' | 'orange' | 'emerald' | 'sky';

interface NudgeItem {
  ackKeys: string[];
  action?: NudgeAction;
  actionLabel?: string;
  body: string;
  icon: string;
  key: string;
  title: string;
  tone: NudgeTone;
}

interface NudgeContent {
  alertIds: number[];
  items: NudgeItem[];
}

interface NudgePayload extends NudgeContent {
  userId: string;
}

const ACK_PREFIX = '3via_return_nudge_v1_';
const ACK_TTL_MS = 45 * 86400 * 1000;
const AIRTIME_COIN_GAP = 100;
const NOTIFY_OFF_SUPPRESS_MS = 7 * 86400 * 1000;
const TONES: Record<NudgeTone, { card: string; icon: string; title: string; action: string }> = {
  amber: { card: 'border-amber-400/30 bg-amber-400/10', icon: 'bg-amber-400/15 text-amber-200', title: 'text-amber-200', action: 'bg-amber-400 text-slate-900' },
  orange: { card: 'border-orange-400/30 bg-orange-500/10', icon: 'bg-orange-400/15 text-orange-200', title: 'text-orange-200', action: 'bg-orange-400 text-slate-900' },
  emerald: { card: 'border-emerald-400/30 bg-emerald-500/10', icon: 'bg-emerald-400/15 text-emerald-200', title: 'text-emerald-200', action: 'bg-emerald-400 text-slate-900' },
  sky: { card: 'border-sky-400/30 bg-sky-500/10', icon: 'bg-sky-400/15 text-sky-200', title: 'text-sky-200', action: 'bg-sky-400 text-slate-900' },
};

function readAcknowledged(userId: string): Record<string, number> {
  try {
    const raw = JSON.parse(localStorage.getItem(ACK_PREFIX + userId) || '{}');
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
    const cutoff = Date.now() - ACK_TTL_MS;
    const out: Record<string, number> = {};
    for (const [key, at] of Object.entries(raw)) {
      if (typeof at === 'number' && at >= cutoff) out[key] = at;
    }
    return out;
  } catch {
    return {};
  }
}

function markAcknowledged(userId: string, keys: string[]) {
  if (!keys.length) return;
  try {
    const ack = readAcknowledged(userId);
    const now = Date.now();
    for (const key of keys) ack[key] = now;
    localStorage.setItem(ACK_PREFIX + userId, JSON.stringify(ack));
  } catch { /* storage can be unavailable in private modes */ }
}

function notifyPromptRecentlyDisabled(userId: string) {
  try {
    const offAt = Number(localStorage.getItem('3via_notify_off_at_' + userId) || 0);
    return offAt > Date.now() - NOTIFY_OFF_SUPPRESS_MS;
  } catch {
    return false;
  }
}

function plural(n: number, singular: string, pluralForm = singular + 's') {
  return `${n.toLocaleString()} ${n === 1 ? singular : pluralForm}`;
}

function buildNudge(data: NotificationsData, coins: number, ng: boolean): NudgeContent {
  const items: NudgeItem[] = [];
  const alertIds: number[] = [];
  const requests = data.requests || [];
  const alerts = data.alerts || [];
  const friendTotal = Math.max(Number(data.friendRequestsTotal || 0), requests.length);

  if (friendTotal > 0 && requests.length > 0) {
    const first = requests[0];
    const remaining = friendTotal - 1;
    items.push({
      key: 'friends:' + requests.map(r => r.requestId).join(','),
      ackKeys: requests.map(r => `friend:${r.requestId}`),
      icon: '👥',
      title: friendTotal === 1 ? 'New friend request' : `${plural(friendTotal, 'friend request')} waiting`,
      body: remaining > 0
        ? `${first.user.name} and ${plural(remaining, 'other')} want to be friends.`
        : `${first.user.name} wants to be friends.`,
      action: 'friends',
      actionLabel: friendTotal === 1 ? 'View request' : 'View requests',
      tone: 'sky',
    });
  }

  const rankAlert = alerts.find(a => a.kind === 'rank');
  if (rankAlert) {
    alertIds.push(rankAlert.id);
    items.push({
      key: `rank:${rankAlert.id}`,
      ackKeys: [`rank:${rankAlert.id}`],
      icon: '📉',
      title: rankAlert.title,
      body: rankAlert.body,
      action: 'leaders',
      actionLabel: 'View leaderboard',
      tone: 'orange',
    });
  }

  const otherAlert = alerts.find(a => a.kind !== 'rank');
  if (otherAlert) {
    alertIds.push(otherAlert.id);
    items.push({
      key: `alert:${otherAlert.id}`,
      ackKeys: [`alert:${otherAlert.id}`],
      icon: otherAlert.kind === 'friend_accept' ? '🤝' : '🔔',
      title: otherAlert.title,
      body: otherAlert.body,
      action: otherAlert.kind === 'friend_accept' ? 'friends' : undefined,
      actionLabel: otherAlert.kind === 'friend_accept' ? 'View friends' : undefined,
      tone: 'emerald',
    });
  }

  const paid = ng ? (data.paid || []) : [];
  if (paid.length > 0) {
    const latest = paid[0];
    const amount = Number(latest.naira || 0);
    const weekly = latest.kind === 'weekly';
    items.push({
      key: 'paid:' + paid.map(p => p.id).join(','),
      ackKeys: paid.map(p => `paid:${p.id}`),
      icon: weekly ? '🏆' : '📱',
      title: paid.length > 1 ? `${plural(paid.length, 'payout')} sent` : weekly ? 'Weekly prize paid' : 'Airtime paid',
      body: paid.length > 1
        ? `${plural(paid.length, 'reward')} have landed in My Rewards.`
        : `₦${amount.toLocaleString()} ${latest.network} ${weekly ? 'weekly prize' : 'airtime'} has been sent.`,
      action: 'history',
      actionLabel: 'View reward',
      tone: 'emerald',
    });
  }

  const safeCoins = Math.max(0, Math.floor(Number(coins) || 0));
  const remaining = MIN_REDEEM_COINS - safeCoins;
  if (ng && safeCoins > 0 && remaining > 0 && remaining <= AIRTIME_COIN_GAP) {
    const today = new Date();
    const day = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
    items.push({
      key: `airtime:near:${day}`,
      ackKeys: [`airtime:near:${day}`],
      icon: '📱',
      title: `${plural(remaining, 'coin')} from ₦${MIN_REDEEM_NAIRA} airtime`,
      body: `Keep playing — you're closing in on your next airtime reward.`,
      action: 'redeem',
      actionLabel: 'View progress',
      tone: 'amber',
    });
  }

  return { items, alertIds: [...new Set(alertIds)] };
}

export function ReturnNudge({ token, user, enabled, onDismiss, onEnableAlerts, onOpenFriends, onOpenLeaders, onOpenRedeem, onOpenHistory }: {
  token: string | null;
  user: TUser | null;
  enabled: boolean;
  onDismiss?: () => void;
  onEnableAlerts: () => Promise<boolean>;
  onOpenFriends: () => void;
  onOpenLeaders: () => void;
  onOpenRedeem: () => void;
  onOpenHistory: () => void;
}) {
  const [nudge, setNudge] = useState<NudgePayload | null>(null);
  const [visible, setVisible] = useState(() => document.visibilityState === 'visible');
  const [refreshKey, setRefreshKey] = useState(0);
  const [enabling, setEnabling] = useState(false);
  const hiddenAt = useRef(0);
  const coinsRef = useRef(user?.coins ?? 0);
  coinsRef.current = user?.coins ?? 0;

  useEffect(() => { setNudge(null); }, [user?.id]);

  useEffect(() => {
    const onVisibility = () => {
      const nextVisible = document.visibilityState === 'visible';
      setVisible(nextVisible);
      if (!nextVisible) {
        hiddenAt.current = Date.now();
        return;
      }
      if (!hiddenAt.current || Date.now() - hiddenAt.current >= 1200) {
        hiddenAt.current = 0;
        setRefreshKey(k => k + 1);
      }
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => document.removeEventListener('visibilitychange', onVisibility);
  }, []);

  useEffect(() => {
    if (!token || !user || !enabled || !visible) return;
    if (typeof Notification === 'undefined') { setNudge(null); return; }
    const pushOn = Boolean(user.notifyOptIn) && Notification.permission === 'granted';
    if (!pushOn && notifyPromptRecentlyDisabled(user.id)) { setNudge(null); return; }
    let alive = true;
    api<NotificationsData>('notifications', { token })
      .then(data => {
        if (!alive) return;
        const ack = readAcknowledged(user.id);
        const built = buildNudge(data, coinsRef.current, isNigeria(user.countryCode));
        const items = built.items.filter(item => !item.ackKeys.every(key => ack[key]));
        setNudge(items.length ? { items, alertIds: built.alertIds, userId: user.id } : null);
      })
      .catch(() => undefined);
    return () => { alive = false; };
  }, [token, user, enabled, visible, refreshKey]);

  const acknowledge = () => {
    if (!user || !nudge) return;
    markAcknowledged(user.id, nudge.items.flatMap(item => item.ackKeys));
    if (token && nudge.alertIds.length) {
      void api('notifications_read', { token, body: { ids: nudge.alertIds } }).catch(() => undefined);
    }
    setNudge(null);
    onDismiss?.();
  };

  const openAction = (action: NudgeAction) => {
    acknowledge();
    if (action === 'friends') onOpenFriends();
    else if (action === 'leaders') onOpenLeaders();
    else if (action === 'redeem') onOpenRedeem();
    else onOpenHistory();
  };

  const enableAlerts = async () => {
    if (enabling) return;
    setEnabling(true);
    try {
      const on = await onEnableAlerts();
      if (on) acknowledge();
    } catch { /* keep the prompt open so the player can try again */ }
    finally { setEnabling(false); }
  };

  useEffect(() => {
    if (!nudge) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') acknowledge();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  });

  if (!token || !user || !enabled || !visible || !nudge) return null;
  if (nudge.userId !== user.id) return null;
  if (typeof Notification === 'undefined') return null;

  const pushOn = Boolean(user.notifyOptIn) && Notification.permission === 'granted';
  const denied = !pushOn && Notification.permission === 'denied';
  const count = nudge.items.length;

  return (
    <div
      className="fixed inset-0 z-[80] flex items-end justify-center bg-black/70 p-3 backdrop-blur-sm sm:items-center"
      role="dialog"
      aria-modal="true"
      aria-labelledby="return-nudge-title"
      onClick={acknowledge}
    >
      <div
        className="max-h-[92vh] w-full max-w-md overflow-y-auto overscroll-contain rounded-3xl border border-white/15 bg-gradient-to-b from-slate-900 to-[#130f2b] text-white shadow-2xl"
        onClick={event => event.stopPropagation()}
      >
        <div className="border-b border-white/10 px-5 pb-3.5 pt-5">
          <div className="flex items-start gap-3">
            <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-amber-400/15 text-2xl" aria-hidden="true">🔔</span>
            <div className="min-w-0 flex-1">
              <div className="text-[10px] font-black uppercase tracking-[.18em] text-amber-300">While you were away</div>
              <h2 id="return-nudge-title" className="mt-0.5 text-xl font-black leading-tight">
                {count === 1 ? 'You have 1 update' : `You have ${count} updates`}
              </h2>
              <p className="mt-1 text-[11px] leading-relaxed text-white/55">
                {pushOn
                  ? "Push alerts are on. Here are the highlights."
                  : user.notifyOptIn
                    ? "Your browser hasn't allowed push alerts, so these waited for you."
                    : 'Push alerts are off, so these waited for you.'}
              </p>
            </div>
            <button
              type="button"
              onClick={acknowledge}
              aria-label="Dismiss updates"
              className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-white/5 text-sm text-white/45 transition hover:bg-white/10 hover:text-white/80"
            >
              ✕
            </button>
          </div>
        </div>

        <div className="max-h-[44vh] space-y-2 overflow-y-auto px-3.5 py-3.5 sm:max-h-[46vh]">
          {nudge.items.map(item => {
            const tone = TONES[item.tone];
            return (
              <div key={item.key} className={`rounded-2xl border p-3 text-left ${tone.card}`}>
                <div className="flex gap-2.5">
                  <span className={`grid h-9 w-9 shrink-0 place-items-center rounded-xl text-lg ${tone.icon}`} aria-hidden="true">{item.icon}</span>
                  <div className="min-w-0 flex-1">
                    <div className={`text-xs font-black leading-snug ${tone.title}`}>{item.title}</div>
                    <p className="mt-0.5 text-[11px] leading-relaxed text-white/65">{item.body}</p>
                  </div>
                </div>
                {item.action && item.actionLabel && (
                  <button
                    type="button"
                    onClick={() => openAction(item.action!)}
                    className={`mt-2 min-h-[36px] w-full rounded-xl px-3 text-[11px] font-black active:scale-[.99] transition ${tone.action}`}
                  >
                    {item.actionLabel} →
                  </button>
                )}
              </div>
            );
          })}
        </div>

        <div className="border-t border-white/10 bg-black/20 px-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-3">
          {pushOn ? (
            <>
              <p className="text-[11px] leading-relaxed text-white/65">
                <span className="font-black text-emerald-300">🔔 Push alerts are on.</span>{' '}
                We'll keep you posted whenever something needs you.
              </p>
              <button
                type="button"
                onClick={acknowledge}
                className="mt-2.5 min-h-[50px] w-full rounded-2xl bg-emerald-400 text-sm font-black text-slate-900 shadow-lg shadow-emerald-500/20 transition active:scale-[.99]"
              >
                Got it
              </button>
            </>
          ) : (
            <>
              <p className="text-[11px] leading-relaxed text-white/65">
                <span className="font-black text-amber-300">🔔 Don't miss the next one.</span>{' '}
                Turn on push alerts for rank drops, friend requests, and airtime updates.
              </p>
              <button
                type="button"
                onClick={enableAlerts}
                disabled={enabling}
                className="mt-2.5 min-h-[50px] w-full rounded-2xl bg-amber-400 text-sm font-black text-slate-900 shadow-lg shadow-amber-500/20 transition active:scale-[.99] disabled:opacity-60"
              >
                {enabling ? 'Turning on…' : '🔔 Turn on push alerts'}
              </button>
              <button
                type="button"
                onClick={acknowledge}
                className="mt-1.5 min-h-[42px] w-full rounded-xl text-xs font-bold text-white/55 transition hover:bg-white/5 hover:text-white/80"
              >
                Not now
              </button>
              {denied && (
                <p className="mt-1 text-center text-[10px] leading-relaxed text-amber-200/75">Notifications are blocked in your browser settings.</p>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
