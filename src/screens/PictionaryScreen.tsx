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

export default function PictionaryScreen({ onExit }: Props) {
    const theme = useTheme();
    const dark = theme === 'dark';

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
            // Only clear when we entered a new round.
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
                className={`flex min-h-screen flex-col items-center justify-center px-6 ${dark ? 'bg-neutral-950 text-neutral-100' : 'bg-stone-50 text-stone-900'
                    }`}
            >
                <div className="w-full max-w-md">
                    <button
                        onClick={onExit}
                        className={`mb-6 text-sm ${dark ? 'text-neutral-400 hover:text-neutral-200' : 'text-stone-500 hover:text-stone-800'}`}
                    >
                        ← Back
                    </button>
                    <h1 className="mb-6 text-3xl font-black">Pictionary</h1>

                    <label className="mb-4 block">
                        <span className="mb-1 block text-xs font-medium uppercase tracking-wider opacity-60">
                            Players (comma-separated)
                        </span>
                        <input
                            value={namesInput}
                            onChange={(e) => setNamesInput(e.target.value)}
                            className={`w-full rounded-lg border px-3 py-2 text-sm ${dark
                                ? 'border-neutral-800 bg-neutral-900 text-neutral-100'
                                : 'border-stone-200 bg-white text-stone-900'
                                }`}
                        />
                    </label>

                    <label className="mb-4 block">
                        <span className="mb-1 block text-xs font-medium uppercase tracking-wider opacity-60">
                            Rounds ({rounds})
                        </span>
                        <input
                            type="range"
                            min={1}
                            max={12}
                            value={rounds}
                            onChange={(e) => setRounds(Number(e.target.value))}
                            className={`w-full ${dark ? 'accent-neutral-200' : 'accent-stone-900'}`}
                        />
                    </label>

                    <label className="mb-6 block">
                        <span className="mb-1 block text-xs font-medium uppercase tracking-wider opacity-60">
                            Difficulty
                        </span>
                        <div className="grid grid-cols-3 gap-1">
                            {(['easy', 'medium', 'hard'] as const).map((d) => (
                                <button
                                    key={d}
                                    onClick={() => setDifficulty(d)}
                                    className={`rounded-lg py-2 text-xs font-medium capitalize transition-colors ${difficulty === d
                                        ? dark
                                            ? 'bg-neutral-100 text-neutral-900'
                                            : 'bg-stone-900 text-white'
                                        : dark
                                            ? 'bg-neutral-900 text-neutral-400 hover:bg-neutral-800'
                                            : 'bg-stone-100 text-stone-700 hover:bg-stone-200'
                                        }`}
                                >
                                    {d}
                                </button>
                            ))}
                        </div>
                    </label>

                    <button
                        onClick={handleStart}
                        className={`w-full rounded-lg py-3 text-sm font-bold transition-colors ${dark
                            ? 'bg-neutral-100 text-neutral-900 hover:bg-white'
                            : 'bg-stone-900 text-white hover:bg-stone-800'
                            }`}
                    >
                        Start game
                    </button>
                </div>
            </div>
        );
    }

    // ---- Reveal phase: hide the word behind a tap ----
    if (session.phase === 'reveal') {
        const drawer = session.players[session.drawerIndex];
        return (
            <div
                className={`flex min-h-screen flex-col items-center justify-center px-6 ${dark ? 'bg-neutral-950 text-neutral-100' : 'bg-stone-50 text-stone-900'
                    }`}
            >
                <div className="w-full max-w-md text-center">
                    <p className="mb-2 text-sm uppercase tracking-wider opacity-60">
                        Round {session.roundIndex + 1} of {session.totalRounds}
                    </p>
                    <h2 className="mb-8 text-3xl font-black">
                        {drawer.name}, your word is
                    </h2>

                    <div
                        className={`mb-8 rounded-2xl border-2 p-8 ${dark ? 'border-neutral-800 bg-neutral-900' : 'border-stone-200 bg-white'
                            }`}
                    >
                        <p className="mb-2 text-xs uppercase tracking-wider opacity-60">
                            Only you should look
                        </p>
                        <p className="text-4xl font-black uppercase">{session.currentWord}</p>
                    </div>

                    <p className="mb-6 text-sm opacity-60">
                        Everyone else: look away! Pass the device to {drawer.name} only.
                    </p>

                    <button
                        onClick={beginDrawing}
                        className={`w-full rounded-lg py-3 text-sm font-bold ${dark
                            ? 'bg-neutral-100 text-neutral-900 hover:bg-white'
                            : 'bg-stone-900 text-white hover:bg-stone-800'
                            }`}
                    >
                        Got it — start drawing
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
                className={`fixed left-1/2 top-4 z-10 -translate-x-1/2 rounded-xl border px-4 py-2 shadow-sm ${dark
                    ? 'border-neutral-800 bg-neutral-900/95 text-neutral-100'
                    : 'border-stone-200 bg-white/95 text-stone-900'
                    }`}
            >
                <div className="flex items-center gap-4">
                    <div className="text-xs">
                        <div className="opacity-60">
                            Round {session.roundIndex + 1} / {session.totalRounds}
                        </div>
                        <div className="font-bold">{drawer.name} is drawing</div>
                    </div>

                    {secondsLeft !== null && (
                        <>
                            <div className="h-6 w-px bg-current opacity-20" />
                            <div
                                className={`text-lg font-black tabular-nums ${secondsLeft <= 10 ? 'text-red-500' : ''
                                    }`}
                            >
                                {secondsLeft}s
                            </div>
                        </>
                    )}
                    
                    {session.phase === 'drawing' && (
                        <>
                            <div className="h-6 w-px bg-current opacity-20" />
                            <button
                                onClick={() => endRound('guessed')}
                                className="rounded-md bg-green-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-green-500"
                            >
                                Guessed!
                            </button>
                            <button
                                onClick={() => endRound('skipped')}
                                className={`rounded-md px-3 py-1.5 text-xs font-medium ${dark
                                    ? 'bg-neutral-800 text-neutral-300 hover:bg-neutral-700'
                                    : 'bg-stone-200 text-stone-700 hover:bg-stone-300'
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
                <div className="fixed inset-0 z-30 flex items-center justify-center bg-black/60 backdrop-blur-sm">
                    <div
                        className={`w-full max-w-md rounded-2xl border p-8 text-center ${dark
                            ? 'border-neutral-800 bg-neutral-900 text-neutral-100'
                            : 'border-stone-200 bg-white text-stone-900'
                            }`}
                    >
                        <h3 className="mb-2 text-2xl font-black">
                            {session.roundOutcome === 'guessed'
                                ? 'Guessed! 🎉'
                                : session.roundOutcome === 'skipped'
                                    ? 'Skipped'
                                    : 'Revealed'}
                        </h3>
                        <p className="mb-1 text-sm opacity-60">The word was</p>
                        <p className="mb-6 text-xl font-bold uppercase">
                            {session.currentWord}
                        </p>

                        <div className="mb-6 space-y-1 text-left text-sm">
                            {session.players.map((p) => (
                                <div key={p.id} className="flex justify-between">
                                    <span>{p.name}</span>
                                    <span className="font-bold tabular-nums">{p.score}</span>
                                </div>
                            ))}
                        </div>

                        <button
                            onClick={nextRound}
                            className={`w-full rounded-lg py-3 text-sm font-bold ${dark
                                ? 'bg-neutral-100 text-neutral-900 hover:bg-white'
                                : 'bg-stone-900 text-white hover:bg-stone-800'
                                }`}
                        >
                            {session.roundIndex + 1 >= session.totalRounds
                                ? 'See final scores'
                                : 'Next round'}
                        </button>
                    </div>
                </div>
            )}

            {/* Game over overlay */}
            {session.phase === 'over' && (
                <div className="fixed inset-0 z-30 flex items-center justify-center bg-black/60 backdrop-blur-sm">
                    <div
                        className={`w-full max-w-md rounded-2xl border p-8 text-center ${dark
                            ? 'border-neutral-800 bg-neutral-900 text-neutral-100'
                            : 'border-stone-200 bg-white text-stone-900'
                            }`}
                    >
                        <h3 className="mb-6 text-2xl font-black">Final scores</h3>
                        <div className="mb-6 space-y-1 text-left text-sm">
                            {[...session.players]
                                .sort((a, b) => b.score - a.score)
                                .map((p) => (
                                    <div key={p.id} className="flex justify-between">
                                        <span>{p.name}</span>
                                        <span className="font-bold tabular-nums">{p.score}</span>
                                    </div>
                                ))}
                        </div>
                        <div className="flex gap-2">
                            <button
                                onClick={() => {
                                    resetGame();
                                }}
                                className={`flex-1 rounded-lg py-3 text-sm font-bold ${dark
                                    ? 'bg-neutral-100 text-neutral-900 hover:bg-white'
                                    : 'bg-stone-900 text-white hover:bg-stone-800'
                                    }`}
                            >
                                New game
                            </button>
                            <button
                                onClick={onExit}
                                className={`flex-1 rounded-lg py-3 text-sm font-medium ${dark
                                    ? 'bg-neutral-800 text-neutral-300 hover:bg-neutral-700'
                                    : 'bg-stone-200 text-stone-700 hover:bg-stone-300'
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