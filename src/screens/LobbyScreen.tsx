import { useTheme } from '../lib/themeContext';
import { buildShareUrl } from '../game/room';
import type { RoomSession } from '../game/types';
import { isPublicRoom } from '../game/room';

type Props = {
  roomCode: string;
  session: RoomSession | null;
  role: 'drawer' | 'guesser' | null;
  playerName: string;
  onNameChange: (name: string) => void;
  onStart: () => void;
  onLeave: () => void;
};

export default function LobbyScreen({
  roomCode,
  session,
  role,
  onStart,
  onLeave,
}: Props) {
  const theme = useTheme();
  const dark = theme === 'dark';
  const shareUrl = buildShareUrl(roomCode);

  if (!session || !role) {
    return (
      <div className={`flex min-h-screen items-center justify-center ${dark ? 'bg-neutral-950 text-neutral-100' : 'bg-stone-50 text-stone-900'}`}>
        <div className="text-center">
          <p className="text-sm opacity-60">Joining room…</p>
          <p className="mt-2 text-2xl font-black tracking-widest">{roomCode}</p>
        </div>
      </div>
    );
  }

  return (
    <div className={`flex min-h-screen flex-col items-center justify-center px-6 py-12 ${dark ? 'bg-neutral-950 text-neutral-100' : 'bg-stone-50 text-stone-900'}`}>
      <div className="w-full max-w-md">
        <button onClick={onLeave} className="mb-5 text-xs font-bold uppercase tracking-wider opacity-60 hover:opacity-100">
          ← Leave room
        </button>

        <h1 className="mb-2 text-3xl font-black tracking-tight">Room {roomCode}</h1>
        <p className={`mb-6 text-sm ${dark ? 'text-neutral-400' : 'text-stone-500'}`}>
          {role === 'drawer' ? "You're the drawer. Share the link to invite guessers." : 'Waiting for the host to start…'}
        </p>

        {!isPublicRoom(roomCode) && (
          <div className={`mb-6 rounded-2xl border p-4 ${dark ? 'border-neutral-800 bg-neutral-900' : 'border-stone-200 bg-white'}`}>
            <div className="mb-3 text-xs font-bold uppercase tracking-wider opacity-60">Share link</div>
            <div className="flex gap-2">
              <input
                readOnly
                value={shareUrl}
                onFocus={(e) => e.currentTarget.select()}
                className={`flex-1 rounded-lg border px-3 py-2 text-xs ${dark ? 'border-neutral-700 bg-neutral-950 text-neutral-300' : 'border-stone-200 bg-stone-50 text-stone-700'}`}
              />
              <button
                onClick={() => navigator.clipboard.writeText(shareUrl)}
                className={`rounded-lg px-3 py-2 text-xs font-bold ${dark ? 'bg-amber-400 text-stone-950 hover:bg-amber-300' : 'bg-stone-900 text-amber-300 hover:bg-stone-800'}`}
              >
                Copy
              </button>
            </div>
          </div>
        )}

        {isPublicRoom(roomCode) && (
          <div className={`mb-6 rounded-2xl border p-4 ${dark ? 'border-neutral-800 bg-neutral-900' : 'border-stone-200 bg-white'}`}>
            <div className="mb-1 text-[10px] font-black uppercase tracking-wider opacity-60">
              Public Room
            </div>
            <p className="text-sm font-bold">Anyone can join at any time</p>
            <p className="mt-1 text-xs opacity-60">
              Share this URL — new players can hop in mid-game
            </p>
          </div>
        )}

        <div className={`mb-6 rounded-2xl border p-4 ${dark ? 'border-neutral-800 bg-neutral-900' : 'border-stone-200 bg-white'}`}>
          <div className="mb-3 text-xs font-bold uppercase tracking-wider opacity-60">
            Players ({session.players.length})
          </div>
          <ul className="space-y-2">
            {session.players.map((p) => (
              <li key={p.id} className="flex items-center justify-between text-sm">
                <span className="font-semibold">{p.name}</span>
                <span className={`rounded-full px-2 py-0.5 text-[10px] font-black uppercase ${p.role === 'drawer' ? 'bg-amber-300 text-stone-950' : 'bg-sky-200 text-stone-950'}`}>
                  {p.role}
                </span>
              </li>
            ))}
          </ul>
        </div>

        {role === 'drawer' ? (
          <button
            onClick={onStart}
            disabled={session.players.length < 2}
            className={`w-full rounded-xl py-3 text-sm font-black uppercase tracking-wider ${session.players.length < 2 ? 'cursor-not-allowed opacity-40' : ''} ${dark ? 'bg-amber-400 text-stone-950 hover:bg-amber-300' : 'bg-stone-900 text-amber-300 hover:bg-stone-800'}`}
          >
            {session.players.length < 2 ? 'Waiting for players…' : 'Start game'}
          </button>
        ) : (
          <div className={`rounded-xl py-3 text-center text-sm font-bold ${dark ? 'bg-neutral-800 text-neutral-400' : 'bg-stone-100 text-stone-500'}`}>
            Waiting for the drawer…
          </div>
        )}
      </div>
    </div>
  );
}