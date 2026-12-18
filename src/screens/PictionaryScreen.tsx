import { useState } from 'react';
import { useTheme } from '../lib/themeContext';
import PictionaryGame from './PictionaryGame';
import { BTN_PRESS } from '../lib/buttonStyles';

type Props = {
  roomCode: string;
  onExit: () => void;
};

export default function PictionaryScreen({ roomCode, onExit }: Props) {
  const theme = useTheme();
  const dark = theme === 'dark';

  const [name, setName] = useState<string | null>(
    () => sessionStorage.getItem('doodle:playerName'),
  );
  const [draft, setDraft] = useState('');

  const inkBorder = dark ? 'border-neutral-700' : 'border-stone-900';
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

  if (name) {
    return (
      <PictionaryGame
        roomCode={roomCode}
        playerName={name}
        onExit={onExit}
      />
    );
  }

  const submit = () => {
    const trimmed = draft.trim();
    if (trimmed.length === 0) return;
    sessionStorage.setItem('doodle:playerName', trimmed);
    setName(trimmed);
  };

  return (
    <div
      style={dotGridStyle}
      className={`flex min-h-screen flex-col items-center justify-center px-6 py-12 ${
        dark ? 'text-neutral-100' : 'text-stone-900'
      }`}
    >
      <div className="w-full max-w-md">
        <button
          onClick={onExit}
          className="mb-5 text-xs font-black uppercase tracking-wider opacity-60 hover:opacity-100 active:opacity-40 transition-opacity"
        >
          ← Leave
        </button>

        <div
          className={`rounded-3xl border-2 p-6 sm:p-7 ${inkBorder} ${hardShadowSm} ${
            dark ? 'bg-neutral-900' : 'bg-white'
          }`}
        >
          <div className="mb-1">
            <span
              className={`inline-block rounded-full border-2 px-3 py-0.5 text-[10px] font-black uppercase tracking-wider ${inkBorder} bg-sky-300 text-stone-950`}
            >
              Room {roomCode}
            </span>
          </div>
          <h1 className="mb-6 text-2xl font-black tracking-tight">
            What's your name?
          </h1>

          <input
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                submit();
              }
            }}
            placeholder="Your name"
            autoFocus
            maxLength={20}
            className={`mb-4 w-full rounded-xl border-2 px-3.5 py-2.5 text-sm font-semibold outline-none transition-colors focus:border-amber-400 ${inkBorder} ${
              dark
                ? 'bg-neutral-950 text-neutral-100 placeholder:text-neutral-700'
                : 'bg-white text-stone-900 placeholder:text-stone-400'
            }`}
          />

          <button
            onClick={submit}
            disabled={draft.trim().length === 0}
            className={`w-full rounded-2xl border-2 py-3 text-sm font-black uppercase tracking-wider transition-all ${BTN_PRESS} ${inkBorder} ${hardShadowSm} ${
              draft.trim().length === 0
                ? 'cursor-not-allowed opacity-40'
                : ''
            } ${
              dark
                ? 'bg-amber-400 text-stone-950 hover:bg-amber-300'
                : 'bg-stone-900 text-amber-300 hover:bg-stone-800'
            }`}
          >
            Join Room →
          </button>
        </div>
      </div>
    </div>
  );
}