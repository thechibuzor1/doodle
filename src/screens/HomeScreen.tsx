import { useState } from 'react';
import { useTheme } from '../lib/themeContext';

type Props = {
  onCreateRoom: () => void;
  onJoinRoom: (code: string) => void;
  onJoinPublicRoom: () => void;
};

export default function HomeScreen({ onCreateRoom, onJoinRoom, onJoinPublicRoom }: Props) {
  const theme = useTheme();
  const dark = theme === 'dark';

  const [showJoin, setShowJoin] = useState(false);
  const [code, setCode] = useState('');

  const inkBorder = dark ? 'border-neutral-700' : 'border-stone-900';
  const hardShadow = dark
    ? 'shadow-[6px_6px_0px_#000000]'
    : 'shadow-[6px_6px_0px_#1c1917]';
  const hardShadowSm = dark
    ? 'shadow-[4px_4px_0px_#000000]'
    : 'shadow-[4px_4px_0px_#1c1917]';

  const dotGridStyle = {
    backgroundColor: dark ? '#0a0a0a' : '#FFFDF7',
    backgroundImage: dark
      ? 'radial-gradient(#262626 1.25px, transparent 1.25px)'
      : 'radial-gradient(#d6d3d1 1.35px, transparent 1.35px)',
    backgroundSize: '22px 22px',
  };

  const submitJoin = () => {
    const trimmed = code.trim().toLowerCase();
    if (trimmed.length === 0) return;
    onJoinRoom(trimmed);
  };

  return (
    <div
      style={dotGridStyle}
      className={`flex min-h-screen flex-col items-center justify-center px-6 py-16 selection:bg-amber-300 selection:text-stone-950 ${dark ? 'text-neutral-100' : 'text-stone-900'
        }`}
    >
      <div className="w-full max-w-md">
        <div className="mb-10 text-center">
          <div
            className={`mb-5 inline-block -rotate-2 rounded-2xl border-2 px-4 py-1 text-xs font-black uppercase tracking-widest ${inkBorder} bg-rose-300 text-stone-950 ${hardShadowSm}`}
          >
            Game Night
          </div>
          <h1 className="text-6xl font-black tracking-tighter leading-none">
            Doodle
          </h1>
          <p
            className={`mt-3 text-sm font-semibold ${dark ? 'text-neutral-400' : 'text-stone-600'
              }`}
          >
            Drawing games for people in the same room.
          </p>
        </div>

        <div
          className={`rounded-3xl border-2 p-6 sm:p-7 ${inkBorder} ${hardShadow} ${dark ? 'bg-neutral-900' : 'bg-white'
            }`}
        >
          <div className="mb-5 flex items-center justify-between gap-2">
            <h2 className="text-xl font-black tracking-tight">Pictionary</h2>
            <span
              className={`rounded-full border-2 px-3 py-0.5 text-[10px] font-black uppercase tracking-wider ${inkBorder} bg-amber-300 text-stone-950`}
            >
              Ready
            </span>
          </div>

          <button
            onClick={onJoinPublicRoom}
            className={`group mb-3 w-full rounded-2xl border-2 p-4 text-left transition-all active:translate-x-1 active:translate-y-1 active:shadow-none ${inkBorder} ${hardShadowSm} ${dark
              ? 'bg-amber-400 text-stone-950 hover:bg-amber-300'
              : 'bg-stone-900 text-amber-300 hover:bg-stone-800'
              }`}
          >
            <div className="mb-0.5 text-base font-black uppercase tracking-wider">
              Join the Public Room
            </div>
            <p className="text-xs font-semibold opacity-80">
              Drop into a game with anyone online right now.
            </p>
          </button>

          <button
            onClick={onCreateRoom}
            className={`group mb-3 w-full rounded-2xl border-2 p-4 text-left transition-all active:translate-x-1 active:translate-y-1 active:shadow-none ${inkBorder} ${hardShadowSm} ${dark
                ? 'bg-neutral-800 text-neutral-100 hover:bg-neutral-700'
                : 'bg-white text-stone-900 hover:bg-stone-100'
              }`}
          >
            <div className="mb-0.5 text-base font-black uppercase tracking-wider">
              Create a Private Room
            </div>
            <p className="text-xs font-semibold opacity-80">
              You'll be the drawer. Share the link.
            </p>
          </button>

          {!showJoin ? (
            <button
              onClick={() => setShowJoin(true)}
              className={`w-full rounded-2xl border-2 p-4 text-left transition-all active:translate-x-1 active:translate-y-1 active:shadow-none ${inkBorder} ${hardShadowSm} ${dark
                ? 'bg-neutral-800 text-neutral-100 hover:bg-neutral-700'
                : 'bg-white text-stone-900 hover:bg-stone-100'
                }`}
            >
              <div className="mb-0.5 text-base font-black uppercase tracking-wider">
                Join a Room
              </div>
              <p className="text-xs font-semibold opacity-80">
                Enter a code to join as a guesser.
              </p>
            </button>
          ) : (
            <div
              className={`rounded-2xl border-2 p-4 ${inkBorder} ${dark ? 'bg-neutral-800' : 'bg-stone-50'
                }`}
            >
              <label className="mb-2 block">
                <span
                  className={`mb-1.5 block text-[10px] font-black uppercase tracking-wider ${dark ? 'text-neutral-400' : 'text-stone-600'
                    }`}
                >
                  Room code
                </span>
                <input
                  value={code}
                  onChange={(e) => setCode(e.target.value.toLowerCase())}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      submitJoin();
                    }
                    if (e.key === 'Escape') {
                      setShowJoin(false);
                      setCode('');
                    }
                  }}
                  placeholder="abc123"
                  autoFocus
                  maxLength={12}
                  className={`w-full rounded-lg border-2 px-3 py-2.5 text-sm font-black uppercase tracking-widest outline-none transition-colors focus:border-amber-400 ${inkBorder} ${dark
                    ? 'bg-neutral-950 text-neutral-100 placeholder:text-neutral-700'
                    : 'bg-white text-stone-900 placeholder:text-stone-300'
                    }`}
                />
              </label>
              <div className="flex gap-2">
                <button
                  onClick={() => {
                    setShowJoin(false);
                    setCode('');
                  }}
                  className={`flex-1 rounded-lg border-2 py-2 text-xs font-extrabold uppercase tracking-wider ${inkBorder} ${dark
                    ? 'bg-neutral-900 text-neutral-300 hover:bg-neutral-800'
                    : 'bg-white text-stone-700 hover:bg-stone-100'
                    }`}
                >
                  Cancel
                </button>
                <button
                  onClick={submitJoin}
                  disabled={code.trim().length === 0}
                  className={`flex-1 rounded-lg border-2 py-2 text-xs font-black uppercase tracking-wider ${inkBorder} ${code.trim().length === 0
                    ? 'cursor-not-allowed opacity-40'
                    : ''
                    } ${dark
                      ? 'bg-amber-400 text-stone-950 hover:bg-amber-300'
                      : 'bg-stone-900 text-amber-300 hover:bg-stone-800'
                    }`}
                >
                  Join →
                </button>
              </div>
            </div>
          )}
        </div>

        <div className="mt-8">
          <div className="mb-3 text-[10px] font-black uppercase tracking-widest opacity-50">
            Coming Soon
          </div>
          <div className="grid grid-cols-3 gap-2">
            {['Telephone', 'Corpse', 'Relay'].map((name) => (
              <div
                key={name}
                className={`rounded-xl border-2 border-dashed px-2 py-3 text-center text-[11px] font-black uppercase tracking-wider opacity-50 ${dark ? 'border-neutral-800' : 'border-stone-300'
                  }`}
              >
                {name}
              </div>
            ))}
          </div>
        </div>

        <p
          className={`mt-10 text-center text-xs font-semibold ${dark ? 'text-neutral-600' : 'text-stone-400'
            }`}
        >
          v0.2 · multiplayer pictionary
        </p>
      </div>
    </div>
  );
}