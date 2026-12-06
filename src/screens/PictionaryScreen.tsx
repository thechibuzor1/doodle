import { useCallback, useEffect, useState } from 'react';
import Canvas from '../components/Canvas';
import Toolbar from '../components/Toolbar';
import Minimap from '../components/Minimap';
import { useCanvas } from '../hooks/useCanvas';
import { useGameSession } from '../game/useGameSession';
import { useTheme } from '../lib/themeContext';
import type {
    BrushSettings,
    Theme,
    Tool,
    TraceImage,
} from '../types';
import type { Difficulty, Player } from '../game/types';

type Props = { onExit: () => void };

const DEFAULT_BRUSH: BrushSettings = {
    color: '#000000',
    width: 3,
    pressureMode: 'ease',
    pressureMin: 0.2,
    brushType: 'pen',
};

const DIFFICULTY_STYLES: Record<Difficulty, string> = {
    easy: 'bg-emerald-300 text-stone-950',
    medium: 'bg-amber-300 text-stone-950',
    hard: 'bg-rose-300 text-stone-950',
};

export default function PictionaryScreen({ onExit }: Props) {
    const theme = useTheme();
    const dark = theme === 'dark';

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

    // --- Game session ---
    const {
        session,
        secondsLeft,
        startGame,
        beginDrawing,
        endRound,
        nextRound,
        resetGame,
    } = useGameSession();

    // --- Canvas state (owned here, lives for the whole game) ---
    const [brush, setBrush] = useState<BrushSettings>(DEFAULT_BRUSH);
    const [tool, setTool] = useState<Tool>('pen');
    const [trace, setTrace] = useState<TraceImage | null>(null);
    const handleToolChange = (t: Tool) => {
        setTool(t);
        if (t === 'eraser') {
            setBrush((b) => ({ ...b, width: 48 }));
        } else {
            setBrush((b) => ({ ...b, width: 6 }));
        }
    };

    const {
        canvasRef,
        cursorRef,
        handlePointerDown,
        handlePointerMove,
        handlePointerUp,
        hideCursor,
        clear,
        undo,
        redo,
        exportPNG,
        scale,
        zoomBy,
        resetZoom,
        fitToDrawing,
        version,
        strokesRef,
        viewRef,
        bgRef,
        jumpTo
    } = useCanvas(brush, tool, theme as Theme, trace, false, setTrace);

    const handleZoomIn = useCallback(() => zoomBy(1.25), [zoomBy]);
    const handleZoomOut = useCallback(() => zoomBy(0.8), [zoomBy]);

    // Clear the canvas when a new round begins (reveal or drawing phase change).
    useEffect(() => {
        if (!session) return;
        if (session.phase === 'reveal' || session.phase === 'drawing') {
            clear();
            resetZoom();
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [session?.roundIndex, session?.phase]);

    // --- Setup state ---
    const [namesInput, setNamesInput] = useState('Player 1, Player 2');
    const [rounds, setRounds] = useState(3);
    const [difficulty, setDifficulty] = useState<Difficulty>('easy');

    const handleStart = () => {
        const names = namesInput
            .split(',')
            .map((n) => n.trim())
            .filter(Boolean);
        if (names.length < 2) {
            window.alert('Add at least 2 players (comma-separated).');
            return;
        }
        const players: Player[] = names.map((name, i) => ({
            id: `p${i}-${crypto.randomUUID()}`,
            name,
            score: 0,
        }));
        startGame({ players, totalRounds: rounds, difficulty });
    };

    // -------- Render phases --------

    if (!session) {
        return (
            <div
                style={dotGridStyle}
                className={`flex min-h-screen flex-col items-center justify-center px-6 py-12 selection:bg-amber-300 selection:text-stone-950 ${
                    dark ? 'text-neutral-100' : 'text-stone-900'
                }`}
            >
                <div className="w-full max-w-md">
                    <button
                        onClick={onExit}
                        className={`mb-5 inline-flex items-center gap-1.5 rounded-xl border-2 px-3.5 py-1.5 text-xs font-extrabold uppercase tracking-wider transition-all active:translate-x-0.5 active:translate-y-0.5 active:shadow-none ${inkBorder} ${hardShadowSm} ${
                            dark
                                ? 'bg-neutral-900 text-neutral-200 hover:bg-neutral-800'
                                : 'bg-white text-stone-900 hover:bg-amber-100'
                        }`}
                    >
                        ← Home
                    </button>

                    <div
                        className={`rounded-3xl border-2 p-6 sm:p-7 ${inkBorder} ${hardShadow} ${
                            dark ? 'bg-neutral-900' : 'bg-white'
                        }`}
                    >
                        <div className="mb-6 flex items-center justify-between gap-2">
                            <h1 className="text-3xl font-black tracking-tight">Pictionary</h1>
                            <span
                                className={`rounded-full border-2 px-3 py-0.5 text-[11px] font-black uppercase tracking-wider ${inkBorder} bg-amber-300 text-stone-950`}
                            >
                                Party Mode
                            </span>
                        </div>

                        <label className="mb-5 block">
                            <span
                                className={`mb-1.5 block text-xs font-extrabold uppercase tracking-wider ${
                                    dark ? 'text-neutral-400' : 'text-stone-600'
                                }`}
                            >
                                Players (comma-separated)
                            </span>
                            <input
                                value={namesInput}
                                onChange={(e) => setNamesInput(e.target.value)}
                                className={`w-full rounded-xl border-2 px-3.5 py-2.5 text-sm font-semibold outline-none transition-colors focus:border-amber-400 ${inkBorder} ${
                                    dark
                                        ? 'bg-neutral-950 text-neutral-100'
                                        : 'bg-[#FFFDF7] text-stone-900'
                                }`}
                            />
                        </label>

                        <label className="mb-5 block">
                            <div className="mb-1.5 flex items-center justify-between">
                                <span
                                    className={`text-xs font-extrabold uppercase tracking-wider ${
                                        dark ? 'text-neutral-400' : 'text-stone-600'
                                    }`}
                                >
                                    Rounds
                                </span>
                                <span className="rounded-lg border-2 border-stone-900 bg-sky-300 px-2 py-0.5 text-xs font-black tabular-nums text-stone-950">
                                    {rounds}
                                </span>
                            </div>
                            <input
                                type="range"
                                min={1}
                                max={12}
                                value={rounds}
                                onChange={(e) => setRounds(Number(e.target.value))}
                                className={`w-full cursor-pointer ${
                                    dark ? 'accent-amber-400' : 'accent-stone-900'
                                }`}
                            />
                        </label>

                        <div className="mb-7">
                            <span
                                className={`mb-2 block text-xs font-extrabold uppercase tracking-wider ${
                                    dark ? 'text-neutral-400' : 'text-stone-600'
                                }`}
                            >
                                Difficulty
                            </span>
                            <div className="grid grid-cols-3 gap-2">
                                {(['easy', 'medium', 'hard'] as const).map((d) => {
                                    const active = difficulty === d;
                                    return (
                                        <button
                                            type="button"
                                            key={d}
                                            onClick={() => setDifficulty(d)}
                                            className={`rounded-xl border-2 py-2 text-xs font-black uppercase tracking-wider transition-all ${inkBorder} ${
                                                active
                                                    ? `${DIFFICULTY_STYLES[d]} ${hardShadowSm} -translate-y-0.5`
                                                    : dark
                                                        ? 'bg-neutral-950 text-neutral-400 hover:bg-neutral-800 hover:text-neutral-200'
                                                        : 'bg-stone-100 text-stone-700 hover:bg-stone-200'
                                            }`}
                                        >
                                            {d}
                                        </button>
                                    );
                                })}
                            </div>
                        </div>

                        <button
                            onClick={handleStart}
                            className={`w-full rounded-2xl border-2 py-3.5 text-sm font-black uppercase tracking-wider transition-all active:translate-x-1 active:translate-y-1 active:shadow-none ${inkBorder} ${hardShadowSm} ${
                                dark
                                    ? 'bg-amber-400 text-stone-950 hover:bg-amber-300'
                                    : 'bg-stone-900 text-amber-300 hover:bg-stone-800'
                            }`}
                        >
                            Start Game →
                        </button>
                    </div>
                </div>
            </div>
        );
    }

    // ---- Reveal phase: hide the word behind a tap ----
    if (session.phase === 'reveal') {
        const drawer = session.players[session.drawerIndex];
        return (
            <div
                style={dotGridStyle}
                className={`flex min-h-screen flex-col items-center justify-center px-6 py-12 selection:bg-amber-300 selection:text-stone-950 ${
                    dark ? 'text-neutral-100' : 'text-stone-900'
                }`}
            >
                <div className="w-full max-w-md text-center">
                    <span
                        className={`mb-3 inline-block rounded-full border-2 px-3.5 py-1 text-xs font-black uppercase tracking-wider ${inkBorder} bg-sky-300 text-stone-950`}
                    >
                        Round {session.roundIndex + 1} of {session.totalRounds}
                    </span>
                    <h2 className="mb-6 text-3xl font-black tracking-tight">
                        {drawer.name}, your word is
                    </h2>

                    <div
                        className={`mb-6 rounded-3xl border-2 p-8 -rotate-1 ${inkBorder} ${hardShadow} ${
                            dark ? 'bg-neutral-900' : 'bg-white'
                        }`}
                    >
                        <p
                            className={`mb-2 inline-block rounded-full border-2 px-2.5 py-0.5 text-[11px] font-black uppercase tracking-wider ${inkBorder} bg-rose-300 text-stone-950`}
                        >
                            Eyes on screen — only you!
                        </p>
                        <p className="mt-3 text-4xl font-black uppercase tracking-wide text-amber-500">
                            {session.currentWord}
                        </p>
                    </div>

                    <p
                        className={`mb-6 text-sm font-semibold ${
                            dark ? 'text-neutral-300' : 'text-stone-600'
                        }`}
                    >
                        Everyone else: look away! Pass the device to {drawer.name} only.
                    </p>

                    <button
                        onClick={beginDrawing}
                        className={`w-full rounded-2xl border-2 py-3.5 text-sm font-black uppercase tracking-wider transition-all active:translate-x-1 active:translate-y-1 active:shadow-none ${inkBorder} ${hardShadowSm} ${
                            dark
                                ? 'bg-amber-400 text-stone-950 hover:bg-amber-300'
                                : 'bg-stone-900 text-amber-300 hover:bg-stone-800'
                        }`}
                    >
                        Got It — Start Drawing ✏️
                    </button>
                </div>
            </div>
        );
    }

    // ---- Drawing + result + over phases share the canvas ----
    const drawer = session.players[session.drawerIndex];

    return (
        <div className="relative h-screen w-screen overflow-hidden">
            <Canvas
                canvasRef={canvasRef}
                cursorRef={cursorRef}
                onPointerDown={handlePointerDown}
                onPointerMove={handlePointerMove}
                onPointerUp={handlePointerUp}
                onPointerLeave={hideCursor}
                traceEditing={false}
            />

            <Toolbar
                brush={brush}
                tool={tool}
                theme={theme as Theme}
                scale={scale}
                onBrushChange={setBrush}
                onToolChange={handleToolChange}
                onThemeChange={() => { }}
                onClear={clear}
                onUndo={undo}
                onRedo={redo}
                onExport={exportPNG}
                onZoomIn={handleZoomIn}
                onZoomOut={handleZoomOut}
                onResetZoom={resetZoom}
                onFit={fitToDrawing}
                bookmarks={[]}
                onSaveBookmark={() => { }}
                onJumpToBookmark={() => { }}
                onDeleteBookmark={() => { }}
                trace={null}
                onTraceChange={() => { }}
                onTraceRemove={() => { }}
                hasReference={false}
                onAddReference={() => { }}
                onAddTrace={() => { }}
                brushType={brush.brushType}
                onBrushTypeChange={(b) => setBrush({ ...brush, brushType: b })}
                traceEditing={false}
                onTraceEditingChange={() => { }}
                onAddColoringPage={() => { }}
                mode="draw"
            />

            <Minimap
                strokesRef={strokesRef}
                viewRef={viewRef}
                version={version}
                scale={scale}
                bgRef={bgRef}
                onJump={jumpTo}
                mainCanvasRef={canvasRef}
            />

            {/* Top bar: round / drawer / timer / action buttons */}
            <div
                className={`fixed left-1/2 top-4 z-10 -translate-x-1/2 rounded-2xl border-2 px-4 py-2 ${inkBorder} ${hardShadowSm} ${
                    dark
                        ? 'bg-neutral-900/95 text-neutral-100'
                        : 'bg-[#FFFDF7]/95 text-stone-900'
                }`}
            >
                <div className="flex items-center gap-4">
                    <div className="text-xs">
                        <div className="font-bold uppercase tracking-wider opacity-65">
                            Round {session.roundIndex + 1} / {session.totalRounds}
                        </div>
                        <div className="text-sm font-black">{drawer.name} is drawing</div>
                    </div>

                    {secondsLeft !== null && (
                        <>
                            <div className={`h-7 w-0.5 ${dark ? 'bg-neutral-700' : 'bg-stone-900/20'}`} />
                            <div
                                className={`rounded-xl border-2 px-2.5 py-1 text-base font-black tabular-nums ${inkBorder} ${
                                    secondsLeft <= 10
                                        ? 'bg-rose-400 text-stone-950 animate-pulse'
                                        : 'bg-amber-300 text-stone-950'
                                }`}
                            >
                                {secondsLeft}s
                            </div>
                        </>
                    )}

                    {session.phase === 'drawing' && (
                        <>
                            <div className={`h-7 w-0.5 ${dark ? 'bg-neutral-700' : 'bg-stone-900/20'}`} />
                            <button
                                onClick={() => endRound('guessed')}
                                className={`rounded-xl border-2 px-3 py-1.5 text-xs font-black uppercase tracking-wider bg-emerald-400 text-stone-950 transition-all hover:bg-emerald-300 active:translate-x-0.5 active:translate-y-0.5 active:shadow-none ${inkBorder} ${hardShadowSm}`}
                            >
                                Guessed!
                            </button>
                            <button
                                onClick={() => endRound('skipped')}
                                className={`rounded-xl border-2 px-3 py-1.5 text-xs font-extrabold uppercase tracking-wider transition-all active:translate-x-0.5 active:translate-y-0.5 active:shadow-none ${inkBorder} ${hardShadowSm} ${
                                    dark
                                        ? 'bg-neutral-800 text-neutral-200 hover:bg-neutral-700'
                                        : 'bg-stone-100 text-stone-800 hover:bg-stone-200'
                                }`}
                            >
                                Skip
                            </button>
                        </>
                    )}
                </div>
            </div>

            {/* Result overlay */}
            {session.phase === 'result' && (
                <div className="fixed inset-0 z-30 flex items-center justify-center bg-black/60 px-4 backdrop-blur-sm">
                    <div
                        className={`w-full max-w-md rounded-3xl border-2 p-8 text-center ${inkBorder} ${hardShadow} ${
                            dark ? 'bg-neutral-900 text-neutral-100' : 'bg-[#FFFDF7] text-stone-900'
                        }`}
                    >
                        <span
                            className={`mb-3 inline-block rounded-full border-2 px-3.5 py-1 text-xs font-black uppercase tracking-wider ${inkBorder} ${
                                session.roundOutcome === 'guessed'
                                    ? 'bg-emerald-300 text-stone-950'
                                    : session.roundOutcome === 'skipped'
                                        ? 'bg-amber-300 text-stone-950'
                                        : 'bg-sky-300 text-stone-950'
                            }`}
                        >
                            {session.roundOutcome === 'guessed'
                                ? 'Nailed It! 🎉'
                                : session.roundOutcome === 'skipped'
                                    ? 'Skipped'
                                    : 'Time Up'}
                        </span>
                        <h3 className="text-2xl font-black tracking-tight">
                            {session.roundOutcome === 'guessed'
                                ? 'Guessed!'
                                : session.roundOutcome === 'skipped'
                                    ? 'Round Skipped'
                                    : 'Word Revealed'}
                        </h3>
                        <p className="mt-2 text-xs font-extrabold uppercase tracking-wider opacity-60">
                            The word was
                        </p>
                        <p className="mb-6 mt-1 text-2xl font-black uppercase tracking-wide text-amber-500">
                            {session.currentWord}
                        </p>

                        <div className="mb-6 space-y-2 text-left text-sm">
                            {session.players.map((p) => (
                                <div
                                    key={p.id}
                                    className={`flex items-center justify-between rounded-xl border-2 px-3.5 py-2 ${inkBorder} ${
                                        dark ? 'bg-neutral-950' : 'bg-white'
                                    }`}
                                >
                                    <span className="font-bold">{p.name}</span>
                                    <span className="rounded-lg border-2 border-stone-900 bg-sky-300 px-2.5 py-0.5 text-xs font-black tabular-nums text-stone-950">
                                        {p.score}
                                    </span>
                                </div>
                            ))}
                        </div>

                        <button
                            onClick={nextRound}
                            className={`w-full rounded-2xl border-2 py-3.5 text-sm font-black uppercase tracking-wider transition-all active:translate-x-1 active:translate-y-1 active:shadow-none ${inkBorder} ${hardShadowSm} ${
                                dark
                                    ? 'bg-amber-400 text-stone-950 hover:bg-amber-300'
                                    : 'bg-stone-900 text-amber-300 hover:bg-stone-800'
                            }`}
                        >
                            {session.roundIndex + 1 >= session.totalRounds
                                ? 'See Final Scores →'
                                : 'Next Round →'}
                        </button>
                    </div>
                </div>
            )}

            {/* Game over overlay */}
            {session.phase === 'over' && (
                <div className="fixed inset-0 z-30 flex items-center justify-center bg-black/60 px-4 backdrop-blur-sm">
                    <div
                        className={`w-full max-w-md rounded-3xl border-2 p-8 text-center ${inkBorder} ${hardShadow} ${
                            dark ? 'bg-neutral-900 text-neutral-100' : 'bg-[#FFFDF7] text-stone-900'
                        }`}
                    >
                        <span
                            className={`mb-3 inline-block rounded-full border-2 px-3.5 py-1 text-xs font-black uppercase tracking-wider ${inkBorder} bg-amber-300 text-stone-950`}
                        >
                            🏆 Game Over
                        </span>
                        <h3 className="mb-6 text-3xl font-black tracking-tight">Final Scores</h3>
                        <div className="mb-6 space-y-2 text-left text-sm">
                            {[...session.players]
                                .sort((a, b) => b.score - a.score)
                                .map((p, idx) => (
                                    <div
                                        key={p.id}
                                        className={`flex items-center justify-between rounded-xl border-2 px-3.5 py-2 ${inkBorder} ${
                                            idx === 0
                                                ? dark
                                                    ? 'bg-amber-400/15'
                                                    : 'bg-amber-200/70'
                                                : dark
                                                    ? 'bg-neutral-950'
                                                    : 'bg-white'
                                        }`}
                                    >
                                        <span className="font-bold">
                                            <span className="mr-2 font-black opacity-60">#{idx + 1}</span>
                                            {p.name}
                                        </span>
                                        <span className="rounded-lg border-2 border-stone-900 bg-emerald-300 px-2.5 py-0.5 text-xs font-black tabular-nums text-stone-950">
                                            {p.score}
                                        </span>
                                    </div>
                                ))}
                        </div>
                        <div className="flex gap-3">
                            <button
                                onClick={() => {
                                    resetGame();
                                }}
                                className={`flex-1 rounded-2xl border-2 py-3 text-xs font-black uppercase tracking-wider transition-all active:translate-x-1 active:translate-y-1 active:shadow-none ${inkBorder} ${hardShadowSm} ${
                                    dark
                                        ? 'bg-amber-400 text-stone-950 hover:bg-amber-300'
                                        : 'bg-stone-900 text-amber-300 hover:bg-stone-800'
                                }`}
                            >
                                New Game
                            </button>
                            <button
                                onClick={onExit}
                                className={`flex-1 rounded-2xl border-2 py-3 text-xs font-extrabold uppercase tracking-wider transition-all active:translate-x-1 active:translate-y-1 active:shadow-none ${inkBorder} ${hardShadowSm} ${
                                    dark
                                        ? 'bg-neutral-800 text-neutral-200 hover:bg-neutral-700'
                                        : 'bg-white text-stone-900 hover:bg-stone-100'
                                }`}
                            >
                                Home
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}