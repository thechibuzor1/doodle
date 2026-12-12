import { useEffect, useRef, useState } from 'react';
import { useTheme } from '../lib/themeContext';
import { sfx } from '../lib/sound';
import type { RoomSession } from '../game/types';

type Props = {
  session: RoomSession;
  clientId: string;
  onGuess: (text: string) => void;
  secondsLeft: number | null;
  soundOn?: boolean;
  onToggleSound?: () => void;
};

export default function GuesserHUD({
  session,
  clientId,
  onGuess,
  secondsLeft,
  soundOn = true,
  onToggleSound,
}: Props) {
  const theme = useTheme();
  const dark = theme === 'dark';
  const [text, setText] = useState('');
  const [shaking, setShaking] = useState(false);
  const shakeTimerRef = useRef<number | null>(null);

  const inkBorder = dark ? 'border-neutral-700' : 'border-stone-900';
  const hardShadowSm = dark
    ? 'shadow-[2px_2px_0px_#000000]'
    : 'shadow-[2px_2px_0px_#1c1917]';

  useEffect(() => {
    return () => {
      if (shakeTimerRef.current !== null) {
        window.clearTimeout(shakeTimerRef.current);
      }
    };
  }, []);

  const triggerWrongShake = () => {
    sfx.wrong();
    setShaking(false);
    requestAnimationFrame(() => {
      setShaking(true);
      if (shakeTimerRef.current !== null) {
        window.clearTimeout(shakeTimerRef.current);
      }
      shakeTimerRef.current = window.setTimeout(() => {
        setShaking(false);
        shakeTimerRef.current = null;
      }, 380);
    });
  };

  const submit = () => {
    const trimmed = text.trim();
    if (!trimmed) return;
    onGuess(trimmed);
    setText('');

    if (session.phase === 'drawing') {
      triggerWrongShake();
    }
  };

  const sorted = [...session.players].sort((a, b) => b.score - a.score);

  return (
    <>
      {/* Top bar: round + timer + sound toggle */}
      <div
        className={`fixed left-1/2 top-3 z-10 w-[calc(100%-1.5rem)] max-w-sm -translate-x-1/2 rounded-xl border-2 px-3 py-1.5 ${inkBorder} ${hardShadowSm} ${
          dark
            ? 'bg-neutral-900/95 text-neutral-100'
            : 'bg-[#FFFDF7]/95 text-stone-900'
        }`}
      >
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <div className="truncate text-[10px] font-bold uppercase tracking-wider opacity-60">
              Round {session.roundIndex + 1} / {session.totalRounds}
            </div>
            <div className="text-xs font-black">Guessing</div>
          </div>
          <div className="flex items-center gap-2">
            {secondsLeft !== null && (
              <div
                className={`shrink-0 rounded-lg border-2 px-2 py-0.5 text-sm font-black tabular-nums ${inkBorder} ${
                  secondsLeft <= 10
                    ? 'bg-rose-400 text-stone-950 animate-pulse'
                    : 'bg-amber-300 text-stone-950'
                }`}
              >
                {secondsLeft}s
              </div>
            )}
            {onToggleSound && (
              <button
                type="button"
                onClick={onToggleSound}
                className={`shrink-0 rounded-lg border-2 px-2 py-1 text-xs font-black transition-all active:translate-x-0.5 active:translate-y-0.5 active:shadow-none ${inkBorder} ${
                  soundOn
                    ? 'bg-amber-300 text-stone-950'
                    : dark
                      ? 'bg-neutral-800 text-neutral-400'
                      : 'bg-stone-100 text-stone-500'
                }`}
                title={soundOn ? 'Mute sound effects' : 'Enable sound effects'}
                aria-label={soundOn ? 'Mute sound effects' : 'Enable sound effects'}
              >
                {soundOn ? '🔊' : '🔇'}
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Scoreboard: collapsible on small, always on md+ */}
      <div
        className={`fixed right-3 top-20 z-10 hidden w-44 rounded-xl border-2 p-2.5 md:block ${inkBorder} ${hardShadowSm} ${
          dark
            ? 'bg-neutral-900/95 text-neutral-100'
            : 'bg-[#FFFDF7]/95 text-stone-900'
        }`}
      >
        <div className="mb-1.5 text-[10px] font-black uppercase tracking-wider opacity-60">
          Scores
        </div>
        <ul className="space-y-0.5">
          {sorted.map((p) => (
            <li key={p.id} className="flex justify-between text-xs">
              <span
                className={`truncate font-semibold ${
                  p.id === clientId ? 'text-amber-500' : ''
                }`}
              >
                {p.name}
                {p.id === session.drawerId && ' ✏️'}
              </span>
              <span className="ml-2 tabular-nums font-black">{p.score}</span>
            </li>
          ))}
        </ul>
      </div>

      {/* Guess input */}
      {session.phase === 'drawing' && (
        <div
          className={`fixed bottom-3 left-1/2 z-10 w-[calc(100%-1.5rem)] max-w-md -translate-x-1/2 rounded-xl border-2 p-2 ${inkBorder} ${hardShadowSm} ${
            dark ? 'bg-neutral-900/95' : 'bg-[#FFFDF7]/95'
          }`}
        >
          <style>{`
            @keyframes guessShake {
              0%, 100% { transform: translateX(0); }
              20% { transform: translateX(-7px) rotate(-0.6deg); }
              40% { transform: translateX(7px) rotate(0.6deg); }
              60% { transform: translateX(-5px); }
              80% { transform: translateX(5px); }
            }
            .guess-shake {
              animation: guessShake 360ms cubic-bezier(0.36, 0.07, 0.19, 0.97) both;
            }
          `}</style>
          <div className="flex gap-2">
            <input
              value={text}
              onChange={(e) => setText(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  submit();
                }
              }}
              placeholder="Your guess…"
              autoFocus
              className={`min-w-0 flex-1 rounded-lg border-2 px-2.5 py-1.5 text-sm font-semibold outline-none transition-colors ${
                shaking
                  ? 'guess-shake border-rose-500 ring-2 ring-rose-400/50'
                  : `${inkBorder} focus:border-amber-400`
              } ${
                dark
                  ? 'bg-neutral-950 text-neutral-100'
                  : 'bg-white text-stone-900'
              }`}
            />
            <button
              type="button"
              onClick={submit}
              className={`shrink-0 rounded-lg border-2 px-3 py-1.5 text-xs font-black uppercase tracking-wider transition-all active:translate-x-0.5 active:translate-y-0.5 active:shadow-none ${inkBorder} ${
                dark
                  ? 'bg-amber-400 text-stone-950 hover:bg-amber-300'
                  : 'bg-stone-900 text-amber-300 hover:bg-stone-800'
              }`}
            >
              Guess
            </button>
          </div>
        </div>
      )}
    </>
  );
}