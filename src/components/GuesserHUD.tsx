import { useState } from 'react';
import { useTheme } from '../lib/themeContext';
import type { RoomSession } from '../game/types';

type Props = {
    session: RoomSession;
    clientId: string;
    onGuess: (text: string) => void;
    secondsLeft: number | null;
};

export default function GuesserHUD({ session, clientId, onGuess, secondsLeft }: Props) {
    const theme = useTheme();
    const dark = theme === 'dark';
    const [text, setText] = useState('');

    const submit = () => {
        const trimmed = text.trim();
        if (!trimmed) return;
        onGuess(trimmed);
        setText('');
    };

    const sorted = [...session.players].sort((a, b) => b.score - a.score);

    return (
        <>
            {/* Top bar */}
            <div
                className={`fixed left-1/2 top-4 z-10 -translate-x-1/2 rounded-2xl border-2 px-4 py-2 shadow-md ${dark ? 'border-neutral-700 bg-neutral-900/95 text-neutral-100' : 'border-stone-900 bg-[#FFFDF7]/95 text-stone-900'
                    }`}
            >
                <div className="flex items-center gap-4">
                    <div className="text-xs">
                        <div className="font-bold uppercase tracking-wider opacity-65">
                            Round {session.roundIndex + 1} / {session.totalRounds}
                        </div>
                        <div className="text-sm font-black">Guessing</div>
                    </div>
                    {secondsLeft !== null && (
                        <>
                            <div className={`h-7 w-0.5 ${dark ? 'bg-neutral-700' : 'bg-stone-900/20'}`} />
                            <div
                                className={`rounded-xl border-2 px-2.5 py-1 text-base font-black tabular-nums ${dark ? 'border-neutral-700' : 'border-stone-900'
                                    } ${secondsLeft <= 10
                                        ? 'bg-rose-400 text-stone-950 animate-pulse'
                                        : 'bg-amber-300 text-stone-950'
                                    }`}
                            >
                                {secondsLeft}s
                            </div>
                        </>
                    )}
                </div>
            </div>

            {/* Scoreboard (right) */}
            <div
                className={`fixed right-4 top-4 z-10 w-48 rounded-2xl border-2 p-3 ${dark ? 'border-neutral-700 bg-neutral-900/95 text-neutral-100' : 'border-stone-900 bg-[#FFFDF7]/95 text-stone-900'
                    }`}
            >
                <div className="mb-2 text-[10px] font-black uppercase tracking-wider opacity-60">Scores</div>
                <ul className="space-y-1">
                    {sorted.map((p) => (
                        <li key={p.id} className="flex justify-between text-xs">
                            <span className={`font-semibold ${p.id === clientId ? 'text-amber-500' : ''}`}>
                                {p.name}
                                {p.id === session.drawerId && ' ✏️'}
                            </span>
                            <span className="tabular-nums font-black">{p.score}</span>
                        </li>
                    ))}
                </ul>
            </div>

            {/* Guess input (bottom) */}
            {session.phase === 'drawing' && (
                <div
                    className={`fixed bottom-4 left-1/2 z-10 w-full max-w-md -translate-x-1/2 rounded-2xl border-2 p-3 ${dark ? 'border-neutral-700 bg-neutral-900/95' : 'border-stone-900 bg-[#FFFDF7]/95'
                        }`}
                >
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
                            className={`flex-1 rounded-lg border-2 px-3 py-2 text-sm font-semibold outline-none focus:border-amber-400 ${dark
                                    ? 'border-neutral-700 bg-neutral-950 text-neutral-100'
                                    : 'border-stone-900 bg-white text-stone-900'
                                }`}
                        />
                        <button
                            onClick={submit}
                            className={`rounded-lg px-4 py-2 text-xs font-black uppercase tracking-wider ${dark ? 'bg-amber-400 text-stone-950' : 'bg-stone-900 text-amber-300'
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