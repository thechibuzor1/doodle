const ROOM_PREFIX = 'doodle:room:';

export function makeRoomCode(): string {
  const chars = 'abcdefghjkmnpqrstuvwxyz23456789'; // no confusing chars
  let code = '';
  for (let i = 0; i < 6; i++) {
    code += chars[Math.floor(Math.random() * chars.length)];
  }
  return code;
}

export function makeChannelName(roomCode: string): string {
  return `${ROOM_PREFIX}${roomCode}`;
}

export function getClientId(): string {
  const KEY = 'doodle:clientId';
  let id = sessionStorage.getItem(KEY);
  if (!id) {
    id = crypto.randomUUID();
    sessionStorage.setItem(KEY, id);
  }
  return id;
}

export function getRoomFromUrl(): string | null {
  const params = new URLSearchParams(location.search);
  return params.get('room');
}

export function setRoomInUrl(code: string): void {
  const url = new URL(location.href);
  url.searchParams.set('room', code);
  history.replaceState(null, '', url.toString());
}

export function clearRoomFromUrl(): void {
  const url = new URL(location.href);
  url.searchParams.delete('room');
  history.replaceState(null, '', url.toString());
}

export function buildShareUrl(roomCode: string): string {
  const url = new URL(location.href);
  url.searchParams.set('room', roomCode);
  return url.toString();
}

export const PUBLIC_ROOM_CODE = 'PUBLIC';

export function isPublicRoom(code: string): boolean {
  return code.trim().toUpperCase() === PUBLIC_ROOM_CODE;
}