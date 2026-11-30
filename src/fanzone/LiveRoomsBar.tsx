import React, { useEffect, useState, useCallback } from 'react';
import { Radio, Mic, Users, Headphones, Sparkles } from 'lucide-react';
import { FanZoneRoom } from '../types';
import { getClubById } from './config';
import { ClubBadge } from './ClubBadge';
import { listLiveRooms } from './liveApi';

interface Props {
  activeRoomId?: string | null;
  refreshSignal?: number;
  onStartRoom: () => void;
  onJoinRoom: (room: FanZoneRoom) => void;
}

export const LiveRoomsBar: React.FC<Props> = ({
  activeRoomId,
  refreshSignal = 0,
  onStartRoom,
  onJoinRoom,
}) => {
  const [rooms, setRooms] = useState<FanZoneRoom[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  const loadRooms = useCallback(async () => {
    const res = await listLiveRooms();
    setRooms(res.rooms || []);
    setIsLoading(false);
  }, []);

  useEffect(() => {
    loadRooms();
    const timer = setInterval(loadRooms, 20000);
    return () => clearInterval(timer);
  }, [loadRooms, refreshSignal]);

  return (
    <div className="rounded-2xl bg-gradient-to-r from-ink-950 via-emerald-950/90 to-ink-950 border border-emerald-500/30 p-3 sm:p-4 text-white shadow-soft">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2 min-w-0">
          <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-rose-500/20 border border-rose-400/40 text-rose-300 text-[10px] font-black uppercase tracking-wider shrink-0">
            <span className="w-2 h-2 rounded-full bg-rose-500 animate-pulse" />
            Live Audio
          </span>
          <h3 className="text-xs sm:text-sm font-extrabold tracking-tight truncate">
            FanZone Matchday Rooms
          </h3>
          {rooms.length > 0 && (
            <span className="text-[11px] font-semibold text-emerald-300/80 shrink-0">
              ({rooms.length} live)
            </span>
          )}
        </div>

        <button
          type="button"
          onClick={onStartRoom}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-ink-950 font-extrabold text-xs transition-colors cursor-pointer shrink-0 shadow-sm"
        >
          <Mic className="w-3.5 h-3.5" />
          <span>Go Live</span>
        </button>
      </div>

      {isLoading ? (
        <div className="mt-3 text-[11px] text-emerald-200/70 flex items-center gap-2">
          <Radio className="w-3.5 h-3.5 animate-pulse text-emerald-400" />
          <span>Checking live fan rooms...</span>
        </div>
      ) : rooms.length === 0 ? (
        <div className="mt-2.5 pt-2.5 border-t border-white/10 flex items-center justify-between gap-3 text-[11px] text-zinc-300">
          <span className="flex items-center gap-1.5 truncate">
            <Headphones className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
            <span className="truncate">
              No rooms live right now — kick off a post-match rant, transfer space, or watchalong.
            </span>
          </span>
          <button
            type="button"
            onClick={onStartRoom}
            className="hidden sm:inline-flex items-center gap-1 text-emerald-300 hover:text-emerald-200 font-bold shrink-0 cursor-pointer"
          >
            <Sparkles className="w-3 h-3" />
            Start first room →
          </button>
        </div>
      ) : (
        <div className="mt-3 flex items-stretch gap-2.5 overflow-x-auto pb-1 scrollbar-thin">
          {rooms.map((room) => {
            const clubs = room.clubIds
              .map((id) => getClubById(id))
              .filter((c): c is NonNullable<typeof c> => Boolean(c));
            const isActive = activeRoomId === room.id;

            return (
              <button
                key={room.id}
                type="button"
                onClick={() => onJoinRoom(room)}
                className={`min-w-[235px] max-w-[280px] text-left p-3 rounded-xl border transition-all cursor-pointer shrink-0 flex flex-col justify-between gap-2 ${
                  isActive
                    ? 'bg-emerald-500/20 border-emerald-400 shadow-glow'
                    : 'bg-white/[0.06] hover:bg-white/[0.11] border-white/15'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <span className="w-2 h-2 rounded-full bg-rose-500 animate-pulse shrink-0" />
                    <span className="text-[10px] font-bold uppercase tracking-wider text-rose-300">
                      LIVE
                    </span>
                    {clubs.length > 0 && (
                      <div className="flex items-center -space-x-1 ml-1">
                        {clubs.slice(0, 2).map((c) => (
                          <ClubBadge key={c.id} club={c} size="xs" />
                        ))}
                      </div>
                    )}
                  </div>
                  <span className="inline-flex items-center gap-1 text-[10px] font-mono font-bold text-emerald-300 bg-emerald-500/15 px-1.5 py-0.5 rounded-md">
                    <Users className="w-3 h-3" />
                    {room.participantCount}
                  </span>
                </div>

                <p className="text-xs font-bold text-white line-clamp-2 leading-snug">
                  {room.title}
                </p>

                <div className="flex items-center justify-between gap-2 pt-1 border-t border-white/10">
                  <div className="flex items-center gap-1.5 min-w-0">
                    {room.hostClub && <ClubBadge club={room.hostClub} size="xs" />}
                    <span className="text-[11px] text-zinc-300 truncate">
                      Host: {room.hostName}
                    </span>
                  </div>
                  <span className="text-[10px] font-extrabold text-emerald-300 shrink-0">
                    {isActive ? 'Listening' : 'Join →'}
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
};
