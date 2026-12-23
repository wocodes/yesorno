import { useEffect, useMemo, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { Sheet, api, LETTERS } from './TriviaApp';
import type { TUser, RunState } from './TriviaApp';
import { PlayerAvatar } from './Presence';
import { inviteLink, shareText } from './Social';
import { QuickChatSheet, SendGiftSheet } from './SocialActions';
import type { SocialTarget } from './SocialActions';

interface FriendUser {
  id: string;
  name: string;
  avatar: string;
  online: boolean;
  unreadMessages?: number;
  rank?: { title: string; badge: string };
  state?: string;
}
interface FriendRequestRow { requestId: number; user: FriendUser; createdAt: number }
interface FriendList { friends: FriendUser[]; incoming: FriendRequestRow[]; outgoing: FriendRequestRow[]; code: string }
interface HelpOption { text: string; removed: boolean }
interface HelpRequest {
  id: number;
  mode: string;
  requester: FriendUser;
  category: string;
  question: string;
  options: HelpOption[];
  secondsAdded: number;
  secondsLeft: number;
  createdAt: number;
}

const firstName = (name: string) => (name || 'A player').split(' ')[0] || 'A player';
const onlineLabel = (online: boolean) => (online ? 'Online now' : 'Offline');

function FriendRow({ friend, right }: { friend: FriendUser; right?: ReactNode }) {
  return (
    <div className="flex items-center gap-2.5 rounded-2xl bg-white/5 px-3 py-2.5">
      <PlayerAvatar src={friend.avatar} name={friend.name} online={friend.online} className="h-10 w-10" />
      <div className="min-w-0 flex-1">
        <div className="truncate text-sm font-bold">{friend.name}</div>
        <div className="flex items-center gap-1.5 text-[11px] text-white/50">
          <span className={friend.online ? 'text-emerald-300' : ''}>{onlineLabel(friend.online)}</span>
          {friend.rank && <span className="truncate">· <span className="text-[10px] leading-none">{friend.rank.badge}</span> {friend.rank.title}</span>}
          {friend.state && <span className="truncate">· {friend.state}</span>}
        </div>
      </div>
      {right}
    </div>
  );
}

export function FriendsSheet({ token, user, onClose, flash }: {
  token: string;
  user: TUser;
  onClose: () => void;
  flash: (m: string) => void;
}) {
  const [tab, setTab] = useState<'friends' | 'requests' | 'add'>('friends');
  const [data, setData] = useState<FriendList | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [code, setCode] = useState('');
  const [chatTarget, setChatTarget] = useState<SocialTarget | null>(null);
  const [giftTarget, setGiftTarget] = useState<SocialTarget | null>(null);

  const load = async () => {
    setLoading(true);
    try { setData(await api<FriendList>('friends_list', { token })); }
    catch (e: any) { flash(e.message); }
    setLoading(false);
  };
  useEffect(() => { void load(); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [token]);

  const respond = async (id: number, action: 'accept' | 'decline') => {
    if (busy) return;
    setBusy(true);
    try {
      await api('friend_respond', { token, body: { id, action } });
      flash(action === 'accept' ? '✅ Friend request accepted!' : 'Request declined.');
      await load();
    } catch (e: any) { flash(e.message); }
    setBusy(false);
  };

  const remove = async (userId: string, name: string) => {
    if (busy || !window.confirm(`Remove ${name} from your friends?`)) return;
    setBusy(true);
    try { await api('friend_remove', { token, body: { userId } }); flash(`${firstName(name)} removed.`); await load(); }
    catch (e: any) { flash(e.message); }
    setBusy(false);
  };

  const block = async (userId: string, name: string) => {
    if (busy || !window.confirm(`Block ${name}? They will no longer be able to send you requests.`)) return;
    setBusy(true);
    try { await api('friend_block', { token, body: { userId } }); flash(`${firstName(name)} blocked.`); await load(); }
    catch (e: any) { flash(e.message); }
    setBusy(false);
  };

  const sendCode = async () => {
    const c = code.trim().toUpperCase();
    if (!c || busy) return;
    setBusy(true);
    try {
      const r = await api<{ status: string }>('friend_request', { token, body: { code: c } });
      flash(r.status === 'accepted' ? '✅ You are now friends!' : '👥 Friend request sent!');
      setCode('');
      await load();
    } catch (e: any) { flash(e.message); }
    setBusy(false);
  };

  const copyCode = async () => {
    const c = data?.code || user.refCode;
    try { await navigator.clipboard.writeText(c); flash('Friend code copied!'); }
    catch { flash(c); }
  };

  const friendCount = data?.friends.length ?? 0;
  const requestCount = (data?.incoming.length ?? 0) + (data?.outgoing.length ?? 0);

  return (
    <Sheet title="👥 Friends" onClose={onClose}>
      <div className="mb-3 grid grid-cols-3 gap-2">
        {([
          ['friends', `Friends${friendCount ? ` ${friendCount}` : ''}`],
          ['requests', `Requests${requestCount ? ` ${requestCount}` : ''}`],
          ['add', 'Add friend'],
        ] as const).map(([key, label]) => (
          <button key={key} onClick={() => setTab(key)} className={`min-h-[42px] rounded-xl px-2 text-[11px] font-bold ${tab === key ? 'bg-amber-400 text-slate-900' : 'bg-white/10 text-white/75'}`}>
            {label}
          </button>
        ))}
      </div>

      {loading && <p className="py-4 text-center text-sm text-white/50">Loading…</p>}

      {!loading && tab === 'friends' && (
        <div className="grid gap-2">
          {data?.friends.length === 0 && (
            <div className="rounded-2xl bg-white/5 p-4 text-center">
              <p className="text-sm text-white/70">No friends yet.</p>
              <p className="mt-1 text-xs text-white/45">Tap the ＋ next to players on the leaderboard or share your friend code.</p>
              <button onClick={() => setTab('add')} className="mt-3 min-h-[42px] rounded-xl bg-amber-400 px-4 text-xs font-black text-slate-900">Find friends</button>
            </div>
          )}
          {data?.friends.map(f => (
            <FriendRow key={f.id} friend={f} right={(
              <div className="flex shrink-0 items-center gap-1">
                <button
                  type="button"
                  onClick={() => setChatTarget({ id: f.id, name: f.name, avatar: f.avatar, online: f.online })}
                  aria-label={`Message ${f.name}`}
                  title="Quick Chat"
                  className="relative min-h-[34px] min-w-[34px] rounded-lg bg-[#7C5CFF]/25 hover:bg-[#7C5CFF]/35 px-2 text-xs font-bold text-white"
                >
                  💬
                  {(f.unreadMessages ?? 0) > 0 && (
                    <span className="absolute -right-1 -top-1 grid h-4 min-w-4 place-items-center rounded-full bg-red-500 px-1 text-[9px] font-black text-white">
                      {f.unreadMessages}
                    </span>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => setGiftTarget({ id: f.id, name: f.name, avatar: f.avatar, online: f.online })}
                  aria-label={`Send gift to ${f.name}`}
                  title="Send Gift"
                  className="min-h-[34px] min-w-[34px] rounded-lg bg-[#FFC832]/20 hover:bg-[#FFC832]/30 px-2 text-xs font-bold text-[#FFD966]"
                >
                  🎁
                </button>
                <button disabled={busy} onClick={() => block(f.id, f.name)} title="Block" aria-label={`Block ${f.name}`} className="min-h-[34px] rounded-lg bg-white/10 px-2 text-[10px] font-bold text-white/55">🚫</button>
                <button disabled={busy} onClick={() => remove(f.id, f.name)} title="Remove" aria-label={`Remove ${f.name}`} className="min-h-[34px] rounded-lg bg-red-500/15 px-2 text-[10px] font-bold text-red-300">✕</button>
              </div>
            )} />
          ))}
        </div>
      )}

      {!loading && tab === 'requests' && (
        <div className="grid gap-3">
          <div>
            <p className="mb-2 text-[11px] font-black uppercase tracking-wide text-white/40">Incoming</p>
            {data?.incoming.length === 0 && <p className="rounded-xl bg-white/5 px-3 py-3 text-xs text-white/50">No incoming requests.</p>}
            <div className="grid gap-2">
              {data?.incoming.map(r => (
                <FriendRow key={r.requestId} friend={r.user} right={(
                  <div className="flex shrink-0 gap-1">
                    <button disabled={busy} onClick={() => respond(r.requestId, 'accept')} className="min-h-[36px] rounded-lg bg-emerald-400 px-2.5 text-[11px] font-black text-slate-900">Accept</button>
                    <button disabled={busy} onClick={() => respond(r.requestId, 'decline')} className="min-h-[36px] rounded-lg bg-white/10 px-2.5 text-[11px] font-bold text-white/65">No</button>
                  </div>
                )} />
              ))}
            </div>
          </div>
          <div>
            <p className="mb-2 text-[11px] font-black uppercase tracking-wide text-white/40">Sent</p>
            {data?.outgoing.length === 0 && <p className="rounded-xl bg-white/5 px-3 py-3 text-xs text-white/50">No pending sent requests.</p>}
            <div className="grid gap-2">
              {data?.outgoing.map(r => (
                <FriendRow key={r.requestId} friend={r.user} right={<span className="shrink-0 rounded-full bg-white/10 px-2.5 py-1 text-[10px] font-bold text-white/50">Waiting…</span>} />
              ))}
            </div>
          </div>
        </div>
      )}

      {!loading && tab === 'add' && (
        <div className="grid gap-3">
          <div className="rounded-2xl border border-amber-400/25 bg-amber-400/10 p-3.5">
            <p className="text-[11px] font-black uppercase tracking-wide text-amber-300">Your friend code</p>
            <div className="mt-1 flex items-center gap-2">
              <span className="flex-1 font-mono text-2xl font-black tracking-[.2em] text-white">{data?.code || user.refCode}</span>
              <button onClick={copyCode} className="min-h-[38px] rounded-xl bg-amber-400 px-3 text-xs font-black text-slate-900">Copy</button>
            </div>
            <p className="mt-1 text-[11px] text-white/55">Share this code with a friend. They can add you from their Friends screen.</p>
          </div>
          <div>
            <label htmlFor="friend-code" className="text-[11px] font-bold text-white/60">Add by friend code</label>
            <div className="mt-1 flex gap-2">
              <input id="friend-code" value={code} onChange={e => setCode(e.target.value.toUpperCase())} onKeyDown={e => { if (e.key === 'Enter') void sendCode(); }} placeholder="e.g. A1B2C3" maxLength={12} className="min-h-[48px] min-w-0 flex-1 rounded-xl bg-white/10 px-3 font-mono tracking-widest outline-none placeholder:tracking-normal placeholder:font-sans" />
              <button disabled={busy || !code.trim()} onClick={sendCode} className="min-h-[48px] rounded-xl bg-amber-400 px-4 text-sm font-black text-slate-900 disabled:opacity-40">Add</button>
            </div>
          </div>
          <div className="rounded-2xl bg-white/5 p-3.5 text-xs leading-relaxed text-white/60">
            <p className="font-bold text-white/80">Other ways to add friends</p>
            <p className="mt-1">Open the leaderboard or a Friend Challenge scoreboard and tap the <span className="font-black text-amber-300">＋</span> next to a player.</p>
          </div>
        </div>
      )}
      {chatTarget && (
        <QuickChatSheet
          token={token}
          friend={chatTarget}
          onClose={() => { setChatTarget(null); void load(); }}
          flash={flash}
        />
      )}
      {giftTarget && (
        <SendGiftSheet
          token={token}
          target={giftTarget}
          onClose={() => setGiftTarget(null)}
          flash={flash}
        />
      )}
    </Sheet>
  );
}

export function AskFriendSheet({ token, user, run, onRun, onClose, onOpenFriends, flash }: {
  token: string;
  user: TUser;
  run: RunState;
  onRun: (s: RunState) => void;
  onClose: () => void;
  onOpenFriends: () => void;
  flash: (m: string) => void;
}) {
  const [data, setData] = useState<FriendList | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [shareMode, setShareMode] = useState(false);

  useEffect(() => {
    api<FriendList>('friends_list', { token })
      .then(setData)
      .catch((e: any) => flash(e.message))
      .finally(() => setLoading(false));
    /* eslint-disable-next-line react-hooks/exhaustive-deps */
  }, [token]);

  const cost = (run.helpUsed ?? 0) > 0 ? 10 : 0;
  const friends = useMemo(() => [...(data?.friends ?? [])].sort((a, b) => Number(b.online) - Number(a.online) || a.name.localeCompare(b.name)), [data?.friends]);

  if (shareMode) return <ShareQuestionSheet token={token} user={user} run={run} onRun={onRun} onClose={onClose} flash={flash} />;

  const ask = async (friend: FriendUser) => {
    if (busy) return;
    setBusy(true);
    try {
      const r = await api<RunState>('friend_help_request', { token, body: { helperId: friend.id } });
      onRun(r);
      flash(`⏸ Timers paused — waiting up to 15s for ${firstName(friend.name)}!`);
      onClose();
    } catch (e: any) { flash(e.message); }
    setBusy(false);
  };

  const startShare = async () => {
    if (busy) return;
    setBusy(true);
    try {
      const r = await api<RunState>('friend_help_request', { token, body: { mode: 'share' } });
      onRun(r);
      setShareMode(true);
    } catch (e: any) { flash(e.message); }
    setBusy(false);
  };

  return (
    <Sheet title="👥 Ask a Friend" onClose={onClose}>
      <div className={`mb-3 rounded-2xl border p-3 text-xs ${cost > 0 ? 'border-amber-400/25 bg-amber-400/10 text-white/75' : 'border-emerald-400/30 bg-emerald-500/10 text-emerald-200'}`}>
        {cost > 0 ? <>This help costs <b className="text-amber-300">⭐{cost} pts</b>. The first help in each run is free.</> : <>Your first help in this run is <b>FREE</b>. Later help costs ⭐10 pts.</>}
      </div>
      <p className="mb-2 text-[11px] text-white/50">Both timers <b className="text-emerald-300">pause automatically</b> for up to 15s while your friend replies.</p>

      {loading && <p className="py-4 text-center text-sm text-white/50">Loading friends…</p>}
      {!loading && friends.length === 0 && (
        <div className="rounded-2xl bg-white/5 p-4 text-center">
          <p className="text-sm text-white/75">You don't have any friends yet.</p>
          <p className="mt-1 text-xs text-white/45">Add players from the leaderboard, a challenge, or your friend code.</p>
          <button onClick={() => { onClose(); onOpenFriends(); }} className="mt-3 min-h-[42px] rounded-xl bg-amber-400 px-4 text-xs font-black text-slate-900">Open Friends</button>
        </div>
      )}
      <div className="grid gap-2">
        {friends.map(f => (
          <FriendRow key={f.id} friend={f} right={(
            <button disabled={busy} onClick={() => ask(f)} className={`shrink-0 rounded-xl px-2.5 py-2 text-[11px] font-black disabled:opacity-40 ${f.online ? 'bg-emerald-400 text-slate-900' : 'bg-amber-400 text-slate-900'}`}>
              {f.online ? 'Ask · +5s' : 'Ask · +10s'}
            </button>
          )} />
        ))}
      </div>

      <div className="mt-4 border-t border-white/10 pt-3">
        <p className="text-xs font-bold text-white/80">Friend not on 3VIA-GO?</p>
        <p className="mt-0.5 text-[11px] text-white/50">Pause the question for up to 30 seconds and share it with anyone.</p>
        <button disabled={busy} onClick={startShare} className="mt-2 min-h-[46px] w-full rounded-xl border border-fuchsia-400/35 bg-fuchsia-500/15 text-sm font-black text-fuchsia-200 disabled:opacity-40">
          ⏸ Pause &amp; share question
        </button>
      </div>
    </Sheet>
  );
}

function ShareQuestionSheet({ token, user, run, onRun, onClose, flash }: {
  token: string;
  user: TUser;
  run: RunState;
  onRun: (s: RunState) => void;
  onClose: () => void;
  flash: (m: string) => void;
}) {
  const [busy, setBusy] = useState(false);
  const q = run.question;
  if (!q) return null;
  const paused = !!run.paused;
  const remaining = run.pauseRemaining ?? 0;
  const text = `🧠 Help me with this 3VIA-GO question:\n\n${q.text}\n\n${q.options.map((o, i) => `${LETTERS[i]}) ${o.text}`).join('\n')}\n\nReply with the letter.`;
  const link = inviteLink(user);

  const resume = async () => {
    if (busy) return;
    setBusy(true);
    try {
      const r = await api<RunState>('friend_help_resume', { token, body: {} });
      onRun(r);
      onClose();
    } catch (e: any) { flash(e.message); }
    setBusy(false);
  };

  const share = async () => {
    const r = await shareText(text, link);
    if (r === 'copied') flash('Question copied — paste it anywhere!');
  };
  const copy = async () => {
    try { await navigator.clipboard.writeText(`${text}\n${link}`); flash('Question copied!'); }
    catch { flash('Could not copy — long-press the text instead.'); }
  };
  const whatsapp = () => {
    window.open(`https://wa.me/?text=${encodeURIComponent(`${text}\n${link}`)}`, '_blank', 'noopener,noreferrer');
  };

  return (
    <Sheet title="⏸ Share question" onClose={resume}>
      <div className={`rounded-2xl border p-3 text-xs ${paused ? 'border-amber-400/30 bg-amber-400/10 text-amber-100' : 'border-white/15 bg-white/5 text-white/65'}`}>
        {paused ? <>⏸ Timer paused — <b>{remaining}s</b> left before it auto-resumes.</> : <>The pause has ended. Answer before the timer runs out.</>}
      </div>
      <div className="mt-3 rounded-2xl bg-white/5 p-3">
        <p className="text-sm font-bold leading-snug">{q.text}</p>
        <div className="mt-2 grid gap-1.5">
          {q.options.map((o, i) => (
            <div key={i} className={`flex items-start gap-2 rounded-xl px-2.5 py-2 text-xs ${o.removed ? 'opacity-30 line-through' : 'bg-black/15'}`}>
              <span className="grid h-5 w-5 shrink-0 place-items-center rounded-full bg-white/10 text-[10px] font-black">{LETTERS[i]}</span>
              <span>{o.text}</span>
            </div>
          ))}
        </div>
      </div>
      <div className="mt-3 grid grid-cols-2 gap-2">
        <button onClick={share} className="min-h-[46px] rounded-xl bg-amber-400 text-xs font-black text-slate-900">📤 Share</button>
        <button onClick={whatsapp} className="min-h-[46px] rounded-xl bg-emerald-500 text-xs font-black text-slate-900">💬 WhatsApp</button>
        <button onClick={copy} className="col-span-2 min-h-[42px] rounded-xl bg-white/10 text-xs font-bold text-white/80">📋 Copy question</button>
      </div>
      <button disabled={busy} onClick={resume} className="mt-3 min-h-[50px] w-full rounded-2xl bg-gradient-to-r from-amber-400 to-orange-400 text-sm font-black text-slate-900 disabled:opacity-50">
        ▶ {paused ? 'Resume question' : 'Back to question'}
      </button>
      <p className="mt-2 text-center text-[10px] text-white/35">The timer never pauses longer than 30 seconds.</p>
    </Sheet>
  );
}

export function FriendHelpStatus({ token, run, onRun, flash }: {
  token: string | null;
  run: RunState | null;
  onRun: (s: RunState) => void;
  flash: (m: string) => void;
}) {
  const [busy, setBusy] = useState(false);
  const help = run?.help;
  const [helpLeft, setHelpLeft] = useState<number>(help?.secondsLeft ?? run?.pauseRemaining ?? 15);

  useEffect(() => {
    if (help?.status === 'pending') {
      setHelpLeft(help.secondsLeft ?? run?.pauseRemaining ?? 15);
    }
  }, [help?.status, help?.secondsLeft, run?.pauseRemaining]);

  useEffect(() => {
    if (help?.status !== 'pending') return;
    const t = window.setInterval(() => setHelpLeft(s => Math.max(0, s - 1)), 1000);
    return () => window.clearInterval(t);
  }, [help?.status]);

  if (!run || !run.question) return null;
  const paused = !!run.paused;
  const helperName = help?.helper ? firstName(help.helper.name) : 'Your friend';

  // 1. Active pending Ask-a-Friend request (timer paused for 15s with Cancel button)
  if (help && help.status === 'pending') {
    const cancel = async () => {
      if (busy || !token) return;
      setBusy(true);
      try {
        onRun(await api<RunState>('friend_help_cancel', { token, body: {} }));
        flash('Help request cancelled — timer resumed.');
      } catch (e: any) { flash(e.message); }
      setBusy(false);
    };
    return (
      <div className="mb-2.5 flex items-center gap-2.5 rounded-2xl border border-emerald-400/35 bg-emerald-500/15 px-3 py-2.5">
        {help.helper ? <PlayerAvatar src={help.helper.avatar} name={help.helper.name} online={help.helper.online} className="h-8 w-8 shrink-0" /> : <span className="text-xl">📨</span>}
        <div className="min-w-0 flex-1">
          <div className="truncate text-xs font-black text-emerald-200">⏸ Waiting for {helperName}… ({helpLeft}s)</div>
          <div className="text-[10px] text-white/60">Timer paused until they reply or 15s ends</div>
        </div>
        <button
          type="button"
          disabled={busy}
          onClick={() => void cancel()}
          className="shrink-0 min-h-[34px] rounded-xl bg-white/15 hover:bg-white/25 px-3 text-[11px] font-black text-white disabled:opacity-50"
        >
          Cancel
        </button>
      </div>
    );
  }

  // 2. Paused for external share OR paused while helping another friend
  if (paused) {
    if (help?.mode === 'share') {
      const resume = async () => {
        if (busy || !token) return;
        setBusy(true);
        try { onRun(await api<RunState>('friend_help_resume', { token, body: {} })); }
        catch (e: any) { flash(e.message); }
        setBusy(false);
      };
      return (
        <div className="mb-2.5 flex items-center gap-2.5 rounded-2xl border border-amber-400/30 bg-amber-400/10 px-3 py-2.5">
          <span className="text-xl">⏸</span>
          <div className="min-w-0 flex-1">
            <div className="text-xs font-black text-amber-200">Question paused for sharing</div>
            <div className="text-[10px] text-white/55">{run.pauseRemaining ?? 0}s left before auto-resume</div>
          </div>
          <button disabled={busy} onClick={resume} className="min-h-[36px] rounded-xl bg-amber-400 px-3 text-[11px] font-black text-slate-900 disabled:opacity-50">Resume</button>
        </div>
      );
    }
    return (
      <div className="mb-2.5 flex items-center gap-2.5 rounded-2xl border border-[#7C5CFF]/40 bg-[#7C5CFF]/15 px-3 py-2.5">
        <span className="text-lg">⏸</span>
        <div className="min-w-0 flex-1">
          <div className="text-xs font-black text-[#DDD7FA]">Timer paused while helping your friend</div>
          <div className="text-[10px] text-white/60">Resumes automatically when you reply or {run.pauseRemaining ?? 0}s ends</div>
        </div>
      </div>
    );
  }

  if (!help) return null;

  // 3. Answered — STAYS VISIBLE until the end of this question!
  if (help.status === 'answered') {
    const answer = help.answerIndex != null ? run.question.options[help.answerIndex] : undefined;
    return (
      <div className="mb-2.5 flex items-center gap-2.5 rounded-2xl border border-[#2EE6A6]/50 bg-[#2EE6A6]/15 px-3.5 py-3 shadow-lg shadow-emerald-500/10">
        {help.helper ? <PlayerAvatar src={help.helper.avatar} name={help.helper.name} online={help.helper.online} className="h-9 w-9 shrink-0 ring-2 ring-[#2EE6A6]/50" /> : <span className="text-xl">💡</span>}
        <div className="min-w-0 flex-1">
          <div className="text-xs font-black text-[#2EE6A6]">💡 {helperName} suggests {help.answerIndex != null ? LETTERS[help.answerIndex] : 'an answer'}</div>
          <div className="text-xs font-bold text-white/90 leading-snug mt-0.5">{answer?.text || 'Tap an answer to submit.'}</div>
        </div>
      </div>
    );
  }
  if (help.status === 'declined') {
    return <div className="mb-2.5 rounded-2xl bg-white/5 px-3 py-2.5 text-xs text-white/60">{helperName} can't help right now.</div>;
  }
  if (help.status === 'cancelled') {
    return <div className="mb-2.5 rounded-2xl bg-white/5 px-3 py-2.5 text-xs text-white/60">Help request cancelled — timer resumed.</div>;
  }
  if (help.status === 'expired') {
    return <div className="mb-2.5 rounded-2xl bg-white/5 px-3 py-2.5 text-xs text-white/60">15s help timer expired — back to your question!</div>;
  }
  return null;
}

export function HelpInbox({ token, onRun, isAnswering, flash }: {
  token: string | null;
  onRun?: (s: RunState) => void;
  isAnswering?: boolean;
  flash: (m: string) => void;
}) {
  const [requests, setRequests] = useState<HelpRequest[]>([]);
  const [openId, setOpenId] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const hadRequestsRef = useRef(false);
  const onRunRef = useRef(onRun);
  onRunRef.current = onRun;

  useEffect(() => {
    if (!token) { setRequests([]); hadRequestsRef.current = false; return; }
    let alive = true;
    const load = async () => {
      if (document.visibilityState === 'hidden') return;
      try {
        const r = await api<{ requests: HelpRequest[]; run?: RunState | null }>('friend_help_inbox', { token });
        if (!alive) return;
        const list = r.requests || [];
        setRequests(list);
        // Sync helper's active run whenever a request arrives (auto-pause) or clears/expires (auto-resume)
        if (r.run && (list.length > 0 || hadRequestsRef.current)) {
          onRunRef.current?.(r.run);
        }
        hadRequestsRef.current = list.length > 0;
      } catch { /* best effort polling */ }
    };
    void load();
    const t = window.setInterval(load, 4000);
    return () => { alive = false; window.clearInterval(t); };
  }, [token]);

  // Smooth 1-second countdown on incoming help requests
  useEffect(() => {
    if (requests.length === 0) return;
    const t = window.setInterval(() => {
      setRequests(rs => rs.map(r => ({ ...r, secondsLeft: Math.max(0, r.secondsLeft - 1) })).filter(r => r.secondsLeft > 0));
    }, 1000);
    return () => window.clearInterval(t);
  }, [requests.length > 0]);

  const current = requests.find(r => r.id === openId) || null;
  const remove = (id: number) => setRequests(rs => rs.filter(r => r.id !== id));

  const answer = async (id: number, choice: number) => {
    if (busy) return;
    setBusy(true);
    try {
      const r = await api<{ ok: boolean; run?: RunState | null }>('friend_help_answer', { token, body: { id, choice } });
      if (r.run) onRunRef.current?.(r.run);
      flash('Answer sent! Both timers resumed.');
      remove(id);
      setOpenId(null);
    } catch (e: any) { flash(e.message); remove(id); setOpenId(null); }
    setBusy(false);
  };
  const decline = async (id: number) => {
    if (busy) return;
    setBusy(true);
    try {
      const r = await api<{ ok: boolean; run?: RunState | null }>('friend_help_decline', { token, body: { id } });
      if (r.run) onRunRef.current?.(r.run);
      remove(id);
      setOpenId(null);
    }
    catch (e: any) { flash(e.message); remove(id); setOpenId(null); }
    setBusy(false);
  };

  if (!token || requests.length === 0) return null;
  const first = requests[0];
  return (
    <>
      <div className="fixed left-1/2 top-3 z-[45] w-[min(92vw,28rem)] -translate-x-1/2">
        <div className="flex items-center gap-2 rounded-2xl border border-emerald-400/45 bg-slate-900/95 p-2.5 shadow-2xl shadow-black/50 backdrop-blur">
          <PlayerAvatar src={first.requester.avatar} name={first.requester.name} online={first.requester.online} className="h-9 w-9" />
          <div className="min-w-0 flex-1">
            <div className="truncate text-xs font-black">👥 {firstName(first.requester.name)} needs help</div>
            <div className="text-[10px] text-white/60">
              {first.secondsLeft}s left{isAnswering ? ' · ⏸ Your timer paused' : ''}{requests.length > 1 ? ` · +${requests.length - 1} more` : ''}
            </div>
          </div>
          <button onClick={() => setOpenId(first.id)} className="min-h-[36px] rounded-xl bg-emerald-400 px-3 text-[11px] font-black text-slate-900">Help</button>
          <button onClick={() => decline(first.id)} disabled={busy} aria-label="Decline help request" className="grid h-8 w-8 place-items-center rounded-full bg-white/10 text-xs text-white/55">✕</button>
        </div>
      </div>

      {current && (
        <Sheet title={`Help ${firstName(current.requester.name)}`} onClose={() => setOpenId(null)}>
          {isAnswering && (
            <div className="mb-2.5 rounded-xl border border-[#7C5CFF]/40 bg-[#7C5CFF]/15 px-3 py-2 text-[11px] font-bold text-[#DDD7FA]">
              ⏸ Your own question timer is paused until you reply or {current.secondsLeft}s ends.
            </div>
          )}
          <div className="flex items-center gap-2 rounded-2xl bg-white/5 p-3">
            <PlayerAvatar src={current.requester.avatar} name={current.requester.name} online={current.requester.online} className="h-10 w-10" />
            <div className="min-w-0 flex-1">
              <div className="truncate text-sm font-bold">{current.requester.name}</div>
              <div className="text-[11px] text-white/50">{current.category} · {current.secondsLeft}s left</div>
            </div>
          </div>
          <p className="mt-3 text-base font-bold leading-snug">{current.question}</p>
          <div className="mt-3 grid gap-2">
            {current.options.map((o, i) => (
              <button key={i} disabled={busy || o.removed} onClick={() => answer(current.id, i)} className={`min-h-[52px] rounded-xl border px-3 text-left text-sm font-semibold disabled:opacity-30 ${o.removed ? 'border-white/5 bg-white/5 line-through' : 'border-white/10 bg-white/5 hover:bg-white/10'}`}>
                <span className="mr-2 inline-grid h-6 w-6 place-items-center rounded-full bg-black/25 text-xs font-black">{LETTERS[i]}</span>
                {o.text}
              </button>
            ))}
          </div>
          <p className="mt-3 text-center text-[10px] text-white/40">You are suggesting an answer. Your friend decides what to submit.</p>
          <button disabled={busy} onClick={() => decline(current.id)} className="mt-2 min-h-[42px] w-full rounded-xl bg-white/10 text-xs font-bold text-white/60">Can't help right now</button>
        </Sheet>
      )}
    </>
  );
}
