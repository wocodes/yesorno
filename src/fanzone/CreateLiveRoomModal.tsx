import React, { useState, useMemo } from 'react';
import { X, Mic, Radio, Search, AlertCircle } from 'lucide-react';
import { FavoriteClub, FanZoneRoom, Issue, UserProfile } from '../types';
import { GLOBAL_CLUBS, TOP_20_CLUBS } from './config';
import { ClubBadge } from './ClubBadge';
import { createLiveRoom, LiveApiError } from './liveApi';

interface Props {
  isOpen: boolean;
  currentUser: UserProfile | null;
  issues: Issue[];
  onClose: () => void;
  onRoomCreated: (session: {
    room: FanZoneRoom;
    token: string;
    wsUrl: string;
    isSpeaker: boolean;
  }) => void;
}

const TITLE_PRESETS = [
  'Post-Match Banter & Player Ratings',
  'Matchday Live Watchalong',
  'Transfer Window Rumors Room',
  'VAR & Ref Decisions Review',
];

export const CreateLiveRoomModal: React.FC<Props> = ({
  isOpen,
  currentUser,
  issues,
  onClose,
  onRoomCreated,
}) => {
  const [title, setTitle] = useState('');
  const [selectedClubs, setSelectedClubs] = useState<FavoriteClub[]>(() =>
    currentUser?.favoriteClub && currentUser.favoriteClub.id !== 'neutral'
      ? [currentUser.favoriteClub]
      : []
  );
  const [clubSearch, setClubSearch] = useState('');
  const [linkedIssueId, setLinkedIssueId] = useState<string>('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [needsConfigNotice, setNeedsConfigNotice] = useState(false);

  const fanZoneIssues = useMemo(
    () => issues.filter((i) => i.zone === 'fanzone' && !i.isDeletedByAuthor).slice(0, 25),
    [issues]
  );

  const filteredClubs = useMemo(() => {
    const q = clubSearch.trim().toLowerCase();
    if (!q) return TOP_20_CLUBS.slice(0, 12);
    return GLOBAL_CLUBS.filter(
      (c) =>
        c.id !== 'neutral' &&
        (c.name.toLowerCase().includes(q) ||
          c.shortName.toLowerCase().includes(q) ||
          (c.aliases || []).some((a) => a.toLowerCase().includes(q)))
    ).slice(0, 12);
  }, [clubSearch]);

  if (!isOpen) return null;

  const toggleClub = (club: FavoriteClub) => {
    setSelectedClubs((prev) => {
      if (prev.some((c) => c.id === club.id)) {
        return prev.filter((c) => c.id !== club.id);
      }
      if (prev.length >= 2) {
        return [prev[1], club];
      }
      return [...prev, club];
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser) return;
    const cleanTitle = title.trim();
    if (!cleanTitle) {
      setErrorMsg('Give your live room a topic so fans know what the banter is about.');
      return;
    }

    setIsSubmitting(true);
    setErrorMsg(null);
    setNeedsConfigNotice(false);

    try {
      const res = await createLiveRoom({
        title: cleanTitle,
        hostId: currentUser.id,
        hostName: currentUser.name || currentUser.username || 'Fan',
        hostEmail: currentUser.email,
        hostAvatar: currentUser.avatar,
        hostClub: currentUser.favoriteClub || null,
        clubIds: selectedClubs.map((c) => c.id),
        linkedIssueId: linkedIssueId || null,
      });

      setTitle('');
      onRoomCreated({
        room: res.room,
        token: res.token,
        wsUrl: res.wsUrl,
        isSpeaker: true,
      });
      onClose();
    } catch (err) {
      if (err instanceof LiveApiError && err.code === 'LIVEKIT_NOT_CONFIGURED') {
        setNeedsConfigNotice(true);
      }
      setErrorMsg(err instanceof Error ? err.message : 'Unable to start live room right now.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/65 backdrop-blur-sm animate-fade-in"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg rounded-3xl bg-white dark:bg-ink-900 border border-emerald-500/25 shadow-2xl overflow-hidden flex flex-col max-h-[90vh]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-4 bg-gradient-to-r from-emerald-950 via-ink-950 to-teal-950 text-white flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-emerald-500/20 border border-emerald-400/30 flex items-center justify-center">
              <Radio className="w-5 h-5 text-emerald-400" />
            </div>
            <div>
              <h2 className="text-base font-extrabold">Start FanZone Live Audio</h2>
              <p className="text-[11px] text-emerald-200/80">
                Host up to 8 speakers • Audio-only Spaces powered by LiveKit
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-white cursor-pointer"
            aria-label="Close"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4 overflow-y-auto">
          {errorMsg && (
            <div className="p-3 rounded-2xl bg-rose-50 dark:bg-rose-950/40 border border-rose-300 dark:border-rose-500/30 text-xs text-rose-800 dark:text-rose-200 space-y-1.5">
              <div className="flex items-center gap-2 font-bold">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{errorMsg}</span>
              </div>
              {needsConfigNotice && (
                <p className="text-[11px] text-rose-700 dark:text-rose-300">
                  Server needs <code>public/data/livekit_config.json</code> with{' '}
                  <code>wsUrl</code>, <code>apiKey</code>, and <code>apiSecret</code> from LiveKit Cloud.
                </p>
              )}
            </div>
          )}

          <div>
            <label className="block text-xs font-bold text-ink-700 dark:text-zinc-200 mb-1.5">
              Room Topic *
            </label>
            <input
              type="text"
              maxLength={90}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Arsenal vs City — Was that a penalty?!"
              className="w-full px-3.5 py-2.5 rounded-xl bg-zinc-50 dark:bg-ink-950 border border-zinc-200 dark:border-white/10 text-sm text-ink-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
              autoFocus
            />
            <div className="flex flex-wrap gap-1.5 mt-2">
              {TITLE_PRESETS.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setTitle(preset)}
                  className="text-[11px] px-2.5 py-1 rounded-full bg-zinc-100 dark:bg-white/5 hover:bg-emerald-50 dark:hover:bg-emerald-500/15 text-ink-600 dark:text-zinc-300 font-medium cursor-pointer transition-colors"
                >
                  {preset}
                </button>
              ))}
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="text-xs font-bold text-ink-700 dark:text-zinc-200">
                Tag Clubs (up to 2)
              </label>
              <span className="text-[11px] text-ink-400 dark:text-zinc-500">
                {selectedClubs.length}/2 selected
              </span>
            </div>

            {selectedClubs.length > 0 && (
              <div className="flex flex-wrap gap-2 mb-2">
                {selectedClubs.map((club) => (
                  <button
                    key={club.id}
                    type="button"
                    onClick={() => toggleClub(club)}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-500/15 border border-emerald-500/40 text-emerald-700 dark:text-emerald-300 text-xs font-bold cursor-pointer"
                  >
                    <ClubBadge club={club} size="xs" showName />
                    <X className="w-3 h-3" />
                  </button>
                ))}
              </div>
            )}

            <div className="relative mb-2">
              <Search className="w-3.5 h-3.5 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={clubSearch}
                onChange={(e) => setClubSearch(e.target.value)}
                placeholder="Search club to tag..."
                className="w-full pl-8 pr-3 py-1.5 rounded-xl bg-zinc-50 dark:bg-ink-950 border border-zinc-200 dark:border-white/10 text-xs text-ink-900 dark:text-white focus:outline-none focus:ring-1 focus:ring-emerald-500"
              />
            </div>

            <div className="flex flex-wrap gap-1.5">
              {filteredClubs.map((club) => {
                const isSelected = selectedClubs.some((c) => c.id === club.id);
                return (
                  <button
                    key={club.id}
                    type="button"
                    onClick={() => toggleClub(club)}
                    className={`inline-flex items-center gap-1.5 px-2 py-1 rounded-xl border text-[11px] font-semibold cursor-pointer transition-all ${
                      isSelected
                        ? 'bg-emerald-600 text-white border-emerald-600'
                        : 'bg-zinc-50 dark:bg-white/5 border-zinc-200 dark:border-white/10 text-ink-700 dark:text-zinc-200 hover:border-emerald-400'
                    }`}
                  >
                    <ClubBadge club={club} size="xs" showShortName />
                  </button>
                );
              })}
            </div>
          </div>

          {fanZoneIssues.length > 0 && (
            <div>
              <label className="block text-xs font-bold text-ink-700 dark:text-zinc-200 mb-1.5">
                Pin a FanZone Poll (optional)
              </label>
              <select
                value={linkedIssueId}
                onChange={(e) => setLinkedIssueId(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-zinc-50 dark:bg-ink-950 border border-zinc-200 dark:border-white/10 text-xs text-ink-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
              >
                <option value="">No pinned poll</option>
                {fanZoneIssues.map((iss) => (
                  <option key={iss.id} value={iss.id}>
                    {iss.title.length > 75 ? `${iss.title.slice(0, 75)}…` : iss.title}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div className="pt-2 flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl text-xs font-bold text-ink-600 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-white/5 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-60 text-white text-xs font-extrabold cursor-pointer shadow-glow"
            >
              <Mic className="w-4 h-4" />
              <span>{isSubmitting ? 'Starting Room...' : 'Go Live Now'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
