import { useState } from 'react';
import type { MouseEvent } from 'react';
import { api } from './TriviaApp';

/** Small add-friend affordance used on leaderboards and challenge scoreboards. */
export function FriendButton({ token, userId, name, flash, className = '' }: {
  token?: string | null;
  userId?: string;
  name: string;
  flash: (m: string) => void;
  className?: string;
}) {
  const [busy, setBusy] = useState(false);
  if (!token || !userId) return null;

  const add = async (e: MouseEvent) => {
    e.stopPropagation();
    if (busy) return;
    setBusy(true);
    try {
      const r = await api<{ status: string }>('friend_request', { token, body: { userId } });
      const first = name.split(' ')[0] || name;
      flash(r.status === 'accepted' ? `✅ You and ${first} are now friends!` : `👥 Friend request sent to ${first}.`);
    } catch (err: any) {
      flash(err.message);
    }
    setBusy(false);
  };

  return (
    <button
      type="button"
      onClick={add}
      disabled={busy}
      aria-label={`Add ${name} as a friend`}
      title={`Add ${name} as a friend`}
      className={`grid h-7 w-7 shrink-0 place-items-center rounded-full border border-white/20 bg-white/10 text-sm font-black text-amber-300 transition hover:bg-white/20 active:scale-90 disabled:opacity-40 ${className}`}
    >
      {busy ? '…' : '＋'}
    </button>
  );
}
