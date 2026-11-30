import React, { useEffect, useMemo, useRef, useState, useCallback } from 'react';
import {
  Room,
  RoomEvent,
  Track,
  Participant,
  RemoteTrack,
  RemoteTrackPublication,
  RemoteParticipant,
  DisconnectReason,
} from 'livekit-client';
import {
  Mic,
  MicOff,
  Hand,
  PhoneOff,
  Minimize2,
  Maximize2,
  Users,
  Share2,
  Volume2,
  Crown,
  UserPlus,
  UserMinus,
  Radio,
  ExternalLink,
} from 'lucide-react';
import { FanZoneRoom, FavoriteClub, Issue, UserProfile } from '../types';
import { getClubById } from './config';
import { ClubBadge } from './ClubBadge';
import {
  demoteSpeaker,
  endLiveRoom,
  getLiveRoom,
  joinLiveRoom,
  promoteSpeaker,
  sendRoomHeartbeat,
  toggleRaiseHand,
} from './liveApi';

export interface ActiveLiveSession {
  room: FanZoneRoom;
  token: string;
  wsUrl: string;
  isSpeaker: boolean;
}

interface ParticipantView {
  identity: string;
  name: string;
  club?: FavoriteClub | null;
  avatar?: string;
  isHost: boolean;
  isLocal: boolean;
  isSpeaking: boolean;
  isMicMuted: boolean;
}

interface FloatingReaction {
  id: string;
  emoji: string;
  senderName: string;
  leftPct: number;
}

interface Props {
  session: ActiveLiveSession | null;
  currentUser: UserProfile | null;
  issues: Issue[];
  onSessionChange: (
    next: ActiveLiveSession | null | ((prev: ActiveLiveSession | null) => ActiveLiveSession | null)
  ) => void;
  onOpenIssue: (issue: Issue) => void;
  onNotify: (type: 'success' | 'info' | 'warning', title: string, description?: string) => void;
  onRoomEndedOrLeft: () => void;
}

const REACTION_EMOJIS = ['⚽', '🔥', '🤡', '🚩', '👏'];

function parseParticipantMetadata(raw?: string): {
  club?: FavoriteClub | null;
  avatar?: string;
  isHost?: boolean;
} {
  if (!raw) return {};
  try {
    const parsed = JSON.parse(raw);
    return {
      club: parsed?.club || null,
      avatar: parsed?.avatar || undefined,
      isHost: Boolean(parsed?.isHost),
    };
  } catch {
    return {};
  }
}

export const LiveAudioRoomModal: React.FC<Props> = ({
  session,
  currentUser,
  issues,
  onSessionChange,
  onOpenIssue,
  onNotify,
  onRoomEndedOrLeft,
}) => {
  const [isMinimized, setIsMinimized] = useState(false);
  const [connectionState, setConnectionState] = useState<'connecting' | 'connected' | 'reconnecting' | 'disconnected'>('connecting');
  const [isMicEnabled, setIsMicEnabled] = useState(false);
  const [canAudioPlay, setCanAudioPlay] = useState(true);
  const [participants, setParticipants] = useState<ParticipantView[]>([]);
  const [activeSpeakerIds, setActiveSpeakerIds] = useState<Set<string>>(new Set());
  const [floatingReactions, setFloatingReactions] = useState<FloatingReaction[]>([]);
  const [isBusyAction, setIsBusyAction] = useState(false);

  const roomRef = useRef<Room | null>(null);
  const audioContainerRef = useRef<HTMLDivElement | null>(null);
  const sessionRef = useRef<ActiveLiveSession | null>(session);
  sessionRef.current = session;

  const isHost = Boolean(currentUser && session && session.room.hostId === currentUser.id);
  const pinnedIssue = useMemo(() => {
    if (!session?.room.linkedIssueId) return null;
    return issues.find((i) => i.id === session.room.linkedIssueId) || null;
  }, [session?.room.linkedIssueId, issues]);

  const roomClubs = useMemo(() => {
    if (!session) return [];
    return session.room.clubIds
      .map((id) => getClubById(id))
      .filter((c): c is NonNullable<typeof c> => Boolean(c));
  }, [session?.room.clubIds]);

  const syncParticipantsFromRoom = useCallback(
    (lkRoom: Room, activeIds: Set<string>) => {
      const currentRoomMeta = sessionRef.current?.room;
      const list: ParticipantView[] = [];

      const mapOne = (p: Participant, isLocal: boolean): ParticipantView => {
        const meta = parseParticipantMetadata(p.metadata);
        const audioPub = p.getTrackPublication(Track.Source.Microphone);
        const isMuted = audioPub ? audioPub.isMuted : true;
        return {
          identity: p.identity,
          name: p.name || p.identity,
          club: meta.club || null,
          avatar: meta.avatar,
          isHost: meta.isHost || p.identity === currentRoomMeta?.hostId,
          isLocal,
          isSpeaking: activeIds.has(p.identity),
          isMicMuted: isMuted,
        };
      };

      if (lkRoom.localParticipant && lkRoom.localParticipant.identity) {
        list.push(mapOne(lkRoom.localParticipant, true));
      }
      lkRoom.remoteParticipants.forEach((rp) => {
        list.push(mapOne(rp, false));
      });

      setParticipants(list);
    },
    []
  );

  const refreshTokenForRoleChange = useCallback(
    async (roomId: string) => {
      if (!currentUser) return;
      try {
        const joined = await joinLiveRoom({
          roomId,
          userId: currentUser.id,
          userName: currentUser.name || currentUser.username || 'Fan',
          userAvatar: currentUser.avatar,
          userClub: currentUser.favoriteClub || null,
        });
        onSessionChange({
          room: joined.room,
          token: joined.token,
          wsUrl: joined.wsUrl,
          isSpeaker: joined.isSpeaker,
        });
      } catch {
        // Silent; fallback polling handles ended state
      }
    },
    [currentUser, onSessionChange]
  );

  // Connect / reconnect LiveKit Room when roomId or token changes
  useEffect(() => {
    if (!session) {
      if (roomRef.current) {
        roomRef.current.disconnect();
        roomRef.current = null;
      }
      return;
    }

    let cancelled = false;
    const lkRoom = new Room({
      adaptiveStream: true,
      dynacast: true,
      audioCaptureDefaults: {
        echoCancellation: true,
        noiseSuppression: true,
        autoGainControl: true,
      },
    });
    roomRef.current = lkRoom;
    setConnectionState('connecting');

    const attachAudioTrack = (track: RemoteTrack) => {
      if (track.kind !== Track.Kind.Audio) return;
      const el = track.attach() as HTMLAudioElement;
      el.autoplay = true;
      el.dataset.livekitSid = track.sid || '';
      audioContainerRef.current?.appendChild(el);
    };

    const detachAudioTrack = (track: Track) => {
      track.detach().forEach((el) => el.remove());
    };

    let latestActiveIds = new Set<string>();

    lkRoom
      .on(RoomEvent.Connected, async () => {
        if (cancelled) return;
        setConnectionState('connected');
        setCanAudioPlay(lkRoom.canPlaybackAudio);

        // Attach already-published audio tracks
        lkRoom.remoteParticipants.forEach((rp) => {
          rp.trackPublications.forEach((pub) => {
            if (pub.isSubscribed && pub.track && pub.track.kind === Track.Kind.Audio) {
              attachAudioTrack(pub.track as RemoteTrack);
            }
          });
        });

        // Auto-enable mic for the room host; listeners/promoted speakers stay muted until tap
        if (session.isSpeaker && currentUser?.id === session.room.hostId) {
          try {
            await lkRoom.localParticipant.setMicrophoneEnabled(true);
            if (!cancelled) setIsMicEnabled(true);
          } catch {
            if (!cancelled) setIsMicEnabled(false);
          }
        } else {
          setIsMicEnabled(false);
        }

        syncParticipantsFromRoom(lkRoom, latestActiveIds);
      })
      .on(RoomEvent.Reconnecting, () => {
        if (!cancelled) setConnectionState('reconnecting');
      })
      .on(RoomEvent.Reconnected, () => {
        if (!cancelled) {
          setConnectionState('connected');
          syncParticipantsFromRoom(lkRoom, latestActiveIds);
        }
      })
      .on(RoomEvent.Disconnected, (reason?: DisconnectReason) => {
        if (cancelled) return;
        setConnectionState('disconnected');
        if (reason === DisconnectReason.ROOM_DELETED) {
          onNotify('info', 'Live Room Ended', 'The host closed this audio room.');
          onSessionChange(null);
          onRoomEndedOrLeft();
        }
      })
      .on(
        RoomEvent.TrackSubscribed,
        (track: RemoteTrack, _pub: RemoteTrackPublication, _rp: RemoteParticipant) => {
          attachAudioTrack(track);
          syncParticipantsFromRoom(lkRoom, latestActiveIds);
        }
      )
      .on(RoomEvent.TrackUnsubscribed, (track: Track) => {
        detachAudioTrack(track);
        syncParticipantsFromRoom(lkRoom, latestActiveIds);
      })
      .on(RoomEvent.ParticipantConnected, () => {
        syncParticipantsFromRoom(lkRoom, latestActiveIds);
      })
      .on(RoomEvent.ParticipantDisconnected, () => {
        syncParticipantsFromRoom(lkRoom, latestActiveIds);
      })
      .on(RoomEvent.TrackMuted, () => {
        syncParticipantsFromRoom(lkRoom, latestActiveIds);
      })
      .on(RoomEvent.TrackUnmuted, () => {
        syncParticipantsFromRoom(lkRoom, latestActiveIds);
      })
      .on(RoomEvent.LocalTrackPublished, () => {
        syncParticipantsFromRoom(lkRoom, latestActiveIds);
      })
      .on(RoomEvent.LocalTrackUnpublished, () => {
        syncParticipantsFromRoom(lkRoom, latestActiveIds);
      })
      .on(RoomEvent.AudioPlaybackStatusChanged, () => {
        setCanAudioPlay(lkRoom.canPlaybackAudio);
      })
      .on(RoomEvent.ActiveSpeakersChanged, (speakers: Participant[]) => {
        latestActiveIds = new Set(speakers.map((s) => s.identity));
        setActiveSpeakerIds(latestActiveIds);
        syncParticipantsFromRoom(lkRoom, latestActiveIds);
      })
      .on(RoomEvent.DataReceived, (payload: Uint8Array) => {
        try {
          const text = new TextDecoder().decode(payload);
          const msg = JSON.parse(text);
          if (msg?.type === 'reaction' && msg.emoji) {
            const rx: FloatingReaction = {
              id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
              emoji: String(msg.emoji),
              senderName: String(msg.senderName || 'Fan'),
              leftPct: 12 + Math.floor(Math.random() * 72),
            };
            setFloatingReactions((prev) => [...prev.slice(-14), rx]);
            setTimeout(() => {
              setFloatingReactions((prev) => prev.filter((item) => item.id !== rx.id));
            }, 2400);
          } else if (msg?.type === 'role_changed' && currentUser && msg.targetUserId === currentUser.id) {
            onNotify(
              msg.isSpeaker ? 'success' : 'info',
              msg.isSpeaker ? 'Invited to the Stage!' : 'Moved to Audience',
              msg.isSpeaker
                ? 'You now have mic access. Tap Unmute to speak!'
                : 'The host moved you back to the audience.'
            );
            refreshTokenForRoleChange(session.room.id);
          } else if (msg?.type === 'room_ended') {
            onNotify('info', 'Live Room Ended', 'The host ended this FanZone session.');
            onSessionChange(null);
            onRoomEndedOrLeft();
          }
        } catch {
          // Ignore malformed payloads
        }
      });

    lkRoom.connect(session.wsUrl, session.token).catch((err) => {
      if (cancelled) return;
      setConnectionState('disconnected');
      onNotify(
        'warning',
        'Audio Connection Failed',
        err instanceof Error ? err.message : 'Check LiveKit Cloud URL and credentials.'
      );
    });

    return () => {
      cancelled = true;
      if (audioContainerRef.current) {
        audioContainerRef.current.innerHTML = '';
      }
      lkRoom.disconnect();
      if (roomRef.current === lkRoom) {
        roomRef.current = null;
      }
    };
  }, [session?.room.id, session?.token, session?.wsUrl]);

  // Periodic room metadata polling & heartbeat
  useEffect(() => {
    if (!session) return;
    const roomId = session.room.id;

    const pollState = async () => {
      try {
        const res = await getLiveRoom(roomId);
        if (!res?.room || res.room.status === 'ended') {
          onNotify('info', 'Live Room Ended', 'This audio room is no longer live.');
          onSessionChange(null);
          onRoomEndedOrLeft();
          return;
        }
        onSessionChange((prev) => (prev ? { ...prev, room: res.room } : prev));
      } catch {
        // Ignore transient network errors
      }
    };

    const sendBeat = async () => {
      const count = Math.max(1, participants.length || session.room.participantCount || 1);
      try {
        await sendRoomHeartbeat({ roomId, participantCount: count });
      } catch {
        // Ignore transient errors
      }
    };

    const pollTimer = setInterval(pollState, 8000);
    const beatTimer = setInterval(sendBeat, 25000);
    return () => {
      clearInterval(pollTimer);
      clearInterval(beatTimer);
    };
  }, [session?.room.id, participants.length]);

  if (!session) return null;

  const { room, isSpeaker } = session;
  const hasRaisedHand = Boolean(
    currentUser && room.raisedHands.some((h) => h.userId === currentUser.id)
  );

  const stageParticipants = participants.filter(
    (p) => p.identity === room.hostId || room.speakers.includes(p.identity)
  );
  const audienceParticipants = participants.filter(
    (p) => p.identity !== room.hostId && !room.speakers.includes(p.identity)
  );

  const publishDataMessage = async (data: Record<string, unknown>) => {
    const lkRoom = roomRef.current;
    if (!lkRoom || connectionState !== 'connected') return;
    try {
      const encoded = new TextEncoder().encode(JSON.stringify(data));
      await lkRoom.localParticipant.publishData(encoded, { reliable: true });
    } catch {
      // Non-critical
    }
  };

  const handleToggleMic = async () => {
    const lkRoom = roomRef.current;
    if (!lkRoom || !isSpeaker) return;
    const next = !isMicEnabled;
    try {
      await lkRoom.localParticipant.setMicrophoneEnabled(next);
      setIsMicEnabled(next);
    } catch {
      onNotify(
        'warning',
        'Microphone Permission Needed',
        'Allow microphone access in your browser to speak on stage.'
      );
    }
  };

  const handleEnableAudio = async () => {
    const lkRoom = roomRef.current;
    if (!lkRoom) return;
    try {
      await lkRoom.startAudio();
      setCanAudioPlay(lkRoom.canPlaybackAudio);
    } catch {
      // Ignore
    }
  };

  const handleSendReaction = async (emoji: string) => {
    const rx: FloatingReaction = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      emoji,
      senderName: currentUser?.name || 'You',
      leftPct: 12 + Math.floor(Math.random() * 72),
    };
    setFloatingReactions((prev) => [...prev.slice(-14), rx]);
    setTimeout(() => {
      setFloatingReactions((prev) => prev.filter((item) => item.id !== rx.id));
    }, 2400);

    await publishDataMessage({
      type: 'reaction',
      emoji,
      senderName: currentUser?.name || 'Fan',
    });
  };

  const handleRaiseHand = async () => {
    if (!currentUser || isBusyAction) return;
    setIsBusyAction(true);
    try {
      const res = await toggleRaiseHand({
        roomId: room.id,
        userId: currentUser.id,
        userName: currentUser.name || currentUser.username || 'Fan',
        userClub: currentUser.favoriteClub || null,
      });
      onSessionChange((prev) => (prev ? { ...prev, room: res.room } : prev));
    } catch (err) {
      onNotify('warning', 'Could Not Update Hand', err instanceof Error ? err.message : undefined);
    } finally {
      setIsBusyAction(false);
    }
  };

  const handlePromote = async (targetUserId: string) => {
    if (!currentUser || isBusyAction) return;
    setIsBusyAction(true);
    try {
      const res = await promoteSpeaker({
        roomId: room.id,
        actorId: currentUser.id,
        targetUserId,
      });
      onSessionChange((prev) => (prev ? { ...prev, room: res.room } : prev));
      await publishDataMessage({
        type: 'role_changed',
        targetUserId,
        isSpeaker: true,
      });
      onNotify('success', 'Speaker Invited', 'They can now unmute and join the stage.');
    } catch (err) {
      onNotify('warning', 'Could Not Invite Speaker', err instanceof Error ? err.message : undefined);
    } finally {
      setIsBusyAction(false);
    }
  };

  const handleDemote = async (targetUserId: string) => {
    if (!currentUser || isBusyAction) return;
    setIsBusyAction(true);
    try {
      const res = await demoteSpeaker({
        roomId: room.id,
        actorId: currentUser.id,
        targetUserId,
      });
      onSessionChange((prev) => (prev ? { ...prev, room: res.room } : prev));
      await publishDataMessage({
        type: 'role_changed',
        targetUserId,
        isSpeaker: false,
      });
    } catch (err) {
      onNotify('warning', 'Could Not Move Listener', err instanceof Error ? err.message : undefined);
    } finally {
      setIsBusyAction(false);
    }
  };

  const handleLeaveOrEnd = async () => {
    if (isHost && currentUser) {
      await publishDataMessage({ type: 'room_ended' });
      try {
        await endLiveRoom({ roomId: room.id, actorId: currentUser.id });
      } catch {
        // Still close locally
      }
      onNotify('info', 'Live Room Closed', 'Thanks for hosting on FanZone Live!');
    } else {
      onNotify('info', 'Left Audio Room');
    }
    roomRef.current?.disconnect();
    onSessionChange(null);
    onRoomEndedOrLeft();
  };

  const handleShareRoom = async () => {
    const url = `${window.location.origin}/fanzone#live/${room.id}`;
    try {
      await navigator.clipboard.writeText(url);
      onNotify('success', 'Room Link Copied', 'Share it with friends so they can join the call.');
    } catch {
      onNotify('info', 'Room Link', url);
    }
  };

  return (
    <>
      {/* Hidden container managing subscribed LiveKit audio elements */}
      <div ref={audioContainerRef} className="hidden" aria-hidden="true" />

      {isMinimized ? (
        <div className="fixed bottom-4 right-4 z-50 w-[calc(100vw-2rem)] max-w-sm rounded-2xl bg-ink-950/95 border border-emerald-500/40 text-white p-3 shadow-2xl backdrop-blur-md flex items-center justify-between gap-2.5">
          <button
            type="button"
            onClick={() => setIsMinimized(false)}
            className="flex items-center gap-2.5 min-w-0 flex-1 text-left cursor-pointer"
          >
            <span className="w-8 h-8 rounded-xl bg-rose-500/20 border border-rose-400/40 flex items-center justify-center shrink-0">
              <Radio className="w-4 h-4 text-rose-400 animate-pulse" />
            </span>
            <div className="min-w-0">
              <p className="text-xs font-extrabold truncate">{room.title}</p>
              <p className="text-[10px] text-emerald-300 font-medium truncate">
                {participants.length || room.participantCount} in room • Tap to expand
              </p>
            </div>
          </button>

          <div className="flex items-center gap-1.5 shrink-0">
            {isSpeaker && (
              <button
                type="button"
                onClick={handleToggleMic}
                className={`p-2 rounded-xl cursor-pointer transition-colors ${
                  isMicEnabled
                    ? 'bg-emerald-500 text-ink-950'
                    : 'bg-white/10 hover:bg-white/20 text-zinc-200'
                }`}
                title={isMicEnabled ? 'Mute mic' : 'Unmute mic'}
              >
                {isMicEnabled ? <Mic className="w-4 h-4" /> : <MicOff className="w-4 h-4" />}
              </button>
            )}
            <button
              type="button"
              onClick={() => setIsMinimized(false)}
              className="p-2 rounded-xl bg-white/10 hover:bg-white/20 text-white cursor-pointer"
              title="Expand room"
            >
              <Maximize2 className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={handleLeaveOrEnd}
              className="p-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white cursor-pointer"
              title={isHost ? 'End room' : 'Leave room'}
            >
              <PhoneOff className="w-4 h-4" />
            </button>
          </div>
        </div>
      ) : (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-black/70 backdrop-blur-md">
          <div className="relative w-full max-w-2xl rounded-3xl bg-gradient-to-b from-ink-950 via-ink-950 to-emerald-950/95 border border-emerald-500/30 text-white shadow-2xl overflow-hidden flex flex-col max-h-[92vh]">
            {/* Floating emoji reactions layer */}
            <div className="pointer-events-none absolute inset-x-0 bottom-20 top-16 overflow-hidden z-20">
              {floatingReactions.map((rx) => (
                <div
                  key={rx.id}
                  style={{ left: `${rx.leftPct}%` }}
                  className="absolute bottom-2 flex flex-col items-center animate-bounce"
                >
                  <span className="text-2xl drop-shadow">{rx.emoji}</span>
                  <span className="text-[9px] px-1.5 py-0.5 rounded-full bg-black/60 text-white/90 font-semibold">
                    {rx.senderName.split(' ')[0]}
                  </span>
                </div>
              ))}
            </div>

            {/* Header */}
            <div className="px-4 sm:px-6 py-4 border-b border-white/10 flex items-start justify-between gap-3">
              <div className="min-w-0 space-y-1.5">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-rose-500/20 border border-rose-400/40 text-rose-300 text-[10px] font-black uppercase tracking-wider">
                    <span className="w-2 h-2 rounded-full bg-rose-500 animate-pulse" />
                    {connectionState === 'connected' ? 'LIVE' : connectionState.toUpperCase()}
                  </span>
                  <span className="inline-flex items-center gap-1 text-[11px] font-mono text-emerald-300">
                    <Users className="w-3.5 h-3.5" />
                    {Math.max(participants.length, 1)} listening
                  </span>
                  {roomClubs.map((club) => (
                    <ClubBadge key={club.id} club={club} size="xs" showShortName className="bg-white/10 px-2 py-0.5 rounded-full" />
                  ))}
                </div>
                <h2 className="text-base sm:text-lg font-extrabold leading-snug">
                  {room.title}
                </h2>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={handleShareRoom}
                  className="p-2 rounded-xl bg-white/10 hover:bg-white/20 text-zinc-200 cursor-pointer"
                  title="Copy room invite link"
                >
                  <Share2 className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setIsMinimized(true)}
                  className="p-2 rounded-xl bg-white/10 hover:bg-white/20 text-zinc-200 cursor-pointer"
                  title="Minimize and browse FanZone"
                >
                  <Minimize2 className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={handleLeaveOrEnd}
                  className="px-3 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-extrabold cursor-pointer flex items-center gap-1.5"
                >
                  <PhoneOff className="w-3.5 h-3.5" />
                  <span>{isHost ? 'End' : 'Leave'}</span>
                </button>
              </div>
            </div>

            {/* Body */}
            <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-5">
              {!canAudioPlay && (
                <button
                  type="button"
                  onClick={handleEnableAudio}
                  className="w-full p-3 rounded-2xl bg-amber-500 text-ink-950 font-extrabold text-xs flex items-center justify-center gap-2 cursor-pointer shadow-md"
                >
                  <Volume2 className="w-4 h-4" />
                  <span>Browser muted room audio — Tap here to Enable Audio</span>
                </button>
              )}

              {pinnedIssue && (
                <div className="p-3 rounded-2xl bg-emerald-500/10 border border-emerald-400/25 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <span className="text-[10px] font-black uppercase tracking-wider text-emerald-300">
                      Pinned Poll
                    </span>
                    <p className="text-xs font-bold text-white truncate">{pinnedIssue.title}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setIsMinimized(true);
                      onOpenIssue(pinnedIssue);
                    }}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-ink-950 text-[11px] font-extrabold shrink-0 cursor-pointer"
                  >
                    <span>Vote</span>
                    <ExternalLink className="w-3 h-3" />
                  </button>
                </div>
              )}

              {/* Stage Speakers */}
              <div>
                <div className="flex items-center justify-between mb-3">
                  <h3 className="text-xs font-extrabold uppercase tracking-wider text-emerald-300">
                    On Stage ({stageParticipants.length}/{room.maxSpeakers})
                  </h3>
                  <span className="text-[11px] text-zinc-400">
                    Audio-only debate
                  </span>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  {stageParticipants.map((sp) => {
                    const isSpeaking = sp.isSpeaking || activeSpeakerIds.has(sp.identity);
                    return (
                      <div
                        key={sp.identity}
                        className={`relative rounded-2xl p-3 bg-white/[0.06] border transition-all flex flex-col items-center text-center gap-2 ${
                          isSpeaking
                            ? 'border-emerald-400 ring-2 ring-emerald-400/40 bg-emerald-500/10'
                            : 'border-white/10'
                        }`}
                      >
                        <div className="relative">
                          {sp.avatar ? (
                            <img
                              src={sp.avatar}
                              alt={sp.name}
                              className="w-12 h-12 rounded-full object-cover border-2 border-white/20"
                            />
                          ) : (
                            <div className="w-12 h-12 rounded-full bg-emerald-600/40 border-2 border-white/20 flex items-center justify-center text-sm font-black">
                              {sp.name.slice(0, 2).toUpperCase()}
                            </div>
                          )}

                          {sp.club && (
                            <div className="absolute -bottom-1 -right-1 bg-ink-950 rounded-full p-0.5 border border-white/20">
                              <ClubBadge club={sp.club} size="xs" />
                            </div>
                          )}

                          <span
                            className={`absolute -top-1 -right-1 w-5 h-5 rounded-full flex items-center justify-center border border-ink-950 ${
                              sp.isMicMuted ? 'bg-zinc-700 text-zinc-300' : 'bg-emerald-500 text-ink-950'
                            }`}
                          >
                            {sp.isMicMuted ? <MicOff className="w-3 h-3" /> : <Mic className="w-3 h-3" />}
                          </span>
                        </div>

                        <div className="min-w-0 w-full">
                          <p className="text-xs font-bold truncate">
                            {sp.name} {sp.isLocal ? '(You)' : ''}
                          </p>
                          <div className="flex items-center justify-center gap-1 mt-0.5">
                            {sp.isHost ? (
                              <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300 text-[9px] font-black uppercase">
                                <Crown className="w-2.5 h-2.5" /> Host
                              </span>
                            ) : (
                              <span className="text-[10px] text-zinc-400">Speaker</span>
                            )}
                          </div>
                        </div>

                        {isHost && !sp.isHost && (
                          <button
                            type="button"
                            onClick={() => handleDemote(sp.identity)}
                            className="text-[10px] text-rose-300 hover:text-rose-200 inline-flex items-center gap-1 cursor-pointer"
                          >
                            <UserMinus className="w-3 h-3" />
                            <span>Remove mic</span>
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Raised Hands Queue (Visible to Host, and shows queue count to others) */}
              {room.raisedHands.length > 0 && (
                <div className="rounded-2xl bg-amber-500/10 border border-amber-400/25 p-3.5 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-extrabold text-amber-300 flex items-center gap-1.5">
                      <Hand className="w-3.5 h-3.5" />
                      Requests to Speak ({room.raisedHands.length})
                    </span>
                  </div>
                  <div className="space-y-2">
                    {room.raisedHands.map((req) => (
                      <div
                        key={req.userId}
                        className="flex items-center justify-between gap-2 bg-black/25 px-3 py-2 rounded-xl"
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          {req.club && <ClubBadge club={req.club} size="xs" />}
                          <span className="text-xs font-bold truncate">{req.name}</span>
                        </div>
                        {isHost && (
                          <button
                            type="button"
                            disabled={isBusyAction}
                            onClick={() => handlePromote(req.userId)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-ink-950 text-[11px] font-extrabold cursor-pointer shrink-0"
                          >
                            <UserPlus className="w-3 h-3" />
                            <span>Invite to Mic</span>
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Listeners */}
              <div>
                <h3 className="text-xs font-extrabold uppercase tracking-wider text-zinc-400 mb-2.5">
                  Audience ({audienceParticipants.length})
                </h3>
                {audienceParticipants.length === 0 ? (
                  <p className="text-xs text-zinc-400">
                    Share this room link so fellow fans can tune in and raise their hand.
                  </p>
                ) : (
                  <div className="flex flex-wrap gap-2">
                    {audienceParticipants.map((lp) => (
                      <div
                        key={lp.identity}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-full bg-white/[0.06] border border-white/10 text-xs"
                      >
                        {lp.club && <ClubBadge club={lp.club} size="xs" />}
                        <span className="font-medium">
                          {lp.name} {lp.isLocal ? '(You)' : ''}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* Bottom Controls */}
            <div className="px-4 sm:px-6 py-3.5 border-t border-white/10 bg-black/30 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-1.5">
                {REACTION_EMOJIS.map((emoji) => (
                  <button
                    key={emoji}
                    type="button"
                    onClick={() => handleSendReaction(emoji)}
                    className="w-9 h-9 rounded-xl bg-white/10 hover:bg-white/20 text-base flex items-center justify-center transition-transform active:scale-90 cursor-pointer"
                    title={`React ${emoji}`}
                  >
                    {emoji}
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-2">
                {isSpeaker ? (
                  <button
                    type="button"
                    onClick={handleToggleMic}
                    className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-extrabold cursor-pointer transition-colors ${
                      isMicEnabled
                        ? 'bg-emerald-500 hover:bg-emerald-400 text-ink-950 shadow-glow'
                        : 'bg-white/15 hover:bg-white/25 text-white'
                    }`}
                  >
                    {isMicEnabled ? <Mic className="w-4 h-4" /> : <MicOff className="w-4 h-4" />}
                    <span>{isMicEnabled ? 'Mic Live' : 'Unmute Mic'}</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={isBusyAction}
                    onClick={handleRaiseHand}
                    className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-extrabold cursor-pointer transition-colors ${
                      hasRaisedHand
                        ? 'bg-amber-500 hover:bg-amber-400 text-ink-950'
                        : 'bg-white/15 hover:bg-white/25 text-white'
                    }`}
                  >
                    <Hand className="w-4 h-4" />
                    <span>{hasRaisedHand ? 'Lower Hand' : 'Raise Hand'}</span>
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
