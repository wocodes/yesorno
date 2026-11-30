import React from 'react';
import { 
  Vote, Plus, ShieldCheck, Search, SlidersHorizontal, 
  RotateCcw, User, Home, Lock, Download, Compass, Palette, BarChart3, ArrowLeftRight 
} from 'lucide-react';
import { AppZone, IssueCategory, AppView, UserProfile } from '../types';
import { ColorTone } from '../utils/theme';
import { isAdminUser } from '../utils/auth';
import { FANZONE_CATEGORIES, FANZONE_CATEGORY_META, navigateToZone } from '../fanzone/config';
import { ClubBadge } from '../fanzone/ClubBadge';

export type FeedSortOption = 'for-you' | 'active' | 'newest' | 'closing' | 'yes' | 'perspectives';

interface Props {
  selectedCategory: IssueCategory;
  onSelectCategory: (cat: IssueCategory) => void;
  searchQuery: string;
  onSearchChange: (query: string) => void;
  sortBy: FeedSortOption;
  onSortChange: (sort: FeedSortOption) => void;
  onOpenGuidelines: () => void;
  onOpenCreateModal: () => void;
  onOpenProfileSettings?: () => void;
  onOpenProfile?: (user: { username?: string; name: string; avatar?: string; email?: string; role?: string }) => void;
  onResetData: () => void;
  categoryCounts?: Record<string, number>;
  currentView: AppView;
  onNavigate: (view: AppView) => void;
  currentUser: UserProfile | null;
  showSearchMobile?: boolean;
  colorTone: ColorTone;
  onToggleColorTone: () => void;
  activeZone?: AppZone;
  onOpenClubPicker?: () => void;
}

const CIVIC_CATEGORIES: { key: IssueCategory; shortLabel: string; emoji: string }[] = [
  { key: 'All', shortLabel: 'All Issues', emoji: '🌐' },
  { key: 'Counselling', shortLabel: 'Counselling', emoji: '🛋️' },
  { key: 'Business', shortLabel: 'Business', emoji: '💼' },
  { key: 'Gender', shortLabel: 'Gender', emoji: '⚧️' },
  { key: 'Entertainment', shortLabel: 'Entertainment', emoji: '🎬' },
  { key: 'Workplace & Career', shortLabel: 'Workplace', emoji: '🏢' },
  { key: 'Family & Home', shortLabel: 'Family', emoji: '👨‍👩‍👧' },
  { key: 'Community & Neighborhood', shortLabel: 'Community', emoji: '🏡' },
  { key: 'Religious & Faith', shortLabel: 'Faith', emoji: '🕊️' },
  { key: 'Politics & Policy', shortLabel: 'Policy', emoji: '🏛️' },
  { key: 'Environment & Climate', shortLabel: 'Climate', emoji: '🌱' },
  { key: 'Economy & Finance', shortLabel: 'Economy', emoji: '📈' },
  { key: 'Education & Campus', shortLabel: 'Education', emoji: '🎓' },
  { key: 'Private & Internal', shortLabel: 'Private Circles', emoji: '🔒' },
];

const FANZONE_CATEGORY_ITEMS: { key: IssueCategory; shortLabel: string; emoji: string }[] = FANZONE_CATEGORIES.map(k => ({
  key: k,
  shortLabel: FANZONE_CATEGORY_META[k]?.shortLabel || k,
  emoji: FANZONE_CATEGORY_META[k]?.emoji || '⚽',
}));

export const Navbar: React.FC<Props> = ({
  selectedCategory,
  onSelectCategory,
  searchQuery,
  onSearchChange,
  sortBy,
  onSortChange,
  onOpenGuidelines,
  onOpenCreateModal,
  onOpenProfile,
  onResetData,
  currentView,
  onNavigate,
  currentUser,
  showSearchMobile = false,
  colorTone,
  onToggleColorTone,
  activeZone = 'civic',
  onOpenClubPicker,
}) => {
  const isFanZone = activeZone === 'fanzone';
  const CATEGORIES = isFanZone ? FANZONE_CATEGORY_ITEMS : CIVIC_CATEGORIES;

  return (
    <header 
      className="sticky top-0 z-30 bg-white/90 dark:bg-ink-900/90 backdrop-blur-xl shadow-soft transition-colors pwa-safe-top"
      style={{
        paddingTop: 'env(safe-area-inset-top, 0px)',
      }}
    >
      {/* Top Bar */}
      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-2.5">
        <div className="flex items-center justify-between gap-3">
          {/* Brand — links to dashboard ('app') when logged in */}
          <div className="flex items-center gap-2 sm:gap-3">
            <div 
              onClick={() => onNavigate(isFanZone ? 'app' : (currentUser ? 'app' : 'landing'))}
              className="flex items-center gap-2.5 cursor-pointer group"
            >
              {isFanZone ? (
                <>
                  <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-emerald-600 to-teal-500 flex items-center justify-center text-white shadow-glow group-hover:scale-105 transition-transform text-lg">
                    ⚽
                  </div>
                  <span className="font-extrabold text-lg sm:text-xl tracking-tight text-ink-950 dark:text-white font-sans">
                    Fan<span className="text-emerald-600 dark:text-emerald-400">Zone</span>
                  </span>
                </>
              ) : (
                <>
                  <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-brand-600 to-purple-600 flex items-center justify-center text-white shadow-glow group-hover:scale-105 transition-transform">
                    <Vote className="w-5 h-5" />
                  </div>
                  <span className="font-extrabold text-lg sm:text-xl tracking-tight text-ink-950 dark:text-white font-sans">
                    Yes<span className="text-gradient">Or</span>No
                  </span>
                </>
              )}
            </div>

            {/* Zone Switcher Pill */}
            <button
              type="button"
              onClick={() => navigateToZone(isFanZone ? 'civic' : 'fanzone')}
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-extrabold transition-all cursor-pointer border ${
                isFanZone
                  ? 'bg-slate-100 dark:bg-ink-800 text-slate-700 dark:text-zinc-200 border-slate-200/80 dark:border-white/10 hover:border-brand-500/40'
                  : 'bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-200/80 dark:border-emerald-500/30 hover:bg-emerald-100 dark:hover:bg-emerald-500/25'
              }`}
              title={isFanZone ? 'Return to YesOrNo Main' : 'Enter FanZone Football Banter & Polls'}
            >
              {isFanZone ? (
                <>
                  <ArrowLeftRight className="w-3 h-3" />
                  <span>YesOrNo</span>
                </>
              ) : (
                <>
                  <span>⚽</span>
                  <span>FanZone</span>
                </>
              )}
            </button>
            <a
              href="/trivia/"
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-extrabold border bg-amber-50 dark:bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-200/80 dark:border-amber-500/30 hover:bg-amber-100 dark:hover:bg-amber-500/25"
              title="Play 3Via trivia and win airtime"
            >
              <span>🧠</span>
              <span>3Via</span>
            </a>
          </div>

          {/* Desktop Search */}
          <div className="hidden md:flex items-center flex-1 max-w-md mx-4">
            <div className="relative w-full">
              <Search className="w-4 h-4 text-zinc-400 absolute left-3.5 top-2.5" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => onSearchChange(e.target.value)}
                placeholder={isFanZone ? 'Search football takes, players, or topics...' : 'Search issues, tags, or circles...'}
                className="w-full text-xs pl-10 pr-3 py-2 bg-zinc-100/80 dark:bg-ink-950 hover:bg-zinc-100 dark:hover:bg-ink-950/80 focus:bg-white dark:focus:bg-ink-900 rounded-xl focus:ring-2 focus:ring-brand-500 transition-all placeholder:text-zinc-400 dark:text-white"
              />
            </div>
          </div>

          {/* Actions */}
          <div className="flex items-center gap-1.5 sm:gap-2">
            {/* Club Flair Pill in FanZone */}
            {isFanZone && currentUser && onOpenClubPicker && (
              <button
                type="button"
                onClick={onOpenClubPicker}
                title="Change your Club Flair"
                className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-emerald-50 dark:bg-emerald-500/15 hover:bg-emerald-100 dark:hover:bg-emerald-500/25 text-emerald-800 dark:text-emerald-300 border border-emerald-200/70 dark:border-emerald-500/30 text-xs font-bold transition-all cursor-pointer"
              >
                {currentUser.favoriteClub ? (
                  <ClubBadge club={currentUser.favoriteClub} size="xs" showShortName />
                ) : (
                  <span>⚽ Pick Club</span>
                )}
              </button>
            )}

            {/* Home link — directs to Dashboard ('app') when logged in */}
            <button
              onClick={() => onNavigate(currentUser ? 'app' : 'landing')}
              className={`p-2 rounded-xl transition-colors hidden sm:flex items-center gap-1.5 text-xs font-semibold cursor-pointer ${
                currentView === 'app'
                  ? 'bg-brand-50 dark:bg-brand-500/20 text-brand-600 dark:text-brand-300'
                  : 'text-zinc-600 dark:text-zinc-300 hover:text-brand-600 dark:hover:text-brand-400 hover:bg-zinc-100 dark:hover:bg-ink-800'
              }`}
              title="Dashboard Home"
            >
              <Home className="w-4 h-4" />
              <span className="hidden lg:inline">Home</span>
            </button>

            {/* Discovery link */}
            <button
              onClick={() => onNavigate('discovery')}
              className={`p-2 rounded-xl transition-colors hidden sm:flex items-center gap-1.5 text-xs font-semibold cursor-pointer ${
                currentView === 'discovery'
                  ? 'bg-amber-50 dark:bg-amber-500/20 text-amber-600 dark:text-amber-300'
                  : 'text-zinc-600 dark:text-zinc-300 hover:text-amber-600 dark:hover:text-amber-400 hover:bg-zinc-100 dark:hover:bg-ink-800'
              }`}
              title="Discovery & Trending Issues"
            >
              <Compass className="w-4 h-4" />
              <span className="hidden lg:inline">Discovery</span>
            </button>

            {/* Admin Analytics link (Restricted to Admin Email Only) */}
            {isAdminUser(currentUser) && (
              <button
                onClick={() => onNavigate('analytics')}
                className={`p-2 rounded-xl transition-colors flex items-center gap-1.5 text-xs font-semibold cursor-pointer ${
                  currentView === 'analytics'
                    ? 'bg-emerald-50 dark:bg-emerald-500/20 text-emerald-600 dark:text-emerald-300'
                    : 'text-zinc-600 dark:text-zinc-300 hover:text-emerald-600 dark:hover:text-emerald-400 hover:bg-zinc-100 dark:hover:bg-ink-800'
                }`}
                title="Admin Analytics & Growth Telemetry"
              >
                <BarChart3 className="w-4 h-4" />
                <span className="hidden lg:inline">Analytics</span>
              </button>
            )}

            {/* Color Tone Switch (Full-Coloured vs Toned-Down) */}
            <button
              onClick={onToggleColorTone}
              className={`p-2 rounded-xl transition-all flex items-center justify-center cursor-pointer ${
                colorTone === 'toned'
                  ? 'bg-black text-white border border-zinc-700 dark:bg-white dark:text-black'
                  : 'bg-brand-50 dark:bg-brand-500/20 text-brand-600 dark:text-brand-300 hover:bg-brand-100 dark:hover:bg-brand-500/30'
              }`}
              title={colorTone === 'vibrant' ? 'Switch to X-Style Black & White Palette' : 'Switch to Vibrant Color Palette'}
              aria-label="Toggle color palette tone"
            >
              <Palette className="w-4 h-4 shrink-0" />
            </button>

            {/* Install PWA Button */}
            <button
              onClick={() => {
                localStorage.removeItem('yesorno_pwa_dismissed_v1');
                window.dispatchEvent(new Event('show-pwa-install'));
              }}
              className="p-2 text-zinc-600 dark:text-zinc-300 hover:text-brand-600 hover:bg-zinc-100 dark:hover:bg-ink-800 rounded-xl transition-colors hidden lg:flex items-center gap-1.5 text-xs font-semibold cursor-pointer"
              title="Install App"
            >
              <Download className="w-4 h-4 text-brand-500" />
            </button>

            {/* Community Guidelines Button */}
            <button
              onClick={onOpenGuidelines}
              className="p-2 rounded-xl hover:bg-zinc-100 dark:hover:bg-ink-800 text-zinc-600 dark:text-zinc-300 hover:text-emerald-700 text-xs font-semibold transition-all cursor-pointer"
              title="Community Guidelines"
            >
              <ShieldCheck className="w-4 h-4 text-emerald-500" />
            </button>

            {/* User Profile Avatar */}
            {currentUser ? (
              <button
                type="button"
                onClick={() => onOpenProfile?.({
                  username: currentUser.username,
                  name: currentUser.name,
                  avatar: currentUser.avatar,
                  email: currentUser.email,
                  role: currentUser.role,
                })}
                className="flex items-center gap-2 p-0.5 rounded-full hover:opacity-85 transition-opacity cursor-pointer group"
                title="View your public profile"
              >
                {currentUser.avatar ? (
                  <img 
                    src={currentUser.avatar} 
                    alt={currentUser.name} 
                    className="w-8 h-8 rounded-full object-cover ring-2 ring-slate-200 dark:ring-white/10 group-hover:ring-brand-500 transition-all" 
                    onError={(e) => {
                      (e.currentTarget as HTMLImageElement).src = `https://api.dicebear.com/7.x/initials/svg?seed=${encodeURIComponent(currentUser.name)}`;
                    }}
                  />
                ) : (
                  <div className="w-8 h-8 rounded-full bg-brand-500/15 text-brand-600 dark:text-brand-400 flex items-center justify-center font-bold text-xs ring-2 ring-slate-200 dark:ring-white/10 group-hover:ring-brand-500 transition-all">
                    {currentUser.name.charAt(0).toUpperCase()}
                  </div>
                )}
                <span className="max-w-[85px] truncate hidden sm:inline text-ink-900 dark:text-white font-semibold text-xs">
                  {currentUser.name.split(' ')[0]}
                </span>
              </button>
            ) : (
              <button
                onClick={() => onNavigate('auth')}
                className="flex items-center gap-2 py-1.5 px-3 rounded-xl bg-zinc-100/90 dark:bg-ink-800 hover:bg-zinc-200/80 dark:hover:bg-ink-700 text-xs font-semibold transition-all cursor-pointer"
              >
                <User className="w-4 h-4 text-brand-500" />
                <span>Sign In</span>
              </button>
            )}

            {/* Create Issue Button */}
            <button
              onClick={onOpenCreateModal}
              className={`${isFanZone ? 'bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl font-bold flex items-center gap-1.5 transition-all' : 'btn-brand'} text-xs py-2 px-3.5 shadow-glow cursor-pointer`}
            >
              <Plus className="w-4 h-4" />
              <span className="hidden sm:inline">{isFanZone ? 'New Take' : 'New Issue'}</span>
            </button>

            {/* Reset data (Local Dev Only) */}
            {import.meta.env.DEV && (
              <button
                onClick={onResetData}
                title="Reset local dev sample issues"
                className="p-2 text-zinc-400 hover:text-zinc-600 dark:hover:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-ink-800 rounded-xl transition-colors hidden lg:flex cursor-pointer"
                aria-label="Reset local dev sample issues"
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>

        {/* Mobile Search Input */}
        {showSearchMobile && (
          <div className="mt-2.5 md:hidden animate-fade-in">
            <div className="relative w-full">
              <Search className="w-4 h-4 text-zinc-400 absolute left-3.5 top-2.5" />
              <input
                type="text"
                autoFocus
                value={searchQuery}
                onChange={(e) => onSearchChange(e.target.value)}
                placeholder="Search issues, topics, or circles..."
                className="w-full text-xs pl-10 pr-3 py-2 bg-zinc-50 dark:bg-ink-950 border border-black/[0.06] dark:border-white/10 rounded-xl focus:ring-2 focus:ring-brand-500 dark:text-white"
              />
            </div>
          </div>
        )}
      </div>

      {/* Categories & Filter Bar */}
      <div className="bg-slate-100/60 dark:bg-ink-950/60 backdrop-blur-md">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-2 flex items-center justify-between gap-3">
          {/* Scrollable Categories Pills */}
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar py-0.5">
            {CATEGORIES.map(({ key, shortLabel, emoji }) => {
              const isSelected = selectedCategory === key;

              return (
                <button
                  key={key}
                  onClick={() => onSelectCategory(key)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap transition-all flex items-center gap-1.5 cursor-pointer ${
                    isSelected
                      ? 'bg-ink-950 dark:bg-brand-600 text-white shadow-soft'
                      : 'bg-white/90 dark:bg-ink-900 hover:bg-white dark:hover:bg-ink-800 text-zinc-600 dark:text-zinc-300 hover:text-ink-900 dark:hover:text-white'
                  }`}
                >
                  {key === 'Private & Internal' ? (
                    <Lock className="w-3 h-3 text-purple-500" />
                  ) : (
                    <span>{emoji}</span>
                  )}
                  <span>{shortLabel}</span>
                </button>
              );
            })}
          </div>

          {/* Sort Selector */}
          <div className="flex items-center gap-1.5 shrink-0">
            <SlidersHorizontal className="w-3.5 h-3.5 text-zinc-400 hidden sm:block" />
            <select
              value={sortBy}
              onChange={(e) => onSortChange(e.target.value as FeedSortOption)}
              className="text-xs bg-white/90 dark:bg-ink-900 rounded-xl px-2.5 py-1.5 text-ink-900 dark:text-white font-semibold focus:ring-2 focus:ring-brand-500 cursor-pointer"
            >
              <option value="for-you">🔥 Blended (Latest &amp; Most Popular)</option>
              <option value="active">Most Active</option>
              <option value="newest">Newest First</option>
              <option value="closing">Closing Soon</option>
              <option value="yes">Highest Yes%</option>
              <option value="perspectives">Most Responses</option>
            </select>
          </div>
        </div>
      </div>
    </header>
  );
};
