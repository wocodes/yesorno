import { useCallback, useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { api } from './TriviaApp';
import type { TUser } from './TriviaApp';
import { PlayerAvatar } from './Presence';
import { WeeklyPrizeSheet } from './WeeklyPrize';
import type { WeeklyPrizeInfo } from './WeeklyPrize';
import { V2Popover } from './motion';
import { FriendChallenge } from './FriendChallenge';
import { QuickChatSheet } from './SocialActions';
import { DuelSetupSheet } from './Duel';
import type { DuelTarget } from './Duel';

export interface NotificationUser {
  id: string;
  name: string;
  avatar?: string;
  online?: boolean;
  rank?: { title: string; badge: string };
  state?: string;
}

export interface IncomingRequest {
  requestId: number;
  user: NotificationUser;
  createdAt: number;
}

export interface PaidAlert {
  id: number;
  naira: number | string;
  network: string;
  created_at: number;
  kind?: string;
  week_start?: string | null;
  week_rank?: number | null;
}

export interface AlertRow {
  id: number;
  kind: string;
  title: string;
  body: string;
  sent_at: number;
  read?: boolean;
}

export type WeeklyNotification = WeeklyPrizeInfo & { needsAction?: boolean };

export interface DuelNotification {
  code: string;
  status: 'invite' | 'waiting' | 'won' | 'lost' | 'draw' | string;
  opponentId: string;
  opponentName: string;
  opponentAvatar?: string;
  category: string;
  level: number;
  prizeNaira: number;
  createdAt: number;
  myScore: number;
  opponentScore: number;
  winnerId: string;
  canClaim: boolean;
  claimStatus: string;
}

export interface IncomingChatMessage {
  id: number;
  senderId: string;
  senderName: string;
  senderAvatar?: string;
  senderOnline?: boolean;
  isAdmin?: boolean;
  body: string;
  createdAt: number;
}

export interface NotificationsData {
  requests: IncomingRequest[];
  friendRequestsTotal: number;
  duels: DuelNotification[];
  weekly: WeeklyNotification | null;
  paid: PaidAlert[];
  alerts: AlertRow[];
  messages?: IncomingChatMessage[];
}

const money = (n: number | string) => `₦${Number(n || 0).toLocaleString()}`;
const initials = (name: string) => (name || '?').split(/\s+/).filter(Boolean).slice(0, 2).map(part => part[0]?.toUpperCase() || '').join('') || '?';

function timeAgo(ts: number) {
  const seconds = Math.max(0, Math.floor(Date.now() / 1000) - Number(ts || 0));
  if (seconds < 60) return 'just now';
  if (seconds < 3600) return `${Math.floor(seconds / 60)}m ago`;
  if (seconds < 86400) return `${Math.floor(seconds / 3600)}h ago`;
  return `${Math.floor(seconds / 86400)}d ago`;
}

function Section({ children }: { children: ReactNode }) {
  return <p className="mb-1.5 mt-3 px-1 text-[10px] font-black uppercase tracking-wider text-white/40 first:mt-0">{children}</p>;
}

export function NotificationBell({ token, user, onOpenFriends, onOpenHistory, onUser, ackPaidAlert, flash, className = 'bg-white/10' }: {
  token?: string | null;
  user: TUser;
  onOpenFriends: () => void;
  onOpenHistory: () => void;
  onUser: (u: TUser) => void;
  ackPaidAlert: (id: number, openShare?: { naira: number; network: string }) => void;
  flash: (m: string) => void;
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [data, setData] = useState<NotificationsData | null>(null);
  const [busy, setBusy] = useState('');
  const [weekly, setWeekly] = useState<WeeklyPrizeInfo | null>(null);
  const [weeklyOpen, setWeeklyOpen] = useState(false);
  const [duelCode, setDuelCode] = useState('');
  const [chatFriend, setChatFriend] = useState<{ id: string; name: string; avatar?: string; online?: boolean; isAdminSupport?: boolean } | null>(null);
  const [duelBackTarget, setDuelBackTarget] = useState<DuelTarget | null>(null);
  const [chatToast, setChatToast] = useState<IncomingChatMessage | null>(null);
  const lastMsgIdRef = useRef<number>(-1);
  const ref = useRef<HTMLDivElement>(null);

  const fetchData = useCallback(async () => {
    if (!token) throw new Error('Not signed in');
    return api<NotificationsData>('notifications', { token });
  }, [token]);

  const markAlertsRead = useCallback((ids: number[]) => {
    if (!token || ids.length === 0) return;
    void api('notifications_read', { token, body: { ids } }).catch(() => undefined);
  }, [token]);

  const fetchAndRead = useCallback(async () => {
    const r = await fetchData();
    if (r.alerts.length > 0) {
      markAlertsRead(r.alerts.map(a => a.id));
      r.alerts = r.alerts.map(a => ({ ...a, read: true }));
    }
    setData(r);
    return r;
  }, [fetchData, markAlertsRead]);

  useEffect(() => {
    if (!token) return;
    let alive = true;
    const tick = async () => {
      if (open || document.visibilityState === 'hidden') return;
      try {
        const r = await fetchData();
        if (!alive) return;
        setData(r);
        const latest = r.messages?.[0];
        if (latest) {
          if (lastMsgIdRef.current === -1) {
            // On initial load, surface toast if message arrived within last 3 minutes
            lastMsgIdRef.current = latest.id;
            if (Math.floor(Date.now() / 1000) - latest.createdAt <= 180) {
              setChatToast(latest);
            }
          } else if (latest.id > lastMsgIdRef.current) {
            lastMsgIdRef.current = latest.id;
            setChatToast(latest);
          }
        } else if (lastMsgIdRef.current === -1) {
          lastMsgIdRef.current = 0;
        }
      } catch { /* quiet background refresh */ }
    };
    void tick();
    const timer = window.setInterval(tick, 20000);
    return () => { alive = false; window.clearInterval(timer); };
  }, [fetchData, open, token]);

  useEffect(() => {
    if (!chatToast) return;
    const t = window.setTimeout(() => setChatToast(null), 9000);
    return () => window.clearTimeout(t);
  }, [chatToast]);

  useEffect(() => {
    if (!open || !token) return;
    let alive = true;
    setLoading(true);
    fetchAndRead()
      .catch((e: any) => { if (alive) flash(e.message || 'Could not load notifications'); })
      .finally(() => { if (alive) setLoading(false); });

    const onDown = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      alive = false;
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open, token, fetchAndRead]);

  const friendTotal = data?.friendRequestsTotal ?? user.friendRequests ?? 0;
  const duels = data?.duels ?? [];
  const messages = data?.messages ?? [];
  const weeklyAction = data?.weekly?.needsAction ? 1 : 0;
  const paidCount = data?.paid.length ?? user.paidAlerts?.length ?? 0;
  const alertCount = data?.alerts.filter(a => !a.read).length ?? 0;
  const badge = friendTotal + duels.length + messages.length + weeklyAction + paidCount + alertCount;
  const hasItems = friendTotal > 0 || duels.length > 0 || messages.length > 0 || Boolean(data?.weekly) || paidCount > 0 || alertCount > 0 || Boolean(data?.alerts.length);

  const openChatWith = (m: IncomingChatMessage) => {
    setOpen(false);
    setChatToast(null);
    setChatFriend({ id: m.senderId, name: m.senderName, avatar: m.senderAvatar, online: m.senderOnline, isAdminSupport: m.isAdmin });
    setData(prev => prev ? { ...prev, messages: (prev.messages ?? []).filter(x => x.senderId !== m.senderId) } : prev);
  };

  const respond = async (requestId: number, action: 'accept' | 'decline') => {
    if (!token || busy) return;
    setBusy(`friend-${requestId}`);
    try {
      const r = await api<{ status: string; friendRequests: number }>('friend_respond', { token, body: { id: requestId, action } });
      flash(action === 'accept' ? '✅ Friend request accepted!' : 'Request declined.');
      setData(prev => prev ? {
        ...prev,
        requests: prev.requests.filter(row => row.requestId !== requestId),
        friendRequestsTotal: r.friendRequests,
      } : prev);
      try { const me = await api<{ user: TUser }>('me', { token }); onUser(me.user); } catch { /* user refresh is best effort */ }
    } catch (e: any) {
      flash(e.message);
    }
    setBusy('');
  };

  const openWeekly = () => {
    if (!data?.weekly) return;
    setWeekly(data.weekly);
    setWeeklyOpen(true);
    setOpen(false);
  };

  const dismissPaid = (row: PaidAlert, share = false) => {
    ackPaidAlert(row.id, share ? { naira: Number(row.naira), network: row.network } : undefined);
    setData(prev => prev ? { ...prev, paid: prev.paid.filter(p => p.id !== row.id) } : prev);
    if (share) setOpen(false);
  };

  const clearAll = async () => {
    if (!token || busy) return;
    setBusy('clear-all');
    try {
      await api('notifications_clear', { token, body: {} });
      setData(cur => cur ? { ...cur, alerts: [], paid: [], duels: [] } : cur);
      flash('Notifications cleared');
    } catch (e: any) {
      flash(e?.message || 'Could not clear notifications');
    }
    setBusy('');
  };

  const canClear = Boolean((data?.alerts.length ?? 0) > 0 || (data?.paid.length ?? 0) > 0 || (data?.duels.length ?? 0) > 0);

  if (!token) return null;

  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        onClick={() => setOpen(v => !v)}
        aria-label={badge > 0 ? `Notifications, ${badge} new` : 'Notifications'}
        aria-expanded={open}
        className={`relative grid h-11 w-11 place-items-center rounded-full border border-white/15 text-white/85 transition hover:border-amber-300/40 hover:text-white active:scale-95 ${className}`}
      >
        <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9" />
          <path d="M13.7 21a2 2 0 0 1-3.4 0" />
        </svg>
        {badge > 0 && (
          <span className="absolute -right-0.5 -top-0.5 grid h-[18px] min-w-[18px] place-items-center rounded-full bg-red-500 px-1 text-[10px] font-black leading-none text-white ring-2 ring-[#0b0820]">
            {badge > 9 ? '9+' : badge}
          </span>
        )}
      </button>

      <V2Popover open={open} className="absolute -right-12 z-[60] mt-2 max-h-[min(70vh,32rem)] w-[min(82vw,22rem)] overflow-y-auto rounded-2xl border border-white/15 bg-slate-900/95 py-2 text-sm shadow-2xl backdrop-blur-xl">
          <div className="flex items-center justify-between border-b border-white/10 px-3.5 pb-2.5">
            <div>
              <div className="text-sm font-black">🔔 Notifications</div>
              <div className="text-[10px] text-white/40">Friend requests, prizes & updates</div>
            </div>
            <div className="flex items-center gap-2">
              {loading && <span className="animate-pulse text-[10px] text-amber-300">Updating…</span>}
              {canClear && (
                <button
                  type="button"
                  disabled={Boolean(busy)}
                  onClick={clearAll}
                  className="rounded-lg bg-white/10 hover:bg-white/15 px-2.5 py-1 text-[10px] font-bold text-white/75 hover:text-white active:scale-95 transition disabled:opacity-40"
                >
                  {busy === 'clear-all' ? 'Clearing…' : 'Clear all'}
                </button>
              )}
            </div>
          </div>

          <div className="px-2 pt-1">
            {!data && loading && <p className="px-2 py-6 text-center text-xs text-white/50">Loading notifications…</p>}
            {data && !hasItems && (
              <div className="px-3 py-8 text-center">
                <div className="text-2xl">✨</div>
                <p className="mt-1 text-sm font-bold text-white/80">You're all caught up</p>
                <p className="mt-0.5 text-[11px] text-white/45">New friend requests, prizes and payouts will show here.</p>
              </div>
            )}

            {friendTotal > 0 && (
              <>
                <Section>Friend requests</Section>
                <div className="grid gap-1.5">
                  {data?.requests.map(row => (
                    <div key={row.requestId} className="rounded-2xl bg-white/5 p-2.5">
                      <div className="flex items-center gap-2">
                        {row.user.avatar
                          ? <PlayerAvatar src={row.user.avatar} name={row.user.name} online={row.user.online} className="h-9 w-9" />
                          : <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-white/10 text-[11px] font-black text-amber-200" aria-hidden="true">{initials(row.user.name)}</span>}
                        <button
                          onClick={() => { setOpen(false); onOpenFriends(); }}
                          className="min-w-0 flex-1 text-left"
                        >
                          <div className="truncate text-xs font-bold">{row.user.name}</div>
                          <div className="text-[10px] text-white/50">wants to be friends · {timeAgo(row.createdAt)}</div>
                        </button>
                        <button
                          disabled={Boolean(busy)}
                          onClick={() => respond(row.requestId, 'accept')}
                          className="min-h-[34px] shrink-0 rounded-lg bg-emerald-400 px-2.5 text-[10px] font-black text-slate-900 disabled:opacity-40"
                        >
                          {busy === `friend-${row.requestId}` ? '…' : 'Accept'}
                        </button>
                        <button
                          disabled={Boolean(busy)}
                          onClick={() => respond(row.requestId, 'decline')}
                          aria-label={`Decline ${row.user.name}'s friend request`}
                          className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-white/10 text-xs text-white/55 disabled:opacity-40"
                        >
                          ✕
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
                {friendTotal > (data?.requests.length ?? 0) && (
                  <button onClick={() => { setOpen(false); onOpenFriends(); }} className="mt-1.5 w-full rounded-xl bg-white/5 py-2 text-[11px] font-bold text-amber-300">
                    View all {friendTotal} requests →
                  </button>
                )}
              </>
            )}

            {messages.length > 0 && (
              <>
                <Section>💬 Quick Chat</Section>
                <div className="grid gap-1.5">
                  {messages.map(m => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => openChatWith(m)}
                      className="w-full rounded-2xl border border-[#7C5CFF]/40 bg-[#7C5CFF]/15 hover:bg-[#7C5CFF]/25 p-2.5 text-left transition"
                    >
                      <div className="flex items-center gap-2">
                        <PlayerAvatar src={m.senderAvatar} name={m.senderName} online={m.senderOnline} className="h-9 w-9 shrink-0" />
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-2">
                            <span className="truncate text-xs font-black text-white">{m.senderName}</span>
                            <span className="shrink-0 text-[9px] text-white/45">{timeAgo(m.createdAt)}</span>
                          </div>
                          <div className="mt-0.5 truncate text-[11px] text-[#DDD7FA]">“{m.body}”</div>
                        </div>
                        <span className="shrink-0 rounded-lg bg-[#FFC832] px-2 py-1 text-[10px] font-black text-[#140E2E]">Reply</span>
                      </div>
                    </button>
                  ))}
                </div>
              </>
            )}

            {duels.length > 0 && (
              <>
                <Section>⚔️ Duels</Section>
                <div className="grid gap-1.5">
                  {duels.map(d => {
                    const title = d.status === 'invite'
                      ? `${d.opponentName} challenged you`
                      : d.status === 'waiting'
                        ? `Waiting for ${d.opponentName}`
                        : d.status === 'won'
                          ? `You won ${money(d.prizeNaira)} airtime`
                          : d.status === 'lost'
                            ? `${d.opponentName} won ${money(d.prizeNaira)}`
                            : 'Duel ended in a draw';
                    const sub = d.status === 'invite'
                      ? `${d.category} · Level ${d.level} · 5 rounds · ${money(d.prizeNaira)} prize`
                      : `${d.category} · Level ${d.level} · You ${d.myScore}/5 · ${d.opponentName} ${d.opponentScore}/5`;
                    const action = d.status === 'invite' ? 'Play' : d.status === 'won' && d.canClaim ? 'Claim' : 'View';
                    return (
                      <button
                        key={d.code}
                        onClick={() => { setOpen(false); setDuelCode(d.code); }}
                        className="w-full rounded-2xl border border-fuchsia-400/25 bg-fuchsia-500/10 p-2.5 text-left transition hover:bg-fuchsia-500/15"
                      >
                        <div className="flex items-center gap-2">
                          {d.opponentAvatar
                            ? <PlayerAvatar src={d.opponentAvatar} name={d.opponentName} className="h-9 w-9" />
                            : <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-white/10 text-[11px] font-black text-fuchsia-200" aria-hidden="true">{initials(d.opponentName)}</span>}
                          <div className="min-w-0 flex-1">
                            <div className="truncate text-xs font-black text-fuchsia-100">{title}</div>
                            <div className="mt-0.5 truncate text-[10px] text-white/55">{sub}</div>
                            <div className="mt-0.5 text-[9px] text-white/30">{timeAgo(d.createdAt)}</div>
                          </div>
                          <span className={`shrink-0 rounded-lg px-2 py-1 text-[10px] font-black ${action === 'View' ? 'bg-white/10 text-white/75' : 'bg-amber-400 text-slate-900'}`}>
                            {action}
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </>
            )}

            {data?.weekly && (
              <>
                <Section>Weekly prize</Section>
                <button onClick={openWeekly} className="w-full rounded-2xl border border-amber-400/25 bg-amber-400/10 p-2.5 text-left transition hover:bg-amber-400/15">
                  <div className="flex items-center gap-2">
                    <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-black/25 text-lg">{data.weekly.medal || '🏆'}</span>
                    <div className="min-w-0 flex-1">
                      <div className="text-xs font-black text-amber-200">
                        {data.weekly.needsAction ? `You won ${money(data.weekly.naira || 0)} airtime` : 'Weekly prize claim'}
                      </div>
                      <div className="truncate text-[10px] text-white/55">
                        #{data.weekly.rank} · {data.weekly.weekLabel} · {data.weekly.status === 'pending' ? 'under review' : data.weekly.status}
                      </div>
                    </div>
                    <span className="shrink-0 rounded-lg bg-amber-400 px-2 py-1 text-[10px] font-black text-slate-900">
                      {data.weekly.needsAction ? (data.weekly.status === 'rejected' ? 'Resubmit' : 'Claim') : 'View'}
                    </span>
                  </div>
                </button>
              </>
            )}

            {data && data.paid.length > 0 && (
              <>
                <Section>Payouts</Section>
                <div className="grid gap-1.5">
                  {data.paid.map(row => (
                    <div key={row.id} className="rounded-2xl border border-emerald-400/25 bg-emerald-500/10 p-2.5">
                      <div className="flex items-start gap-2">
                        <span className="grid h-8 w-8 shrink-0 place-items-center rounded-xl bg-emerald-400/15 text-sm">{row.kind === 'weekly' ? '🏆' : row.kind === 'duel' ? '⚔️' : '📱'}</span>
                        <div className="min-w-0 flex-1">
                          <div className="text-xs font-black text-emerald-200">{row.kind === 'weekly' ? 'Weekly prize paid' : row.kind === 'duel' ? 'Duel prize paid' : 'Airtime paid'}</div>
                          <div className="text-[10px] text-white/55">{money(row.naira)} {row.network} sent · {timeAgo(row.created_at)}</div>
                        </div>
                        <button onClick={() => dismissPaid(row)} aria-label="Dismiss payout notification" className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-white/5 text-[10px] text-white/45">✕</button>
                      </div>
                      <button onClick={() => dismissPaid(row, true)} className="mt-2 min-h-[34px] w-full rounded-lg bg-amber-400 text-[10px] font-black text-slate-900">
                        📤 Share win card
                      </button>
                    </div>
                  ))}
                </div>
              </>
            )}

            {data && data.alerts.length > 0 && (
              <>
                <Section>Updates</Section>
                <div className="grid gap-1.5">
                  {data.alerts.map(row => {
                    const isAnnouncement = row.kind === 'announcement';
                    const isMissedDuel = row.kind.startsWith('duel_missed:');
                    const missedId = isMissedDuel ? row.kind.slice('duel_missed:'.length) : '';
                    const missedName = isMissedDuel
                      ? (row.title.replace(/^⚔️\s*/, '').replace(/\s*tried dueling with you$/i, '').trim() || 'Player')
                      : '';
                    return (
                      <div
                        key={row.id}
                        className={`rounded-2xl p-2.5 ${isAnnouncement ? 'border border-[#7C5CFF]/30 bg-gradient-to-br from-[#7C5CFF]/15 via-[#120D2D]/60 to-[#2EE6A6]/10' : isMissedDuel ? 'border border-fuchsia-400/30 bg-fuchsia-500/10' : 'bg-white/5'} ${row.read ? 'opacity-65' : ''}`}
                      >
                        <div className="flex items-start gap-2">
                          {isAnnouncement && (
                            <span className="grid h-7 w-7 shrink-0 place-items-center rounded-xl bg-gradient-to-br from-[#FFD447] to-[#FFA62E] text-xs text-[#140E2E]" aria-hidden="true">📣</span>
                          )}
                          {isMissedDuel && (
                            <span className="grid h-7 w-7 shrink-0 place-items-center rounded-xl bg-fuchsia-500/25 border border-fuchsia-400/40 text-xs" aria-hidden="true">⚔️</span>
                          )}
                          <div className="min-w-0 flex-1">
                            <div className="text-xs font-bold">{row.title}</div>
                            <div className="mt-0.5 text-[10px] leading-relaxed text-white/55">{row.body}</div>
                            <div className="mt-1 flex items-center justify-between gap-2">
                              <span className="text-[9px] text-white/35">{timeAgo(row.sent_at)}</span>
                              {isMissedDuel && missedId && token && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setOpen(false);
                                    setDuelBackTarget({ id: missedId, name: missedName });
                                  }}
                                  className="rounded-lg bg-gradient-to-r from-[#FFC832] to-[#FFA62E] px-2.5 py-1 text-[10px] font-black text-[#140E2E] active:scale-95 transition"
                                >
                                  ⚔️ Send Duel Request
                                </button>
                              )}
                            </div>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </>
            )}

            <div className="mt-3 grid grid-cols-2 gap-1.5 border-t border-white/10 pt-2">
              <button onClick={() => { setOpen(false); onOpenFriends(); }} className="min-h-[38px] rounded-xl bg-white/5 text-[11px] font-bold text-white/75">👥 Friends</button>
              <button onClick={() => { setOpen(false); onOpenHistory(); }} className="min-h-[38px] rounded-xl bg-white/5 text-[11px] font-bold text-white/75">🧾 My Rewards</button>
            </div>
          </div>
      </V2Popover>

      {weeklyOpen && weekly && (
        <WeeklyPrizeSheet
          token={token}
          user={user}
          info={weekly}
          onClaimed={next => {
            setWeekly(next);
            setData(prev => prev ? {
              ...prev,
              weekly: {
                ...(prev.weekly || next),
                ...next,
                needsAction: false,
              },
            } : prev);
          }}
          onClose={() => setWeeklyOpen(false)}
        />
      )}

      {chatToast && !chatFriend && (
        <div className="fixed top-3 left-1/2 -translate-x-1/2 z-[90] w-[calc(100%-24px)] max-w-sm">
          <div className="v2-pop rounded-2xl border border-[#7C5CFF]/60 bg-[#120D2D]/95 backdrop-blur-xl p-3 shadow-[0_18px_50px_rgba(0,0,0,0.65)] flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => openChatWith(chatToast)}
              className="flex items-center gap-2.5 min-w-0 flex-1 text-left"
            >
              <PlayerAvatar src={chatToast.senderAvatar} name={chatToast.senderName} online={chatToast.senderOnline} className="h-10 w-10 shrink-0 ring-2 ring-[#7C5CFF]/70" />
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5">
                  <span className="text-[10px] font-extrabold uppercase tracking-wider text-[#B8A6FF]">
                    {chatToast.isAdmin ? '🛡️ Admin Reply' : '💬 New Message'}
                  </span>
                  <span className="text-xs font-extrabold text-white truncate">· {chatToast.senderName}</span>
                </div>
                <div className="mt-0.5 truncate text-xs text-[#DDD7FA]">“{chatToast.body}”</div>
              </div>
              <span className="shrink-0 rounded-xl bg-gradient-to-r from-[#FFC832] to-[#FFA62E] px-2.5 py-1.5 text-[11px] font-extrabold text-[#140E2E]">
                Reply
              </span>
            </button>
            <button
              type="button"
              onClick={() => setChatToast(null)}
              aria-label="Dismiss message notification"
              className="shrink-0 w-7 h-7 rounded-lg bg-white/10 hover:bg-white/15 grid place-items-center text-xs text-white/65"
            >
              ✕
            </button>
          </div>
        </div>
      )}

      {chatFriend && token && (
        <QuickChatSheet
          token={token}
          friend={chatFriend}
          onClose={() => {
            setChatFriend(null);
            void fetchData().then(setData).catch(() => undefined);
          }}
          flash={flash}
        />
      )}

      {duelBackTarget && token && (
        <DuelSetupSheet
          key={`duel-back-${duelBackTarget.id}`}
          token={token}
          user={user}
          target={duelBackTarget}
          onUser={onUser}
          onClose={() => {
            setDuelBackTarget(null);
            void fetchData().then(setData).catch(() => undefined);
          }}
          flash={flash}
        />
      )}

      {duelCode && token && (
        <FriendChallenge
          token={token}
          user={user}
          initialCode={duelCode}
          onUser={onUser}
          onClose={() => {
            setDuelCode('');
            void fetchData().then(setData).catch(() => undefined);
          }}
          flash={flash}
        />
      )}
    </div>
  );
}
