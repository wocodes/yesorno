import { useEffect, useRef, useState } from 'react';
import { Sheet } from './TriviaApp';
import type { TUser } from './TriviaApp';
import { PlayerAvatar } from './Presence';

export function AvatarMenu({ user, onOpen, onSignOut }: {
  user: TUser;
  onOpen: (panel: 'settings' | 'history' | 'state' | 'feedback' | 'guide' | 'admin' | 'mastery' | 'friends') => void;
  onSignOut: () => void;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => { if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false); };
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, [open]);

  const pick = (p: 'settings' | 'history' | 'state' | 'feedback' | 'guide' | 'admin' | 'mastery' | 'friends') => { setOpen(false); onOpen(p); };

  return (
    <div className="relative" ref={ref}>
      <button onClick={() => setOpen(v => !v)} aria-label="Account menu" aria-expanded={open}
        className="rounded-full ring-2 ring-white/25 hover:ring-amber-400/60 transition active:scale-95">
        <PlayerAvatar src={user.avatar} name={user.name} online={user.online} className="w-10 h-10" />
      </button>

      {open && (
        <div className="absolute right-0 mt-2 w-56 rounded-2xl bg-slate-900/95 backdrop-blur-xl border border-white/15 shadow-2xl py-2 z-50 text-sm">
          <div className="px-3.5 py-2 border-b border-white/10">
            <div className="font-bold truncate">{user.name}</div>
            {user.rank && <div className="text-[11px] text-amber-300">{user.rank.badge} {user.rank.title}</div>}
          </div>

          <button onClick={() => pick('guide')} className="w-full text-left px-3.5 py-2.5 hover:bg-white/10 flex items-center gap-2.5">
            <span>📖</span><span>How to Play & Guide</span>
          </button>
          <button onClick={() => pick('mastery')} className="w-full text-left px-3.5 py-2.5 hover:bg-white/10 flex items-center gap-2.5">
            <span>🎓</span><span>Category Mastery</span>
          </button>
          <button onClick={() => pick('friends')} className="w-full text-left px-3.5 py-2.5 hover:bg-white/10 flex items-center gap-2.5">
            <span>👥</span><span className="flex-1">Friends</span>
            {(user.friendRequests ?? 0) > 0 && <span className="grid h-5 min-w-5 place-items-center rounded-full bg-red-500 px-1 text-[10px] font-black text-white">{user.friendRequests}</span>}
          </button>
          <button onClick={() => pick('settings')} className="w-full text-left px-3.5 py-2.5 hover:bg-white/10 flex items-center gap-2.5">
            <span>⚙️</span><span>Settings</span>
          </button>
          <button onClick={() => pick('history')} className="w-full text-left px-3.5 py-2.5 hover:bg-white/10 flex items-center gap-2.5">
            <span>📜</span><span>My Rewards</span>
          </button>
          <button onClick={() => pick('state')} className="w-full text-left px-3.5 py-2.5 hover:bg-white/10 flex items-center gap-2.5">
            <span>🇳🇬</span><span>{user.state ? `State: ${user.state}` : 'Rep Your State'}</span>
          </button>
          <button onClick={() => pick('feedback')} className="w-full text-left px-3.5 py-2.5 hover:bg-white/10 flex items-center gap-2.5">
            <span>💬</span><span>Feedback</span>
          </button>

          {user.isAdmin && (
            <button onClick={() => pick('admin')} className="w-full text-left px-3.5 py-2.5 hover:bg-amber-400/15 text-amber-300 font-bold flex items-center gap-2.5 border-t border-white/10 mt-1 pt-2.5">
              <span>🛡️</span><span>Admin Panel</span>
            </button>
          )}

          <button onClick={() => { setOpen(false); onSignOut(); }} className="w-full text-left px-3.5 py-2.5 hover:bg-red-500/15 text-red-300 flex items-center gap-2.5 border-t border-white/10 mt-1 pt-2.5">
            <span>🚪</span><span>Sign out</span>
          </button>
        </div>
      )}
    </div>
  );
}

export function SettingsSheet({ theme, onToggleTheme, soundOn, onToggleSound, musicOn, onToggleMusic, musicVol, onMusicVol, notifyOn, onToggleNotify, onClose }: {
  theme: 'classic' | 'neo';
  onToggleTheme: () => void;
  soundOn: boolean;
  onToggleSound: () => void;
  musicOn: boolean;
  onToggleMusic: () => void;
  musicVol: number;
  onMusicVol: (v: number) => void;
  notifyOn: boolean;
  onToggleNotify: () => void;
  onClose: () => void;
}) {
  return (
    <Sheet title="⚙️ Settings" onClose={onClose}>
      <div className="grid gap-3">
        <div className="rounded-2xl bg-white/5 p-3.5 flex items-center justify-between gap-3">
          <div>
            <div className="font-bold text-sm">Interface Theme</div>
            <div className="text-xs text-white/50">{theme === 'neo' ? 'New UI (Aurora Glass)' : 'Classic UI'}</div>
          </div>
          <button onClick={onToggleTheme} className="min-h-[40px] px-3.5 rounded-xl bg-amber-400 text-slate-900 font-bold text-xs">
            {theme === 'neo' ? 'Switch to Classic' : 'Switch to New UI'}
          </button>
        </div>

        <div className="rounded-2xl bg-white/5 p-3.5 flex items-center justify-between gap-3">
          <div>
            <div className="font-bold text-sm">Sound Effects</div>
            <div className="text-xs text-white/50">Clicks, chimes, timer ticks</div>
          </div>
          <button onClick={onToggleSound} className={`min-h-[40px] px-4 rounded-xl font-bold text-xs ${soundOn ? 'bg-emerald-500 text-slate-900' : 'bg-white/10 text-white/70'}`}>
            {soundOn ? '🔊 On' : '🔇 Off'}
          </button>
        </div>

        <div className="rounded-2xl bg-white/5 p-3.5">
          <div className="flex items-center justify-between gap-3">
            <div>
              <div className="font-bold text-sm">Ambient Music</div>
              <div className="text-xs text-white/50">Background game soundtrack</div>
            </div>
            <button onClick={onToggleMusic} className={`min-h-[40px] px-4 rounded-xl font-bold text-xs ${musicOn ? 'bg-emerald-500 text-slate-900' : 'bg-white/10 text-white/70'}`}>
              {musicOn ? '🎵 On' : '🔇 Off'}
            </button>
          </div>
          {musicOn && (
            <div className="mt-3 flex items-center gap-3">
              <span className="text-xs text-white/60">Volume</span>
              <input type="range" min={0} max={100} value={Math.round(musicVol * 100)} onChange={e => onMusicVol(Number(e.target.value) / 100)} className="flex-1 accent-amber-400" />
              <span className="text-xs font-mono text-white/70 w-9 text-right">{Math.round(musicVol * 100)}%</span>
            </div>
          )}
        </div>
        <div className="rounded-2xl bg-white/5 p-3.5 flex items-center justify-between gap-3">
          <div>
            <div className="font-bold text-sm">Hearts & Rank Alerts</div>
            <div className="text-xs text-white/50">Hearts refill, leaderboard drops & weekly prizes</div>
          </div>
          <button onClick={onToggleNotify} className={`min-h-[40px] px-4 rounded-xl font-bold text-xs ${notifyOn ? 'bg-emerald-500 text-slate-900' : 'bg-white/10 text-white/70'}`}>
            {notifyOn ? '🔔 On' : '🔕 Off'}
          </button>
        </div>
      </div>
    </Sheet>
  );
}
