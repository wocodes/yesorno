import { useEffect, useState } from 'react';
import { Sheet, api } from './TriviaApp';
import { PlayerAvatar } from './Presence';
import { FriendButton } from './FriendButton';
import { getCountry, isNigeria, isoToFlag } from './countries';
import { QuickChatSheet, SendGiftSheet } from './SocialActions';
import { GemBadge, GemTrophyCase } from './GemRank';

export interface PublicPlayerProfile {
  id: string;
  name: string;
  avatar?: string;
  bestLevel: number;
  totalCorrect: number;
  state?: string;
  countryCode?: string;
  online?: boolean;
  lastSeen?: number;
  nudgeCooldownSec?: number;
  rank?: { title: string; badge: string; stone?: string; tier?: string | null; isMythic?: boolean };
  weeklyRank: number;
  weeklyScore: number;
  allRank: number;
  coinsEarned: number;
  airtimeReceived: number;
  airtimeCount: number;
  activeSeconds: number;
  activeTodaySeconds: number;
  streak: number;
  memberSince: number;
  runsPlayed: number;
  dailyCompleted: number;
  duels?: { played: number; won: number; lost: number; draws: number };
  friendStatus?: string;
  isSelf?: boolean;
}

export function shortPlayerName(name?: string) {
  const parts = (name || '').trim().split(/\s+/).filter(Boolean);
  if (parts.length <= 1) return parts[0] || 'Player';
  const last = parts[parts.length - 1];
  return `${parts[0]} ${(last[0] || '').toUpperCase()}.`;
}

function fmtDuration(seconds?: number) {
  const sec = Math.max(0, Math.round(seconds || 0));
  if (sec < 60) return `${sec}s`;
  const days = Math.floor(sec / 86400);
  const hours = Math.floor((sec % 86400) / 3600);
  const mins = Math.floor((sec % 3600) / 60);
  if (days > 0) return `${days}d ${hours}h`;
  if (hours > 0) return `${hours}h ${mins}m`;
  return `${mins}m`;
}

function fmtDate(timestamp?: number) {
  if (!timestamp) return '—';
  try {
    return new Date(timestamp * 1000).toLocaleDateString(undefined, { month: 'short', year: 'numeric' });
  } catch {
    return '—';
  }
}

export function fmtLastSeen(timestamp?: number) {
  if (!timestamp) return 'Offline';
  const diff = Math.max(0, Math.floor(Date.now() / 1000) - timestamp);
  if (diff < 60) return 'Last seen just now';
  if (diff < 3600) return `Last seen ${Math.floor(diff / 60)}m ago`;
  if (diff < 86400) return `Last seen ${Math.floor(diff / 3600)}h ago`;
  if (diff < 7 * 86400) return `Last seen ${Math.floor(diff / 86400)}d ago`;
  try {
    return `Last seen ${new Date(timestamp * 1000).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}`;
  } catch {
    return 'Offline';
  }
}

function fmtCooldown(sec: number) {
  const h = Math.floor(sec / 3600);
  const m = Math.max(1, Math.floor((sec % 3600) / 60));
  return h > 0 ? `${h}h ${m}m` : `${m}m`;
}

function Stat({ icon, label, value, sub }: { icon: string; label: string; value: string; sub?: string }) {
  return (
    <div className="rounded-2xl border border-white/10 bg-white/5 p-3">
      <div className="text-[10px] font-bold uppercase tracking-wide text-white/45">{label}</div>
      <div className="v2-kpi-num mt-0.5 truncate text-lg font-black text-white"><span className="mr-1">{icon}</span>{value}</div>
      {sub && <div className="mt-0.5 truncate text-[11px] text-white/40">{sub}</div>}
    </div>
  );
}

const checkV2 = () => typeof document !== 'undefined' && document.documentElement.dataset.triviaV2 === '1';

export function PlayerProfileSheet({ userId, token, onClose, flash }: {
  userId: string;
  token?: string | null;
  onClose: () => void;
  flash?: (m: string) => void;
}) {
  const [profile, setProfile] = useState<PublicPlayerProfile | null>(null);
  const [error, setError] = useState('');
  const [nudging, setNudging] = useState(false);
  const [nudgeCd, setNudgeCd] = useState(0);
  const [chatOpen, setChatOpen] = useState(false);
  const [giftOpen, setGiftOpen] = useState(false);

  useEffect(() => {
    let live = true;
    setProfile(null);
    setError('');
    setNudgeCd(0);
    api<{ profile: PublicPlayerProfile }>(`user_profile&id=${encodeURIComponent(userId)}`, { token })
      .then(r => {
        if (!live) return;
        if (r.profile) {
          setProfile(r.profile);
          setNudgeCd(r.profile.nudgeCooldownSec ?? 0);
        }
        else setError('Could not load this profile');
      })
      .catch((e: any) => { if (live) setError(e?.message || 'Could not load this profile'); });
    return () => { live = false; };
  }, [userId, token]);

  const sendNudge = async () => {
    if (!token || !profile || nudging || nudgeCd > 0) return;
    setNudging(true);
    try {
      const r = await api<{ ok: boolean; pushed: boolean; cooldownSec: number }>('nudge_player', {
        token,
        body: { targetId: profile.id },
      });
      setNudgeCd(r.cooldownSec || 43200);
      flash?.(`👋 Nudged ${shortPlayerName(profile.name)} to hop back into 3VIA-GO!`);
    } catch (e: any) {
      flash?.(e?.message || 'Could not send nudge');
    }
    setNudging(false);
  };

  const name = profile ? shortPlayerName(profile.name) : '';
  const ng = isNigeria(profile?.countryCode);
  const country = getCountry(profile?.countryCode);

  return (
    <Sheet title="Player profile" onClose={onClose}>
      {!profile && !error && <p className="py-8 text-center text-sm text-white/50">Loading profile…</p>}
      {error && <p className="py-8 text-center text-sm text-red-300">{error}</p>}
      {profile && (
        <>{checkV2() && profile.weeklyRank > 0 && (
          <div className="mb-3 p-4 rounded-[22px] bg-gradient-to-br from-[#FFD447] via-[#FFB82E] to-[#FF9F38] text-[#140E2E] shadow-lg shadow-amber-500/20">
            <div className="text-xs font-extrabold opacity-80">This week</div>
            <div className="v2-font-disp text-4xl font-extrabold leading-none my-1">#{profile.weeklyRank}</div>
            <div className="text-xs font-bold opacity-85">{profile.weeklyScore.toLocaleString()} pts</div>
          </div>
        )}
          <>
            <div className="flex items-start gap-3">
              <PlayerAvatar src={profile.avatar} name={name} online={profile.online} className="h-16 w-16" dotSize="h-3 w-3" />
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h4 className="flex min-w-0 items-center gap-1.5 text-xl font-black">
                    <span className="truncate">{name}</span>
                    <span className="shrink-0 text-[11px] leading-none opacity-85" aria-label={country.name}>{isoToFlag(profile.countryCode)}</span>
                  </h4>
                  {profile.isSelf && <span className="rounded-full bg-amber-400/15 px-2 py-0.5 text-[10px] font-black text-amber-300">YOU</span>}
                </div>
                <div className="mt-1">
                  <GemBadge totalPoints={profile.coinsEarned} rank={profile.rank} size="sm" />
                </div>
                <p className="mt-0.5 text-[11px] text-white/55">
                  {profile.online ? <span className="font-bold text-emerald-300">● Online now</span> : <span>{fmtLastSeen(profile.lastSeen)}</span>}
                  {profile.state ? ` · ${profile.state}` : ` · ${country.name}`}
                </p>
              </div>
              {!profile.isSelf && (
                <FriendButton token={token} userId={profile.id} name={name} status={profile.friendStatus} flash={flash ?? (() => undefined)} />
              )}
            </div>

            {!profile.isSelf && token && (
              <div className="mt-3 flex gap-2">
                <button
                  type="button"
                  onClick={() => setGiftOpen(true)}
                  className="flex-1 min-h-[40px] rounded-2xl bg-[#FFC832]/18 border border-[#FFC832]/40 text-[#FFD966] hover:bg-[#FFC832]/25 text-xs font-extrabold active:scale-[.98] transition"
                >
                  🎁 Send Gift
                </button>
                {profile.friendStatus === 'accepted' && (
                  <button
                    type="button"
                    onClick={() => setChatOpen(true)}
                    className="flex-1 min-h-[40px] rounded-2xl bg-[#7C5CFF]/22 border border-[#B8A6FF]/35 text-white hover:bg-[#7C5CFF]/30 text-xs font-extrabold active:scale-[.98] transition"
                  >
                    💬 Quick Chat
                  </button>
                )}
              </div>
            )}

            {!profile.isSelf && !profile.online && token && (
              <button
                type="button"
                disabled={nudging || nudgeCd > 0}
                onClick={sendNudge}
                className={`mt-3 w-full min-h-[42px] rounded-2xl px-4 text-xs font-extrabold transition active:scale-[.98] flex items-center justify-center gap-1.5 ${nudgeCd > 0
                  ? 'bg-white/5 border border-white/10 text-white/45 cursor-not-allowed'
                  : 'bg-gradient-to-r from-[#7C5CFF]/25 to-[#FFC832]/20 border border-[#FFC832]/35 text-[#FFD966] hover:from-[#7C5CFF]/35 hover:to-[#FFC832]/30'
                  }`}
              >
                {nudging
                  ? 'Sending nudge…'
                  : nudgeCd > 0
                    ? `👋 Nudged · available in ${fmtCooldown(nudgeCd)}`
                    : `👋 Nudge ${name.split(' ')[0]} back to 3VIA-GO`}
              </button>
            )}

            <div className="mt-4 grid grid-cols-2 gap-2">
              <Stat icon="⭐" label="Points earned" value={profile.coinsEarned.toLocaleString()} sub="Lifetime" />
              {ng ? (
                <Stat icon="📱" label="Airtime won" value={`₦${profile.airtimeReceived.toLocaleString()}`} sub={`${profile.airtimeCount} reward${profile.airtimeCount === 1 ? '' : 's'}`} />
              ) : (
                <Stat icon="🎮" label="Runs played" value={profile.runsPlayed.toLocaleString()} sub={`${profile.dailyCompleted} dailies`} />
              )}
              <Stat icon="🏆" label="This week" value={profile.weeklyRank ? `#${profile.weeklyRank}` : 'Unranked'} sub={`${profile.weeklyScore.toLocaleString()} pts`} />
              <Stat icon="👑" label="All-time" value={profile.allRank ? `#${profile.allRank}` : 'Unranked'} sub={`Best L${profile.bestLevel}`} />
              <Stat icon="⏱️" label="Active time" value={fmtDuration(profile.activeSeconds)} sub={`${fmtDuration(profile.activeTodaySeconds)} today`} />
              <Stat icon="🧠" label="Correct answers" value={profile.totalCorrect.toLocaleString()} sub={`${profile.streak}-day streak`} />
            </div>

            <GemTrophyCase totalPoints={profile.coinsEarned} />

            <div className="mt-3 rounded-2xl border border-white/10 bg-white/5 p-3 text-xs text-white/55">
              <div className="flex items-center justify-between gap-3"><span>Member since</span><span className="font-bold text-white/80">{fmtDate(profile.memberSince)}</span></div>
              <div className="mt-1.5 flex items-center justify-between gap-3"><span>Runs played</span><span className="font-bold text-white/80">{profile.runsPlayed.toLocaleString()}</span></div>
              <div className="mt-1.5 flex items-center justify-between gap-3"><span>Daily challenges</span><span className="font-bold text-white/80">{profile.dailyCompleted.toLocaleString()}</span></div>
              <div className="mt-1.5 flex items-center justify-between gap-3">
                <span>⚔️ Live Duels</span>
                <span className="font-bold text-white/80">
                  {(profile.duels?.played ?? 0).toLocaleString()} played · <span className="text-emerald-300">{profile.duels?.won ?? 0}W</span> · <span className="text-rose-300">{profile.duels?.lost ?? 0}L</span>
                </span>
              </div>
            </div>
            {profile.isSelf && <p className="mt-3 text-center text-[11px] text-white/35">This is your public player card.</p>}
          </>
        </>
      )}
      {chatOpen && profile && token && (
        <QuickChatSheet
          token={token}
          friend={{ id: profile.id, name, avatar: profile.avatar, online: profile.online }}
          onClose={() => setChatOpen(false)}
          flash={flash ?? (() => undefined)}
        />
      )}
      {giftOpen && profile && token && (
        <SendGiftSheet
          token={token}
          target={{ id: profile.id, name, avatar: profile.avatar, online: profile.online }}
          onClose={() => setGiftOpen(false)}
          flash={flash ?? (() => undefined)}
        />
      )}
    </Sheet>
  );
}
