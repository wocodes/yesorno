import { useEffect, useState } from 'react';
import type { MouseEvent } from 'react';
import { api } from './TriviaApp';

export type FriendStatus = 'none' | 'friends' | 'pending_out' | 'pending_in' | 'blocked' | 'self' | string;

const PlusUserIcon = () => (
  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M15 20v-1.8a4.2 4.2 0 0 0-4.2-4.2H6.2A4.2 4.2 0 0 0 2 18.2V20" />
    <circle cx="8.5" cy="7.5" r="3.5" />
    <path d="M19 8v6M22 11h-6" />
  </svg>
);

const ClockIcon = () => (
  <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <circle cx="12" cy="12" r="9" />
    <path d="M12 7v5l3.2 2" />
  </svg>
);

const CheckIcon = () => (
  <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="m5 12 4.2 4.2L19 6.5" />
  </svg>
);

/** Small add-friend affordance used on leaderboards and challenge scoreboards. */
export function FriendButton({ token, userId, name, flash, status = 'none', className = '' }: {
  token?: string | null;
  userId?: string;
  name: string;
  flash: (m: string) => void;
  status?: FriendStatus;
  className?: string;
}) {
  const [busy, setBusy] = useState(false);
  const [state, setState] = useState<FriendStatus>(status || 'none');

  useEffect(() => { setState(status || 'none'); }, [status]);

  if (!token || !userId || state === 'blocked' || state === 'self') return null;

  const first = name.split(' ')[0] || name;
  const friends = state === 'friends';
  const sent = state === 'pending_out';
  const incoming = state === 'pending_in';
  const disabled = busy || friends || sent;

  const add = async (e: MouseEvent) => {
    e.stopPropagation();
    if (busy || disabled) return;
    setBusy(true);
    try {
      const r = await api<{ status: string }>('friend_request', { token, body: { userId } });
      if (r.status === 'accepted') {
        setState('friends');
        flash(`✅ You and ${first} are now friends!`);
      } else {
        setState('pending_out');
        flash(`👥 Friend request sent to ${first}.`);
      }
    } catch (err: any) {
      const message = String(err?.message || 'Could not send friend request');
      if (/already friends/i.test(message)) setState('friends');
      else if (/already sent/i.test(message)) setState('pending_out');
      flash(message);
    }
    setBusy(false);
  };

  const label = busy
    ? `Sending friend request to ${name}`
    : friends
      ? `You and ${name} are friends`
      : sent
        ? `Friend request sent to ${name}`
        : incoming
          ? `Accept ${name}'s friend request`
          : `Add ${name} as a friend`;

  const tone = friends
    ? 'border-emerald-400/25 bg-emerald-500/15 text-emerald-300'
    : sent
      ? 'border-amber-400/25 bg-amber-400/10 text-amber-300/80'
      : incoming
        ? 'border-emerald-400/30 bg-emerald-400/15 text-emerald-300 hover:bg-emerald-400/25'
        : 'border-white/20 bg-white/10 text-amber-300 hover:bg-white/20';

  return (
    <button
      type="button"
      onClick={add}
      disabled={disabled}
      aria-label={label}
      title={label}
      className={`grid h-6 w-6 shrink-0 place-items-center rounded-full border transition active:scale-90 disabled:cursor-default ${tone} ${className}`}
    >
      {busy ? <span className="animate-pulse text-[10px] leading-none">…</span> : friends || incoming ? <CheckIcon /> : sent ? <ClockIcon /> : <PlusUserIcon />}
    </button>
  );
}
