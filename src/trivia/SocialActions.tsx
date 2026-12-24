import { useEffect, useRef, useState } from 'react';
import { Gift, Heart, Send, Sparkles, Zap } from 'lucide-react';
import { Sheet, api } from './TriviaApp';
import type { TUser } from './TriviaApp';
import { PlayerAvatar } from './Presence';

export interface SocialTarget {
  id: string;
  name: string;
  avatar?: string;
  online?: boolean;
  isAdminSupport?: boolean;
}

interface ChatMessage {
  id: number;
  isMe: boolean;
  isAdmin?: boolean;
  body: string;
  createdAt: number;
}

const QUICK_CHIPS = ['👋 Hey!', '⚔️ Duel?', '🔥 GG!', '👏 Nice!', '😂', '❤️'];

function fmtTime(ts: number) {
  try {
    return new Date(ts * 1000).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  } catch {
    return '';
  }
}

export function QuickChatSheet({
  token,
  friend,
  onClose,
  flash,
}: {
  token: string;
  friend: SocialTarget;
  onClose: () => void;
  flash: (m: string) => void;
}) {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [loading, setLoading] = useState(true);
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let alive = true;
    const load = async () => {
      try {
        const r = await api<{ messages: ChatMessage[] }>(`friend_messages&with=${encodeURIComponent(friend.id)}`, { token });
        if (alive) {
          setMessages(r.messages || []);
          setLoading(false);
        }
      } catch (e: any) {
        if (alive) {
          setLoading(false);
          if (loading) flash(e?.message || 'Could not load chat');
        }
      }
    };
    void load();
    const t = window.setInterval(() => {
      if (document.visibilityState === 'visible') void load();
    }, 3500);
    return () => { alive = false; window.clearInterval(t); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token, friend.id]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length]);

  const send = async (override?: string) => {
    const body = (override ?? text).trim();
    if (!body || sending) return;
    setSending(true);
    try {
      const r = await api<{ ok: boolean; message: ChatMessage }>('friend_message_send', {
        token,
        body: { to: friend.id, body },
      });
      setMessages(prev => [...prev, r.message]);
      if (!override) setText('');
    } catch (e: any) {
      flash(e?.message || 'Could not send message');
    }
    setSending(false);
  };

  const first = friend.isAdminSupport ? '3VIA-GO Admin' : (friend.name.trim().split(/\s+/)[0] || friend.name);

  return (
    <Sheet title={friend.isAdminSupport ? '🛡️ 3VIA-GO Admin' : `💬 Chat with ${first}`} onClose={onClose}>
      <div className="grid gap-3">
        <div className="flex items-center gap-2.5 rounded-2xl bg-white/[0.06] border border-white/10 px-3 py-2">
          <PlayerAvatar src={friend.avatar} name={friend.name} online={friend.online} className="w-9 h-9 shrink-0" />
          <div className="min-w-0 flex-1">
            <div className="text-sm font-extrabold truncate">{friend.name}</div>
            <div className={`text-[11px] font-semibold ${friend.online ? 'text-[#2EE6A6]' : 'text-white/50'}`}>
              {friend.online ? '● Online now' : 'Offline · gets push alert'}
            </div>
          </div>
          <span className="text-[10px] font-bold text-white/45">Max 120 chars</span>
        </div>

        <div className="h-60 overflow-y-auto rounded-2xl border border-white/10 bg-black/25 p-3 flex flex-col gap-2">
          {loading ? (
            <p className="my-auto text-center text-xs text-white/45">Loading messages…</p>
          ) : messages.length === 0 ? (
            <div className="my-auto text-center">
              <div className="text-2xl">👋</div>
              <p className="mt-1 text-xs text-white/55">Send a quick ping to {first}!</p>
            </div>
          ) : (
            messages.map(m => (
              <div key={m.id} className={`flex flex-col ${m.isMe ? 'items-end' : 'items-start'}`}>
                {!m.isMe && m.isAdmin && (
                  <span className="mb-1 inline-flex items-center gap-1 rounded-full bg-[#FFC832]/15 border border-[#FFC832]/40 px-2 py-0.5 text-[9px] font-extrabold text-[#FFD966]">
                    🛡️ 3VIA-GO Admin
                  </span>
                )}
                <div
                  className={`max-w-[85%] rounded-2xl px-3 py-2 text-xs font-semibold leading-relaxed break-words ${
                    m.isMe
                      ? 'bg-gradient-to-r from-[#FFC832] to-[#FFA62E] text-[#140E2E] rounded-br-sm'
                      : m.isAdmin
                        ? 'bg-gradient-to-br from-[#7C5CFF]/30 to-[#FFC832]/15 text-white border border-[#FFC832]/45 rounded-bl-sm'
                        : 'bg-white/12 text-white border border-white/10 rounded-bl-sm'
                  }`}
                >
                  {m.body}
                </div>
                <span className="mt-0.5 px-1 text-[9px] text-white/35">{fmtTime(m.createdAt)}</span>
              </div>
            ))
          )}
          <div ref={endRef} />
        </div>

        <div className="flex flex-wrap gap-1.5">
          {QUICK_CHIPS.map(chip => (
            <button
              key={chip}
              type="button"
              disabled={sending}
              onClick={() => void send(chip)}
              className="rounded-full bg-white/[0.08] hover:bg-white/15 border border-white/10 px-2.5 py-1 text-[11px] font-bold text-white/85 active:scale-95 transition disabled:opacity-40"
            >
              {chip}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <input
            value={text}
            onChange={e => setText(e.target.value.slice(0, 120))}
            onKeyDown={e => { if (e.key === 'Enter') void send(); }}
            maxLength={120}
            placeholder={`Quick note to ${first}…`}
            className="min-h-[44px] min-w-0 flex-1 rounded-xl bg-white/10 px-3 text-[16px] leading-snug outline-none placeholder:text-white/40"
          />
          <button
            type="button"
            disabled={sending || !text.trim()}
            onClick={() => void send()}
            aria-label="Send message"
            className="h-[44px] w-[44px] shrink-0 rounded-xl bg-gradient-to-r from-[#FFC832] to-[#FFA62E] text-[#140E2E] grid place-items-center disabled:opacity-40 active:scale-95 transition"
          >
            <Send className="w-4 h-4" />
          </button>
        </div>
      </div>
    </Sheet>
  );
}

const PROP_OPTIONS = ['🏆 Respect', '🔥 On Fire', '☕ Coffee', '👑 Crown', '👏 Clap'] as const;
const POINT_AMOUNTS = [50, 100, 250] as const;

export function SendGiftSheet({
  token,
  target,
  onUser,
  onClose,
  flash,
}: {
  token: string;
  target: SocialTarget;
  onUser?: (u: TUser) => void;
  onClose: () => void;
  flash: (m: string) => void;
}) {
  const [kind, setKind] = useState<'heart' | 'lifeline' | 'prop' | 'points'>('heart');
  const [propLabel, setPropLabel] = useState<string>(PROP_OPTIONS[0]);
  const [pointsAmt, setPointsAmt] = useState<number>(50);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);

  const first = target.name.trim().split(/\s+/)[0] || target.name;

  const submit = async () => {
    if (busy) return;
    setBusy(true);
    try {
      const r = await api<{ ok: boolean; label: string; user?: TUser }>('send_gift', {
        token,
        body: {
          to: target.id,
          kind,
          ...(kind === 'prop' ? { label: propLabel } : {}),
          ...(kind === 'points' ? { amount: pointsAmt } : {}),
          note: note.trim(),
        },
      });
      if (r.user) onUser?.(r.user);
      flash(`🎁 Sent ${r.label} to ${first}!`);
      onClose();
    } catch (e: any) {
      flash(e?.message || 'Could not send gift');
    }
    setBusy(false);
  };

  return (
    <Sheet title={`🎁 Send a Gift to ${first}`} onClose={onClose}>
      <div className="grid gap-3.5">
        <div className="flex items-center gap-2.5 rounded-2xl bg-white/[0.06] border border-white/10 px-3 py-2.5">
          <PlayerAvatar src={target.avatar} name={target.name} online={target.online} className="w-10 h-10 shrink-0" />
          <div className="min-w-0 flex-1">
            <div className="text-sm font-extrabold truncate">{target.name}</div>
            <div className="text-[11px] text-white/55">They’ll get an instant notification!</div>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => setKind('heart')}
            className={`rounded-2xl border p-3 text-left transition active:scale-[.98] ${
              kind === 'heart'
                ? 'border-[#FF6B6B]/60 bg-[#FF6B6B]/18 text-white'
                : 'border-white/10 bg-white/[0.04] text-white/75 hover:bg-white/[0.08]'
            }`}
          >
            <Heart className="w-4 h-4 text-[#FF6B6B]" />
            <div className="mt-1.5 text-xs font-extrabold">Free Heart</div>
            <div className="text-[10px] text-[#2EE6A6] font-bold">FREE · 1/day</div>
          </button>

          <button
            type="button"
            onClick={() => setKind('lifeline')}
            className={`rounded-2xl border p-3 text-left transition active:scale-[.98] ${
              kind === 'lifeline'
                ? 'border-[#2EE6A6]/60 bg-[#2EE6A6]/15 text-white'
                : 'border-white/10 bg-white/[0.04] text-white/75 hover:bg-white/[0.08]'
            }`}
          >
            <Zap className="w-4 h-4 text-[#2EE6A6]" />
            <div className="mt-1.5 text-xs font-extrabold">Free Lifeline</div>
            <div className="text-[10px] text-[#FFC832] font-bold">⭐ 50 pts</div>
          </button>

          <button
            type="button"
            onClick={() => setKind('prop')}
            className={`rounded-2xl border p-3 text-left transition active:scale-[.98] ${
              kind === 'prop'
                ? 'border-[#7C5CFF]/60 bg-[#7C5CFF]/20 text-white'
                : 'border-white/10 bg-white/[0.04] text-white/75 hover:bg-white/[0.08]'
            }`}
          >
            <Sparkles className="w-4 h-4 text-[#CDBFFF]" />
            <div className="mt-1.5 text-xs font-extrabold">Fun Props</div>
            <div className="text-[10px] text-[#FFC832] font-bold">⭐ 25 pts</div>
          </button>

          <button
            type="button"
            onClick={() => setKind('points')}
            className={`rounded-2xl border p-3 text-left transition active:scale-[.98] ${
              kind === 'points'
                ? 'border-[#FFC832]/60 bg-[#FFC832]/15 text-white'
                : 'border-white/10 bg-white/[0.04] text-white/75 hover:bg-white/[0.08]'
            }`}
          >
            <Gift className="w-4 h-4 text-[#FFC832]" />
            <div className="mt-1.5 text-xs font-extrabold">Gift Points</div>
            <div className="text-[10px] text-[#FFC832] font-bold">⭐ 50–250 pts</div>
          </button>
        </div>

        {kind === 'prop' && (
          <div className="flex flex-wrap gap-1.5">
            {PROP_OPTIONS.map(p => (
              <button
                key={p}
                type="button"
                onClick={() => setPropLabel(p)}
                className={`rounded-xl px-3 py-2 text-xs font-bold border transition ${
                  propLabel === p
                    ? 'border-[#FFC832] bg-[#FFC832]/20 text-[#FFD966]'
                    : 'border-white/10 bg-white/[0.05] text-white/75'
                }`}
              >
                {p}
              </button>
            ))}
          </div>
        )}

        {kind === 'points' && (
          <div className="grid gap-1.5">
            <div className="grid grid-cols-3 gap-2">
              {POINT_AMOUNTS.map(amt => (
                <button
                  key={amt}
                  type="button"
                  onClick={() => setPointsAmt(amt)}
                  className={`min-h-[40px] rounded-xl font-extrabold text-xs border transition ${
                    pointsAmt === amt
                      ? 'border-[#FFC832] bg-[#FFC832] text-[#140E2E]'
                      : 'border-white/10 bg-white/[0.05] text-white/80'
                  }`}
                >
                  ⭐ {amt} pts
                </button>
              ))}
            </div>
            <p className="text-[10px] text-white/45 text-center">
              Gifted points add to {first}’s balance and do not affect weekly prize rankings.
            </p>
          </div>
        )}

        <div>
          <input
            value={note}
            onChange={e => setNote(e.target.value.slice(0, 60))}
            maxLength={60}
            placeholder="Optional short note (max 60 chars)…"
            className="w-full min-h-[42px] rounded-xl bg-white/10 px-3 text-xs outline-none placeholder:text-white/40"
          />
        </div>

        <button
          type="button"
          disabled={busy}
          onClick={() => void submit()}
          className="min-h-[50px] rounded-[16px] bg-gradient-to-r from-[#FFC832] to-[#FFA62E] text-[#140E2E] font-extrabold text-sm shadow-lg shadow-amber-500/20 disabled:opacity-50 active:scale-[.98] transition"
        >
          {busy
            ? 'Sending gift…'
            : kind === 'heart'
              ? `❤️ Send Free Heart to ${first}`
              : kind === 'lifeline'
                ? `⚡ Gift Lifeline (50 pts)`
                : kind === 'prop'
                  ? `Send ${propLabel} (25 pts)`
                  : `⭐ Gift ${pointsAmt} Points to ${first}`}
        </button>
      </div>
    </Sheet>
  );
}

interface InboxFriend extends SocialTarget {
  unreadMessages?: number;
}

export function ChatsInboxSheet({
  token,
  onOpenFriends,
  onClose,
  flash,
}: {
  token: string;
  onOpenFriends: () => void;
  onClose: () => void;
  flash: (m: string) => void;
}) {
  const [friends, setFriends] = useState<InboxFriend[]>([]);
  const [loading, setLoading] = useState(true);
  const [active, setActive] = useState<SocialTarget | null>(null);

  const load = () => {
    api<{ friends?: InboxFriend[] }>('friends_list', { token })
      .then(r => {
        const list = [...(r.friends || [])].sort(
          (a, b) => (b.unreadMessages ?? 0) - (a.unreadMessages ?? 0) || Number(!!b.online) - Number(!!a.online),
        );
        setFriends(list);
      })
      .catch(() => undefined)
      .finally(() => setLoading(false));
  };

  useEffect(() => { load(); }, [token]);

  if (active) {
    return (
      <QuickChatSheet
        token={token}
        friend={active}
        onClose={() => { setActive(null); load(); }}
        flash={flash}
      />
    );
  }

  return (
    <Sheet title="💬 Chats" onClose={onClose}>
      <div className="grid gap-2.5">
        {loading ? (
          <p className="py-8 text-center text-xs text-white/50">Loading chats…</p>
        ) : friends.length === 0 ? (
          <div className="rounded-2xl border border-white/10 bg-white/[0.04] p-5 text-center">
            <div className="text-2xl">💬</div>
            <div className="mt-1.5 text-sm font-extrabold">No friend chats yet</div>
            <p className="mt-1 text-xs text-white/55">Add friends on 3VIA-GO to send quick messages and gifts.</p>
            <button
              type="button"
              onClick={onOpenFriends}
              className="mt-3 min-h-[42px] px-4 rounded-xl bg-gradient-to-r from-[#FFC832] to-[#FFA62E] text-[#140E2E] font-extrabold text-xs"
            >
              Find Friends
            </button>
          </div>
        ) : (
          friends.map(f => {
            const unread = f.unreadMessages ?? 0;
            return (
              <button
                key={f.id}
                type="button"
                onClick={() => setActive(f)}
                className={`w-full rounded-2xl border p-3 flex items-center gap-3 text-left transition active:scale-[.99] ${
                  unread > 0
                    ? 'border-[#7C5CFF]/50 bg-[#7C5CFF]/15 hover:bg-[#7C5CFF]/22'
                    : 'border-white/10 bg-white/[0.04] hover:bg-white/[0.08]'
                }`}
              >
                <PlayerAvatar src={f.avatar} name={f.name} online={f.online} className="w-10 h-10 shrink-0" />
                <div className="min-w-0 flex-1">
                  <div className="font-extrabold text-sm truncate flex items-center gap-1.5">
                    <span className="truncate">{f.isAdminSupport ? '3VIA-GO Admin' : f.name}</span>
                    {f.isAdminSupport && (
                      <span className="shrink-0 rounded-full bg-[#FFC832]/20 border border-[#FFC832]/45 px-1.5 py-0.5 text-[9px] font-black text-[#FFD966]">
                        🛡️ ADMIN
                      </span>
                    )}
                  </div>
                  <div className="text-[11px] text-white/55">
                    {unread > 0 ? `${unread} unread message${unread === 1 ? '' : 's'}` : f.isAdminSupport ? 'Official support chat' : f.online ? '● Online · Tap to chat' : 'Tap to send a quick message'}
                  </div>
                </div>
                {unread > 0 ? (
                  <span className="shrink-0 min-w-[22px] h-[22px] px-1.5 rounded-full bg-[#FFC832] text-[#140E2E] text-[11px] font-black grid place-items-center">
                    {unread}
                  </span>
                ) : (
                  <span className="shrink-0 text-xs font-bold text-[#B8A6FF]">Chat →</span>
                )}
              </button>
            );
          })
        )}
      </div>
    </Sheet>
  );
}
