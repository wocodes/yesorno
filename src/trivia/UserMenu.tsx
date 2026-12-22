import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Sheet } from './TriviaApp';
import type { TUser } from './TriviaApp';
import { PlayerAvatar } from './Presence';
import { EASE_OUT, useUIV2 } from './motion';
import { getCountry, isNigeria } from './countries';

export function AvatarMenu({ user, onOpen, onSignOut }: {
  user: TUser;
  onOpen: (panel: 'settings' | 'history' | 'state' | 'feedback' | 'guide' | 'admin' | 'mastery' | 'friends' | 'promo') => void;
  onSignOut: () => void;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const v2 = useUIV2();

  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => { if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false); };
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, [open]);

  const pick = (p: 'settings' | 'history' | 'state' | 'feedback' | 'guide' | 'admin' | 'mastery' | 'friends' | 'promo') => { setOpen(false); onOpen(p); };
  const ng = isNigeria(user.countryCode);
  const country = getCountry(user.countryCode);

  const menuBody = (
    <div className="w-56 rounded-2xl border border-white/15 bg-slate-900/95 py-2 text-sm shadow-2xl backdrop-blur-xl">
      <div className="px-3.5 py-2 border-b border-white/10">
        <div className="font-bold truncate flex items-center gap-1.5"><span className="truncate">{user.name}</span><span className="shrink-0 text-[10px] leading-none opacity-85" aria-label={country.name}>{country.flag}</span></div>
        {user.rank && <div className="text-[11px] text-amber-300"><span className="mr-1 text-[10px] leading-none">{user.rank.badge}</span>{user.rank.title}</div>}
      </div>

      <button onClick={() => pick('guide')} className="w-full text-left px-3.5 py-2.5 hover:bg-white/10 flex items-center gap-2.5">
        <span>📖</span><span>How to Play & Guide</span>
      </button>
      <button onClick={() => pick('promo')} className="w-full text-left px-3.5 py-2.5 hover:bg-white/10 flex items-center gap-2.5">
        <span>📣</span><span className="flex-1">Promo Kit</span><span className="px-1.5 py-0.5 rounded-full bg-amber-400/20 text-amber-300 text-[9px] font-black">NEW</span>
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
      {ng && (
        <button onClick={() => pick('history')} className="w-full text-left px-3.5 py-2.5 hover:bg-white/10 flex items-center gap-2.5">
          <span>📜</span><span>My Rewards</span>
        </button>
      )}
      {ng && (
        <button onClick={() => pick('state')} className="w-full text-left px-3.5 py-2.5 hover:bg-white/10 flex items-center gap-2.5">
          <span>🇳🇬</span><span>{user.state ? `State: ${user.state}` : 'Rep Your State'}</span>
        </button>
      )}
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
  );

  return (
    <div className="relative" ref={ref}>
      <button onClick={() => setOpen(v => !v)} aria-label="Account menu" aria-expanded={open}
        className="flex leading-none rounded-full ring-2 ring-white/25 transition hover:ring-amber-400/60 active:scale-95">
        <PlayerAvatar src={user.avatar} name={user.name} online={user.online} className="w-10 h-10" />
      </button>

      {v2 ? (
        <AnimatePresence>
          {open && (
            <motion.div
              key="avatar-menu"
              initial={{ opacity: 0, y: -6, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -4, scale: 0.98 }}
              transition={{ duration: 0.2, ease: EASE_OUT }}
              className="absolute right-0 z-50 mt-2 origin-top-right"
            >
              {menuBody}
            </motion.div>
          )}
        </AnimatePresence>
      ) : open ? (
        <div className="absolute right-0 z-50 mt-2">{menuBody}</div>
      ) : null}
    </div>
  );
}

export function SettingsSheet({ user, onEditPrefs, theme, colorMode, onSetColorMode, isAdmin, onSetTheme, soundOn, onToggleSound, musicOn, onToggleMusic, musicVol, onMusicVol, voiceOn, onToggleVoice, readAloudOn, onToggleReadAloud, notifyOn, onToggleNotify, uiV2, canUseUIV2, onToggleUIV2, onClose }: {
  user?: TUser | null;
  onEditPrefs?: (step: 'country' | 'categories') => void;
  theme: 'classic' | 'neo' | 'v2';
  colorMode: 'dark' | 'light';
  onSetColorMode: (m: 'dark' | 'light') => void;
  isAdmin?: boolean;
  onSetTheme: (t: 'classic' | 'neo' | 'v2') => void;
  onToggleTheme: () => void;
  soundOn: boolean;
  onToggleSound: () => void;
  musicOn: boolean;
  onToggleMusic: () => void;
  musicVol: number;
  onMusicVol: (v: number) => void;
  voiceOn: boolean;
  onToggleVoice: () => void;
  readAloudOn: boolean;
  onToggleReadAloud: () => void;
  notifyOn: boolean;
  onToggleNotify: () => void;
  uiV2: boolean;
  canUseUIV2: boolean;
  onToggleUIV2: () => void;
  onClose: () => void;
}) {
  const country = getCountry(user?.countryCode);
  const ng = isNigeria(user?.countryCode);
  const favCount = user?.favCategories?.length ?? 0;

  return (
    <Sheet title="⚙️ Settings" onClose={onClose}>
      <div className="grid gap-3">
        {user && onEditPrefs && (
          <div className="rounded-2xl bg-white/5 p-3.5 grid gap-2.5">
            <div className="flex items-center justify-between gap-3">
              <div>
                <div className="font-bold text-sm">Country</div>
                <div className="text-xs text-white/65">{country.flag} {country.name}</div>
              </div>
              <button onClick={() => onEditPrefs('country')} className="min-h-[36px] px-3.5 rounded-xl bg-white/10 hover:bg-white/15 text-xs font-bold text-white/90">
                Change
              </button>
            </div>
            <div className="border-t border-white/10 pt-2.5 flex items-center justify-between gap-3">
              <div>
                <div className="font-bold text-sm">Favourite Topics</div>
                <div className="text-xs text-white/65">{favCount === 0 ? 'All topics' : `${favCount} topic${favCount === 1 ? '' : 's'} selected`}</div>
              </div>
              <button onClick={() => onEditPrefs('categories')} className="min-h-[36px] px-3.5 rounded-xl bg-white/10 hover:bg-white/15 text-xs font-bold text-white/90">
                Edit
              </button>
            </div>
          </div>
        )}

        {theme === 'v2' && (
          <div className="rounded-2xl bg-white/5 p-3.5">
            <div className="flex items-center justify-between gap-3">
              <div>
                <div className="font-bold text-sm">Appearance</div>
                <div className="text-xs text-white/50">{colorMode === 'dark' ? 'Dark Aurora (Default)' : 'Light Aurora'}</div>
              </div>
              <div className="flex gap-1.5 text-xs font-bold">
                <button onClick={() => onSetColorMode('dark')} className={`min-h-[36px] px-3 rounded-xl transition ${colorMode === 'dark' ? 'bg-amber-400 text-slate-900' : 'bg-white/10 text-white/75'}`}>
                  🌙 Dark
                </button>
                <button onClick={() => onSetColorMode('light')} className={`min-h-[36px] px-3 rounded-xl transition ${colorMode === 'light' ? 'bg-amber-400 text-slate-900' : 'bg-white/10 text-white/75'}`}>
                  ☀️ Light
                </button>
              </div>
            </div>
          </div>
        )}

        <div className="rounded-2xl bg-white/5 p-3.5">
          <div className="flex items-center justify-between gap-3">
            <div>
              <div className="font-bold text-sm">App View</div>
              <div className="text-xs text-white/50">{theme === 'v2' ? 'v2 Aurora (Default)' : theme === 'neo' ? 'v1 View' : 'Classic View'}</div>
            </div>
          </div>
          <div className={`mt-3 grid ${isAdmin ? 'grid-cols-3' : 'grid-cols-2'} gap-1.5 text-xs font-bold`}>
            <button onClick={() => onSetTheme('v2')} className={`min-h-[38px] rounded-xl ${theme === 'v2' ? 'bg-amber-400 text-slate-900' : 'bg-white/10 text-white/80'}`}>
              ✨ v2
            </button>
            <button onClick={() => onSetTheme('neo')} className={`min-h-[38px] rounded-xl ${theme === 'neo' ? 'bg-amber-400 text-slate-900' : 'bg-white/10 text-white/80'}`}>
              v1 View
            </button>
            {isAdmin && (
              <button onClick={() => onSetTheme('classic')} className={`min-h-[38px] rounded-xl ${theme === 'classic' ? 'bg-amber-400 text-slate-900' : 'bg-white/10 text-white/80'}`}>
                Classic
              </button>
            )}
          </div>
        </div>

        <div className="rounded-2xl bg-white/5 p-3.5 flex items-center justify-between gap-3">
          <div>
            <div className="font-bold text-sm">Host Voice</div>
            <div className="text-xs text-white/50">Natural game-show host reactions &amp; milestones</div>
          </div>
          <button onClick={onToggleVoice} className={`min-h-[40px] px-4 rounded-xl font-bold text-xs ${voiceOn ? 'bg-emerald-500 text-slate-900' : 'bg-white/10 text-white/70'}`}>
            {voiceOn ? '🎙️ On' : '🔇 Off'}
          </button>
        </div>

        <div className="rounded-2xl bg-white/5 p-3.5 flex items-center justify-between gap-3">
          <div>
            <div className="font-bold text-sm">Auto-Read Questions</div>
            <div className="text-xs text-white/50">Read each question aloud automatically</div>
          </div>
          <button onClick={onToggleReadAloud} className={`min-h-[40px] px-4 rounded-xl font-bold text-xs ${readAloudOn ? 'bg-emerald-500 text-slate-900' : 'bg-white/10 text-white/70'}`}>
            {readAloudOn ? '🔊 On' : '🔇 Off'}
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
            <div className="text-xs text-white/50">{ng ? 'Hearts refill, leaderboard drops & weekly prizes' : 'Hearts refill, leaderboard drops & duels'}</div>
          </div>
          <button onClick={onToggleNotify} className={`min-h-[40px] px-4 rounded-xl font-bold text-xs ${notifyOn ? 'bg-emerald-500 text-slate-900' : 'bg-white/10 text-white/70'}`}>
            {notifyOn ? '🔔 On' : '🔕 Off'}
          </button>
        </div>

        {canUseUIV2 && (
          <div className="rounded-2xl border border-amber-400/25 bg-amber-400/10 p-3.5">
            <div className="flex items-center justify-between gap-3">
              <div>
                <div className="flex items-center gap-2 text-sm font-bold text-amber-200">
                  <span>✨ UI v2 Motion Preview</span>
                  <span className="rounded-full border border-amber-300/30 bg-amber-300/10 px-1.5 py-0.5 text-[9px] font-black uppercase tracking-wide text-amber-200">Admin</span>
                </div>
                <div className="mt-0.5 text-xs text-white/50">Smooth sheets, answer reveals and transitions. Your progress is untouched.</div>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={uiV2}
                aria-label="Toggle UI v2 motion preview"
                onClick={onToggleUIV2}
                className={`relative h-7 w-12 shrink-0 rounded-full transition-colors ${uiV2 ? 'bg-amber-400' : 'bg-white/20'}`}
              >
                <span className={`absolute top-1 h-5 w-5 rounded-full bg-white shadow transition-all ${uiV2 ? 'left-6' : 'left-1'}`} />
              </button>
            </div>
            {theme !== 'neo' && (
              <p className="mt-2 text-[11px] text-amber-200/80">Switch to New UI to see the motion preview.</p>
            )}
            {uiV2 && theme === 'neo' && (
              <button onClick={onToggleUIV2} className="mt-2 text-[11px] font-bold text-amber-300 underline underline-offset-2">
                Reset to V1
              </button>
            )}
          </div>
        )}

        <div className="flex items-center justify-center gap-4 pt-1 text-[11px] text-white/45">
          <a href="/trivia-terms.html" target="_blank" rel="noopener noreferrer" className="underline underline-offset-2 hover:text-white/75">Terms of Service</a>
          <span>·</span>
          <a href="/trivia-privacy.html" target="_blank" rel="noopener noreferrer" className="underline underline-offset-2 hover:text-white/75">Privacy Policy</a>
        </div>
      </div>
    </Sheet>
  );
}
