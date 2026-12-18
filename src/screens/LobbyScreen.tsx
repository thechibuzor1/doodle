import { useEffect, useState } from 'react';
import { useTheme } from '../lib/themeContext';
import { buildShareUrl, isPublicRoom } from '../game/room';
import type { RoomSession } from '../game/types';

type Props = {
  roomCode: string;
  session: RoomSession | null;
  role: 'drawer' | 'guesser' | null;
  playerName: string;
  onNameChange: (name: string) => void;
  onStart: () => void;
  onLeave: () => void;
};

function getHealthUrl(): string | null {
  const wsUrl = (import.meta.env.VITE_WS_URL as string | undefined)?.trim();
  if (!wsUrl) return null;
  try {
    const parsed = new URL(wsUrl);
    parsed.protocol = parsed.protocol === 'wss:' ? 'https:' : 'http:';
    parsed.pathname = '/health';
    parsed.search = '';
    return parsed.toString();
  } catch {
    return null;
  }
}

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

  const inkBorder = dark ? 'border-neutral-700' : 'border-stone-900';
  const hardShadow = dark
    ? 'shadow-[5px_5px_0px_#000000]'
    : 'shadow-[5px_5px_0px_#1c1917]';
  const hardShadowSm = dark
    ? 'shadow-[3px_3px_0px_#000000]'
    : 'shadow-[3px_3px_0px_#1c1917]';

  const dotGridStyle = {
    backgroundColor: dark ? '#0a0a0a' : '#FFFDF7',
    backgroundImage: dark
      ? 'radial-gradient(#262626 1.25px, transparent 1.25px)'
      : 'radial-gradient(#d6d3d1 1.35px, transparent 1.35px)',
    backgroundSize: '22px 22px',
  };

  const [elapsedSec, setElapsedSec] = useState(0);
  const [copied, setCopied] = useState(false);

  // Cold-start timer & periodic /health wake-up ping while waiting for session
  useEffect(() => {
    if (session && role) return;

    const start = Date.now();
    const interval = window.setInterval(() => {
      setElapsedSec(Math.floor((Date.now() - start) / 1000));
    }, 500);

    const healthUrl = getHealthUrl();
    const pingServer = () => {
      if (!healthUrl) return;
      fetch(healthUrl, { cache: 'no-store' }).catch(() => {});
    };

    pingServer();
    const wakeInterval = window.setInterval(pingServer, 5000);

    return () => {
      window.clearInterval(interval);
      window.clearInterval(wakeInterval);
      setElapsedSec(0);
    };
  }, [session, role]);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1500);
    } catch {
      // Fallback if clipboard API is blocked
    }
  };

  // --- Connecting / Cold-start state ---
  if (!session || !role) {
    const isWaking = elapsedSec >= 5;
    const isSlow = elapsedSec >= 15;

    const statusMessages = [
      'Sharpening virtual pencils…',
      'Waking up the doodle server…',
      'Warming up the inkwell…',
      'Syncing room state…',
      'Almost ready to sketch…',
    ];
    const activeTip =
      statusMessages[Math.floor(elapsedSec / 4) % statusMessages.length];

    return (
      <div
        style={dotGridStyle}
        className={`flex min-h-screen flex-col items-center justify-center px-6 py-12 ${
          dark ? 'text-neutral-100' : 'text-stone-900'
        }`}
      >
        <style>{`
          @keyframes doodleBounce {
            0%, 100% { transform: translateY(0) rotate(0deg); }
            50% { transform: translateY(-10px) rotate(-6deg); }
          }
          @keyframes stripeSlide {
            0% { background-position: 0 0; }
            100% { background-position: 36px 0; }
          }
          .animate-doodle-bounce {
            animation: doodleBounce 1.1s cubic-bezier(0.36, 0, 0.24, 1) infinite;
          }
          .animate-stripe-slide {
            background-image: repeating-linear-gradient(
              -45deg,
              transparent,
              transparent 8px,
              rgba(28, 25, 23, 0.14) 8px,
              rgba(28, 25, 23, 0.14) 16px
            );
            background-size: 36px 36px;
            animation: stripeSlide 0.85s linear infinite;
          }
        `}</style>

        <div
          className={`w-full max-w-md rounded-3xl border-2 p-7 text-center ${inkBorder} ${hardShadow} ${
            dark ? 'bg-neutral-900' : 'bg-white'
          }`}
        >
          {/* Animated bouncing badge cluster */}
          <div className="mb-5 flex items-center justify-center gap-2.5">
            {[
              { emoji: '✏️', bg: 'bg-amber-300', delay: '0ms' },
              { emoji: '🎨', bg: 'bg-sky-300', delay: '140ms' },
              { emoji: '⚡', bg: 'bg-emerald-300', delay: '280ms' },
            ].map((item, i) => (
              <div
                key={i}
                style={{ animationDelay: item.delay }}
                className={`animate-doodle-bounce flex h-12 w-12 items-center justify-center rounded-2xl border-2 text-xl ${inkBorder} ${hardShadowSm} ${item.bg}`}
              >
                {item.emoji}
              </div>
            ))}
          </div>

          <span
            className={`mb-3 inline-block rounded-full border-2 px-3.5 py-1 text-[11px] font-black uppercase tracking-wider ${inkBorder} ${
              isWaking
                ? 'bg-amber-300 text-stone-950'
                : 'bg-sky-300 text-stone-950'
            }`}
          >
            {isWaking ? `Waking Server · ${elapsedSec}s` : 'Connecting'}
          </span>

          <p className="text-[11px] font-bold uppercase tracking-widest opacity-55">
            Room Code
          </p>
          <p className="mt-1 text-3xl font-black tracking-[0.22em]">
            {roomCode}
          </p>

          {/* Animated striped progress bar */}
          <div
            className={`mx-auto mt-5 h-3.5 w-full overflow-hidden rounded-full border-2 ${inkBorder} ${
              dark ? 'bg-neutral-800' : 'bg-stone-100'
            }`}
          >
            <div
              className={`animate-stripe-slide h-full rounded-full transition-all duration-700 ${
                isSlow
                  ? 'w-[88%] bg-amber-400'
                  : isWaking
                    ? 'w-[62%] bg-amber-300'
                    : 'w-[32%] bg-sky-400'
              }`}
            />
          </div>

          {/* Rotating playful status line */}
          <p
            key={activeTip}
            className={`mt-4 text-sm font-black ${
              dark ? 'text-neutral-200' : 'text-stone-800'
            }`}
          >
            {activeTip}
          </p>

          <p className="mt-1.5 text-xs font-medium opacity-60">
            {isSlow
              ? 'Still spinning up from sleep—thanks for hanging tight!'
              : isWaking
                ? 'Free-tier cold starts usually take 10–30 seconds.'
                : 'Establishing live WebSocket connection…'}
          </p>

          <button
            type="button"
            onClick={onLeave}
            className={`mt-6 w-full rounded-xl border-2 py-2.5 text-xs font-black uppercase tracking-wider transition-all active:translate-x-0.5 active:translate-y-0.5 active:shadow-none ${inkBorder} ${hardShadowSm} ${
              dark
                ? 'bg-neutral-800 text-neutral-200 hover:bg-neutral-700'
                : 'bg-stone-100 text-stone-800 hover:bg-stone-200'
            }`}
          >
            ← Back / Leave Room
          </button>
        </div>
      </div>
    );
  }

  // --- Connected Lobby ---
  const publicRoom = isPublicRoom(roomCode);

  return (
    <div
      style={dotGridStyle}
      className={`flex min-h-screen flex-col items-center justify-center px-6 py-12 ${
        dark ? 'text-neutral-100' : 'text-stone-900'
      }`}
    >
      <div className="w-full max-w-md">
        <button
          type="button"
          onClick={onLeave}
          className="mb-5 text-xs font-black uppercase tracking-wider opacity-65 transition-opacity hover:opacity-100"
        >
          ← Leave room
        </button>

        <div className="mb-6 flex items-start justify-between gap-3">
          <div>
            <h1 className="text-3xl font-black tracking-tight">
              Room {roomCode}
            </h1>
            <p
              className={`mt-1 text-sm ${
                dark ? 'text-neutral-400' : 'text-stone-600'
              }`}
            >
              {role === 'drawer'
                ? "You're the host & drawer. Share the link to invite guessers."
                : 'Waiting for the host to start…'}
            </p>
          </div>
          <span
            className={`shrink-0 rounded-full border-2 px-3 py-1 text-[10px] font-black uppercase tracking-wider ${inkBorder} ${
              publicRoom
                ? 'bg-emerald-300 text-stone-950'
                : 'bg-sky-200 text-stone-950'
            }`}
          >
            {publicRoom ? 'Public' : 'Private'}
          </span>
        </div>

        {!publicRoom ? (
          <div
            className={`mb-5 rounded-2xl border-2 p-4 ${inkBorder} ${hardShadowSm} ${
              dark ? 'bg-neutral-900' : 'bg-white'
            }`}
          >
            <div className="mb-2.5 text-[10px] font-black uppercase tracking-wider opacity-60">
              Share invite link
            </div>
            <div className="flex gap-2">
              <input
                readOnly
                value={shareUrl}
                onFocus={(e) => e.currentTarget.select()}
                className={`min-w-0 flex-1 rounded-xl border-2 px-3 py-2 text-xs font-medium ${inkBorder} ${
                  dark
                    ? 'bg-neutral-950 text-neutral-300'
                    : 'bg-stone-50 text-stone-700'
                }`}
              />
              <button
                type="button"
                onClick={handleCopy}
                className={`shrink-0 rounded-xl border-2 px-3.5 py-2 text-xs font-black uppercase tracking-wider transition-all active:translate-x-0.5 active:translate-y-0.5 active:shadow-none ${inkBorder} ${hardShadowSm} ${
                  copied
                    ? 'bg-emerald-300 text-stone-950'
                    : dark
                      ? 'bg-amber-400 text-stone-950 hover:bg-amber-300'
                      : 'bg-stone-900 text-amber-300 hover:bg-stone-800'
                }`}
              >
                {copied ? 'Copied!' : 'Copy'}
              </button>
            </div>
          </div>
        ) : (
          <div
            className={`mb-5 rounded-2xl border-2 p-4 ${inkBorder} ${hardShadowSm} ${
              dark ? 'bg-neutral-900' : 'bg-white'
            }`}
          >
            <div className="mb-1 text-[10px] font-black uppercase tracking-wider opacity-60">
              Public Room
            </div>
            <p className="text-sm font-black">Anyone can join at any time</p>
            <p className="mt-1 text-xs opacity-65">
              Share this URL—new players can jump in between or during rounds.
            </p>
          </div>
        )}

        <div
          className={`mb-6 rounded-2xl border-2 p-4 ${inkBorder} ${hardShadowSm} ${
            dark ? 'bg-neutral-900' : 'bg-white'
          }`}
        >
          <div className="mb-3 flex items-center justify-between text-[10px] font-black uppercase tracking-wider opacity-60">
            <span>Players ({session.players.length})</span>
            <span>
              {session.players.length < 2 ? 'Need 2+ to start' : 'Ready'}
            </span>
          </div>
          <ul className="space-y-2">
            {session.players.map((p) => (
              <li
                key={p.id}
                className={`flex items-center justify-between rounded-xl border px-3 py-2 text-sm ${
                  dark
                    ? 'border-neutral-800 bg-neutral-950/70'
                    : 'border-stone-200 bg-stone-50/80'
                }`}
              >
                <span className="font-bold">{p.name}</span>
                <span
                  className={`rounded-full border px-2.5 py-0.5 text-[10px] font-black uppercase ${inkBorder} ${
                    p.role === 'drawer'
                      ? 'bg-amber-300 text-stone-950'
                      : 'bg-sky-200 text-stone-950'
                  }`}
                >
                  {p.role}
                </span>
              </li>
            ))}
          </ul>
        </div>

        {role === 'drawer' ? (
          <button
            type="button"
            onClick={onStart}
            disabled={session.players.length < 2}
            className={`w-full rounded-2xl border-2 py-3.5 text-sm font-black uppercase tracking-wider transition-all ${inkBorder} ${hardShadowSm} ${
              session.players.length < 2
                ? 'cursor-not-allowed opacity-45'
                : 'active:translate-x-0.5 active:translate-y-0.5 active:shadow-none'
            } ${
              dark
                ? 'bg-amber-400 text-stone-950 hover:bg-amber-300'
                : 'bg-stone-900 text-amber-300 hover:bg-stone-800'
            }`}
          >
            {session.players.length < 2
              ? 'Waiting for another player…'
              : 'Start Game'}
          </button>
        ) : (
          <div
            className={`rounded-2xl border-2 py-3.5 text-center text-sm font-bold ${inkBorder} ${
              dark
                ? 'bg-neutral-900 text-neutral-300'
                : 'bg-white text-stone-600'
            }`}
          >
            Waiting for the host to start…
          </div>
        )}
      </div>
    </div>
  );
}