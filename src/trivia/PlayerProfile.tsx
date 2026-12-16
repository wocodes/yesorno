import { useEffect, useState } from 'react';
import { Sheet, api } from './TriviaApp';
import { PlayerAvatar } from './Presence';
import { FriendButton } from './FriendButton';

export interface PublicPlayerProfile {
  id: string;
  name: string;
  avatar?: string;
  bestLevel: number;
  totalCorrect: number;
  state?: string;
  online?: boolean;
  rank?: { title: string; badge: string };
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

  useEffect(() => {
    let live = true;
    setProfile(null);
    setError('');
    api<{ profile: PublicPlayerProfile }>(`user_profile&id=${encodeURIComponent(userId)}`, { token })
      .then(r => {
        if (!live) return;
        if (r.profile) setProfile(r.profile);
        else setError('Could not load this profile');
      })
      .catch((e: any) => { if (live) setError(e?.message || 'Could not load this profile'); });
    return () => { live = false; };
  }, [userId, token]);

  const name = profile ? shortPlayerName(profile.name) : '';

  return (
    <Sheet title="Player profile" onClose={onClose}>
      {!profile && !error && <p className="py-8 text-center text-sm text-white/50">Loading profile…</p>}
      {error && <p className="py-8 text-center text-sm text-red-300">{error}</p>}
      {profile && (
        <>{checkV2() && profile.weeklyRank > 0 && (
          <div className="mb-3 p-4 rounded-[22px] bg-gradient-to-br from-[#FFD447] via-[#FFB82E] to-[#FF9F38] text-[#140E2E] shadow-lg shadow-amber-500/20">
            <div className="text-xs font-extrabold opacity-80">This week</div>
            <div className="v2-font-disp text-4xl font-extrabold leading-none my-1">#{profile.weeklyRank}</div>
            <div className="text-xs font-bold opacity-85">{profile.weeklyScore.toLocaleString()} coins</div>
          </div>
        )}
        <>
          <div className="flex items-start gap-3">
            <PlayerAvatar src={profile.avatar} name={name} online={profile.online} className="h-16 w-16" dotSize="h-3 w-3" />
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <h4 className="truncate text-xl font-black">{name}</h4>
                {profile.isSelf && <span className="rounded-full bg-amber-400/15 px-2 py-0.5 text-[10px] font-black text-amber-300">YOU</span>}
              </div>
              <p className="mt-0.5 text-xs font-bold text-amber-300">{profile.rank?.badge ?? '🌱'} {profile.rank?.title ?? 'Player'}</p>
              <p className="mt-0.5 text-[11px] text-white/45">
                {profile.online ? 'Online now' : 'Offline'}{profile.state ? ` · ${profile.state}` : ''}
              </p>
            </div>
            {!profile.isSelf && (
              <FriendButton token={token} userId={profile.id} name={name} status={profile.friendStatus} flash={flash ?? (() => undefined)} />
            )}
          </div>

          <div className="mt-4 grid grid-cols-2 gap-2">
            <Stat icon="🪙" label="Coins earned" value={profile.coinsEarned.toLocaleString()} sub="Lifetime" />
            <Stat icon="📱" label="Airtime received" value={`₦${profile.airtimeReceived.toLocaleString()}`} sub={`${profile.airtimeCount} reward${profile.airtimeCount === 1 ? '' : 's'}`} />
            <Stat icon="🏆" label="This week" value={profile.weeklyRank ? `#${profile.weeklyRank}` : 'Unranked'} sub={`${profile.weeklyScore.toLocaleString()} coins`} />
            <Stat icon="👑" label="All-time" value={profile.allRank ? `#${profile.allRank}` : 'Unranked'} sub={`Best L${profile.bestLevel}`} />
            <Stat icon="⏱️" label="Active time" value={fmtDuration(profile.activeSeconds)} sub={`${fmtDuration(profile.activeTodaySeconds)} today`} />
            <Stat icon="🧠" label="Correct answers" value={profile.totalCorrect.toLocaleString()} sub={`${profile.streak}-day streak`} />
          </div>

          <div className="mt-3 rounded-2xl border border-white/10 bg-white/5 p-3 text-xs text-white/55">
            <div className="flex items-center justify-between gap-3"><span>Member since</span><span className="font-bold text-white/80">{fmtDate(profile.memberSince)}</span></div>
            <div className="mt-1.5 flex items-center justify-between gap-3"><span>Runs played</span><span className="font-bold text-white/80">{profile.runsPlayed.toLocaleString()}</span></div>
            <div className="mt-1.5 flex items-center justify-between gap-3"><span>Daily challenges</span><span className="font-bold text-white/80">{profile.dailyCompleted.toLocaleString()}</span></div>
          </div>
          {profile.isSelf && <p className="mt-3 text-center text-[11px] text-white/35">This is your public player card.</p>}
        </>
        </>
      )}
    </Sheet>
  );
}
