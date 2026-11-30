import { FanZoneRoom, FavoriteClub } from '../types';

const ENDPOINT = '/api-livekit.php';

export interface LiveRoomsListResponse {
  ok: boolean;
  configured: boolean;
  rooms: FanZoneRoom[];
}

export interface LiveSessionResponse {
  ok: boolean;
  room: FanZoneRoom;
  token: string;
  wsUrl: string;
  isSpeaker: boolean;
  error?: string;
  message?: string;
}

export class LiveApiError extends Error {
  code?: string;
  status: number;
  constructor(message: string, code?: string, status = 500) {
    super(message);
    this.name = 'LiveApiError';
    this.code = code;
    this.status = status;
  }
}

async function postLiveAction<T>(action: string, payload: Record<string, unknown>): Promise<T> {
  const res = await fetch(`${ENDPOINT}?action=${encodeURIComponent(action)}&_t=${Date.now()}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || data?.ok === false) {
    throw new LiveApiError(
      data?.message || `Live API request failed (${action})`,
      data?.error,
      res.status
    );
  }
  return data as T;
}

export async function listLiveRooms(): Promise<LiveRoomsListResponse> {
  try {
    const res = await fetch(`${ENDPOINT}?action=list_rooms&_t=${Date.now()}`, {
      cache: 'no-store',
      headers: { Accept: 'application/json' },
    });
    if (!res.ok) {
      return { ok: false, configured: false, rooms: [] };
    }
    const data = await res.json();
    return {
      ok: Boolean(data?.ok),
      configured: Boolean(data?.configured),
      rooms: Array.isArray(data?.rooms) ? data.rooms : [],
    };
  } catch {
    return { ok: false, configured: false, rooms: [] };
  }
}

export async function createLiveRoom(params: {
  title: string;
  hostId: string;
  hostName: string;
  hostEmail?: string;
  hostAvatar?: string;
  hostClub?: FavoriteClub | null;
  clubIds?: string[];
  linkedIssueId?: string | null;
}): Promise<LiveSessionResponse> {
  return postLiveAction<LiveSessionResponse>('create_room', params);
}

export async function joinLiveRoom(params: {
  roomId: string;
  userId: string;
  userName: string;
  userAvatar?: string;
  userClub?: FavoriteClub | null;
}): Promise<LiveSessionResponse> {
  return postLiveAction<LiveSessionResponse>('join_room', params);
}

export async function getLiveRoom(roomId: string): Promise<{ ok: boolean; room: FanZoneRoom }> {
  return postLiveAction<{ ok: boolean; room: FanZoneRoom }>('get_room', { roomId });
}

export async function toggleRaiseHand(params: {
  roomId: string;
  userId: string;
  userName: string;
  userClub?: FavoriteClub | null;
}): Promise<{ ok: boolean; room: FanZoneRoom }> {
  return postLiveAction<{ ok: boolean; room: FanZoneRoom }>('raise_hand', params);
}

export async function promoteSpeaker(params: {
  roomId: string;
  actorId: string;
  targetUserId: string;
}): Promise<{ ok: boolean; room: FanZoneRoom }> {
  return postLiveAction<{ ok: boolean; room: FanZoneRoom }>('promote_speaker', params);
}

export async function demoteSpeaker(params: {
  roomId: string;
  actorId: string;
  targetUserId: string;
}): Promise<{ ok: boolean; room: FanZoneRoom }> {
  return postLiveAction<{ ok: boolean; room: FanZoneRoom }>('demote_speaker', params);
}

export async function sendRoomHeartbeat(params: {
  roomId: string;
  participantCount?: number;
}): Promise<{ ok: boolean; room: FanZoneRoom | null }> {
  return postLiveAction<{ ok: boolean; room: FanZoneRoom | null }>('heartbeat', params);
}

export async function endLiveRoom(params: {
  roomId: string;
  actorId: string;
}): Promise<{ ok: boolean }> {
  return postLiveAction<{ ok: boolean }>('end_room', params);
}
