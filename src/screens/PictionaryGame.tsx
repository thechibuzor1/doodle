import { useCallback, useEffect, useRef, useState } from 'react';
import Canvas from '../components/Canvas';
import Toolbar from '../components/Toolbar';
import GuesserHUD from '../components/GuesserHUD';
import GuessedConfetti from '../components/GuessedConfetti';
import { useCanvas } from '../hooks/useCanvas';
import { useGameSession } from '../game/useGameSession';
import { useRoom } from '../game/useRoom';
import { useTheme } from '../lib/themeContext';
import type { BrushSettings, Stroke, Theme, Tool, TraceImage } from '../types';
import { isSoundEnabled, setSoundEnabled, sfx } from '../lib/sound';
import type { Difficulty } from '../game/types';
import { QRCodeSVG } from 'qrcode.react';

type Props = {
  roomCode: string;
  playerName: string;
  onExit: () => void;
};

const DEFAULT_BRUSH: BrushSettings = {
  color: 'ink',
  width: 28,
  pressureMode: 'ease',
  pressureMin: 0.2,
  brushType: 'pen',
};

// Fixed world-space drawing box. Every client (drawer + guesser)
// fits this rect into their viewport. Consistent across screen sizes.
const DRAW_REGION = { x: -800, y: -500, w: 1600, h: 1000 };

export default function PictionaryGame({
  roomCode,
  playerName,
  onExit,
}: Props) {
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

  // Refs that useRoom will call (stable, updated via effects)
  const setStrokesRef = useRef<(s: Stroke[]) => void>(() => { });
  const receiveGuessRef = useRef<(playerId: string, text: string) => void>(() => { });
  const getSnapshotRef = useRef<(() => { strokes: Stroke[] } | null) | null>(null);

  const [wrongSeq, setWrongSeq] = useState(0);
  const handleGuessResult = useCallback((correct: boolean) => {
    if (!correct) setWrongSeq((n) => n + 1);
  }, []);


  // --- Room connection ---
  const recordGuessRef = useRef<(playerId: string, text: string) => void>(() => { });
  const recordGuessOutcomeRef = useRef<(playerId: string, correct: boolean) => void>(() => { });

  const { clientId, role, session, broadcast, setSessionAsDrawer } = useRoom(
    roomCode,
    playerName,
    (strokes) => setStrokesRef.current(strokes),
    (playerId, text) => {
      recordGuessRef.current(playerId, text);
      receiveGuessRef.current(playerId, text);
    },
    () => getSnapshotRef.current?.() ?? null,
    handleGuessResult,
    (playerId, correct) => recordGuessOutcomeRef.current(playerId, correct),
  );


  // --- Canvas state ---
  const [brush, setBrush] = useState<BrushSettings>(DEFAULT_BRUSH);
  const [tool, setTool] = useState<Tool>('pen');
  const [trace] = useState<TraceImage | null>(null);

  const handleToolChange = (t: Tool) => {
    sfx.pop();
    setTool(t);
    setBrush((b) => ({ ...b, width: t === 'eraser' ? 48 : 28 }));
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
    getStrokes,
    setStrokes,
  } = useCanvas(
    brush,
    tool,
    theme as Theme,
    trace,
    false,
    undefined,
    {
      readOnly: role !== 'drawer',
      drawRegionX: DRAW_REGION.x,
      drawRegionY: DRAW_REGION.y,
      drawRegionW: DRAW_REGION.w,
      drawRegionH: DRAW_REGION.h,
    },
  );

  // Bind setStrokes into the wrapper for useRoom.
  useEffect(() => {
    setStrokesRef.current = (strokes) => {
      setStrokes(strokes);
    };
  }, [setStrokes]);

  // Snapshot for late-joining guessers.
  useEffect(() => {
    getSnapshotRef.current = () => {
      if (role !== 'drawer') return null;
      return { strokes: getStrokes() };
    };
  }, [role, getStrokes]);

  // --- Game session ---
  const { secondsLeft, resultCountdown, revealCountdown, startGame, beginDrawing, endRound, receiveGuess, guessHistory, recordGuess, recordGuessOutcome, rematch } =
    useGameSession(
      session,
      role,
      setSessionAsDrawer,
      (cid, correct) => broadcast({ type: 'guess:result', clientId: cid, correct }),
    );

  // Bind the refs
  useEffect(() => {
    recordGuessRef.current = recordGuess;
  }, [recordGuess]);

  useEffect(() => {
    recordGuessOutcomeRef.current = recordGuessOutcome;
  }, [recordGuessOutcome]);

  // Bind receiveGuess into the wrapper.
  useEffect(() => {
    receiveGuessRef.current = receiveGuess;
  }, [receiveGuess]);

  // --- Broadcast strokes from drawer (throttled) ---
  const lastBroadcastRef = useRef(0);
  const lastCountRef = useRef(-1);
  useEffect(() => {
    if (role !== 'drawer') return;

    const strokes = getStrokes();
    if (strokes.length === lastCountRef.current) return;
    lastCountRef.current = strokes.length;

    const send = () => {
      broadcast({ type: 'strokes:full', strokes: getStrokes() });
      lastBroadcastRef.current = Date.now();
    };

    const now = Date.now();
    const since = now - lastBroadcastRef.current;
    if (since >= 80) {
      send();
    } else {
      const id = setTimeout(send, 80 - since);
      return () => clearTimeout(id);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [version, role]);

  // Clear canvas on round start (drawer only; guessers get it via broadcast).
  useEffect(() => {
    if (!session || session.phase !== 'reveal') return;
    if (role === 'drawer') {

      clear();
      broadcast({ type: 'strokes:full', strokes: [] });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [session?.roundIndex, session?.phase, role]);

  // --- Sounds ---
  const [soundOn, setSoundOn] = useState(() => isSoundEnabled());
  const toggleSound = () => {
    const next = !soundOn;
    setSoundOn(next);
    setSoundEnabled(next);
    if (next) sfx.pop();
  };

  useEffect(() => {
    if (session?.phase === 'drawing') sfx.roundStart();
  }, [session?.phase, session?.roundIndex]);

  useEffect(() => {
    if (session?.phase !== 'drawing' || secondsLeft === null) return;
    if (secondsLeft > 0 && secondsLeft <= 10) sfx.urgentTick();
  }, [secondsLeft, session?.phase]);

  useEffect(() => {
    if (session?.phase === 'result') {
      if (session.roundOutcome === 'guessed') {
        sfx.guessed();
      } else if (session.roundOutcome === 'skipped') {
        sfx.skip();
      }
    }
  }, [session?.phase, session?.roundOutcome, session?.roundIndex]);

  useEffect(() => {
    if (session?.phase === 'over') {
      sfx.gameOver();
    }
  }, [session?.phase]);

  const [difficulty, setDifficulty] = useState<Difficulty>('easy');
  const [turnsPerPlayer, setTurnsPerPlayer] = useState<number>(2);

  const totalRoundsPreview = Math.max(2, (session?.players.length ?? 0) * turnsPerPlayer);

  const updateLobbySettings = (
    next: Partial<{ difficulty: Difficulty; turnsPerPlayer: number }>,
  ) => {
    if (!session || role !== 'drawer' || session.started) return;
    const nextDifficulty = next.difficulty ?? session.difficulty ?? 'easy';
    const nextTurns = next.turnsPerPlayer ?? session.turnsPerPlayer ?? 2;
    const nextTotalRounds = Math.max(2, session.players.length * nextTurns);

    setSessionAsDrawer({
      ...session,
      difficulty: nextDifficulty,
      turnsPerPlayer: nextTurns,
      totalRounds: nextTotalRounds,
    });
  };

  const activeDifficulty: Difficulty = session?.difficulty ?? 'easy';
  const activeTurns = session?.turnsPerPlayer ?? 2;

  // Sync tick / GO! sound effects with revealCountdown from useGameSession
  const prevRevealCountdownRef = useRef<number | null>(null);
  const isReveal = session?.phase === 'reveal';

  useEffect(() => {
    if (!isReveal) {
      prevRevealCountdownRef.current = null;
      return;
    }

    const prev = prevRevealCountdownRef.current;
    prevRevealCountdownRef.current = revealCountdown;

    if (prev === null) {
      if (soundOn && revealCountdown > 0) {
        sfx.tick();
      }
      return;
    }

    if (prev !== revealCountdown && soundOn) {
      if (revealCountdown > 0) {
        sfx.tick();
      } else if (prev > 0 && revealCountdown <= 0) {
        sfx.go();
      }
    }
  }, [isReveal, revealCountdown, soundOn]);

  // --- Cold-start timer & /health wake-up ping while joining ---
  const [joinElapsedSec, setJoinElapsedSec] = useState(0);

  useEffect(() => {
    if (session && role) return;

    const start = Date.now();
    const interval = window.setInterval(() => {
      setJoinElapsedSec(Math.floor((Date.now() - start) / 1000));
    }, 500);

    const wsUrl = (import.meta.env.VITE_WS_URL as string | undefined)?.trim();
    let healthUrl: string | null = null;
    if (wsUrl) {
      try {
        const parsed = new URL(wsUrl);
        parsed.protocol = parsed.protocol === 'wss:' ? 'https:' : 'http:';
        parsed.pathname = '/health';
        parsed.search = '';
        healthUrl = parsed.toString();
      } catch {
        healthUrl = null;
      }
    }

    const pingServer = () => {
      if (!healthUrl) return;
      fetch(healthUrl, { cache: 'no-store' }).catch(() => { });
    };

    pingServer();
    const wakeInterval = window.setInterval(pingServer, 5000);

    return () => {
      window.clearInterval(interval);
      window.clearInterval(wakeInterval);
      setJoinElapsedSec(0);
    };
  }, [session, role]);


  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!copied) return;
    const id = window.setTimeout(() => setCopied(false), 1500);
    return () => clearTimeout(id);
  }, [copied]);

  // --- Loading ---
  if (!session || !role) {
    const isWaking = joinElapsedSec >= 5;
    const isSlow = joinElapsedSec >= 15;
    const tips = [
      'Sharpening virtual pencils…',
      'Waking up the game server…',
      'Warming up the inkwell…',
      'Syncing room state…',
      'Almost ready to sketch…',
    ];
    const activeTip = tips[Math.floor(joinElapsedSec / 4) % tips.length];

    return (
      <div
        style={dotGridStyle}
        className={`flex min-h-screen items-center justify-center px-6 py-12 ${dark ? 'text-neutral-100' : 'text-stone-900'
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
          className={`w-full max-w-md rounded-3xl border-2 p-7 text-center ${inkBorder} ${hardShadow} ${dark ? 'bg-neutral-900' : 'bg-white'
            }`}
        >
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
            className={`mb-3 inline-block rounded-full border-2 px-3.5 py-1 text-[11px] font-black uppercase tracking-wider ${inkBorder} ${isWaking
              ? 'bg-amber-300 text-stone-950'
              : 'bg-sky-300 text-stone-950'
              }`}
          >
            {isWaking ? `Waking Server · ${joinElapsedSec}s` : 'Joining Room'}
          </span>

          <p className="mt-1 text-3xl font-black tracking-[0.22em]">
            {roomCode}
          </p>

          <div
            className={`mx-auto mt-5 h-3.5 w-full overflow-hidden rounded-full border-2 ${inkBorder} ${dark ? 'bg-neutral-800' : 'bg-stone-100'
              }`}
          >
            <div
              className={`animate-stripe-slide h-full rounded-full transition-all duration-700 ${isSlow
                ? 'w-[88%] bg-amber-400'
                : isWaking
                  ? 'w-[62%] bg-amber-300'
                  : 'w-[32%] bg-sky-400'
                }`}
            />
          </div>

          <p
            key={activeTip}
            className={`mt-4 text-sm font-black ${dark ? 'text-neutral-200' : 'text-stone-800'
              }`}
          >
            {activeTip}
          </p>

          <p className="mt-1.5 text-xs font-medium opacity-60">
            {isSlow
              ? 'Still spinning up from sleep—thanks for hanging tight!'
              : isWaking
                ? 'Server wake-up after idle can take 10–30 seconds.'
                : 'Connecting to room and syncing players…'}
          </p>

          <button
            type="button"
            onClick={() => {
              sfx.pop();
              onExit();
            }}
            className={`mt-6 w-full rounded-xl border-2 py-2.5 text-xs font-black uppercase tracking-wider transition-all active:translate-x-0.5 active:translate-y-0.5 active:shadow-none ${inkBorder} ${hardShadowSm} ${dark
              ? 'bg-neutral-800 text-neutral-200 hover:bg-neutral-700'
              : 'bg-stone-100 text-stone-800 hover:bg-stone-200'
              }`}
          >
            ← Leave Room
          </button>
        </div>
      </div>
    );
  }

  // ---------- LOBBY ----------
  if (session.phase === 'lobby') {
    return (
      <div
        style={dotGridStyle}
        className={`flex min-h-screen flex-col items-center justify-center px-6 py-12 ${dark ? 'text-neutral-100' : 'text-stone-900'
          }`}
      >
        <div className="w-full max-w-md">
          <button
            onClick={() => {
              sfx.pop();
              onExit();
            }}
            className="mb-5 text-xs font-black uppercase tracking-wider opacity-60 hover:opacity-100 active:opacity-40 transition-opacity"
          >
            ← Leave
          </button>
          <h1 className="mb-1 text-3xl font-black">Room {roomCode}</h1>
          <p className="mb-6 text-sm opacity-60">
            {role === 'drawer'
              ? "You're the drawer. Share the link!"
              : 'Waiting for the drawer to start…'}
          </p>

          <div
            className={`mb-4 rounded-2xl border-2 p-4 ${inkBorder} ${dark ? 'bg-neutral-900' : 'bg-white'
              }`}
          >
            <div className="mb-3 flex items-center justify-between">
              <div className="text-[10px] font-black uppercase tracking-wider opacity-60">
                Invite Players
              </div>
              <div className="rounded-full border-2 border-amber-500 px-2 py-0.5 text-[10px] font-black uppercase tracking-wider text-amber-600 dark:text-amber-400">
                Scan or Share
              </div>
            </div>

            <div className="flex items-center gap-4">
              {/* Desktop: big QR. Mobile: hide QR, just URL. */}
              <div className="hidden shrink-0 rounded-xl bg-white p-2 sm:block">
                <QRCodeSVG
                  value={location.href}
                  size={112}
                  bgColor="#ffffff"
                  fgColor="#1c1917"
                  level="M"
                  marginSize={4}
                />
              </div>

              {/* URL + copy */}
              <div className="min-w-0 flex-1">
                <p className="mb-2 text-xs font-semibold opacity-70">
                  Join this room.
                </p>
                <div className="flex gap-2">
                  <input
                    readOnly
                    value={location.href}
                    onFocus={(e) => e.currentTarget.select()}
                    className={`min-w-0 flex-1 rounded-lg border px-2 py-1.5 text-[10px] ${inkBorder} ${dark
                      ? 'bg-neutral-950 text-neutral-400'
                      : 'bg-stone-50 text-stone-600'
                      }`}
                  />
                  <button
                    onClick={() => {
                      sfx.pop();
                      navigator.clipboard.writeText(location.href);
                      setCopied(true);
                    }}
                    disabled={copied}
                    className={`shrink-0 rounded-lg px-2.5 py-1.5 text-xs font-bold transition-all active:translate-x-0.5 active:translate-y-0.5 active:shadow-none ${copied
                        ? dark
                          ? 'bg-emerald-400 text-stone-950'
                          : 'bg-emerald-500 text-white'
                        : dark
                          ? 'bg-amber-400 text-stone-950 hover:bg-amber-300'
                          : 'bg-stone-900 text-amber-300 hover:bg-stone-800'
                      }`}
                  >
                    {copied ? '✓ Copied' : 'Copy'}
                  </button>
                </div>
              </div>
            </div>
          </div>

          <div
            className={`mb-6 rounded-2xl border-2 p-4 ${inkBorder} ${dark ? 'bg-neutral-900' : 'bg-white'
              }`}
          >
            <div className="mb-2 text-[10px] font-black uppercase tracking-wider opacity-60">
              Players ({session.players.length})
            </div>
            <ul className="space-y-2">
              {session.players.map((p) => (
                <li
                  key={p.id}
                  className="flex items-center justify-between text-sm"
                >
                  <span className="font-semibold">
                    {p.name}
                    {p.id === clientId && (
                      <span className="ml-1 text-xs opacity-60">(you)</span>
                    )}
                  </span>
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10px] font-black uppercase ${p.role === 'drawer'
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
            <div className="space-y-4">
              {/* Difficulty selector */}
              <div>
                <div className="mb-1.5 text-[10px] font-black uppercase tracking-wider opacity-60">
                  Difficulty
                </div>
                <div className="grid grid-cols-3 gap-2">
                  {(['easy', 'medium', 'hard'] as const).map((level) => {
                    const active = difficulty === level;
                    return (
                      <button
                        key={level}
                        type="button"
                        onClick={() => {
                          sfx.pop();
                          setDifficulty(level);
                          updateLobbySettings({ difficulty: level })
                        }}
                        className={`rounded-xl border-2 py-2 text-xs font-black capitalize transition-all active:translate-x-0.5 active:translate-y-0.5 active:shadow-none ${inkBorder} ${hardShadowSm} ${active
                          ? 'bg-amber-300 text-stone-950'
                          : dark
                            ? 'bg-neutral-800 text-neutral-300 hover:bg-neutral-700'
                            : 'bg-white text-stone-700 hover:bg-stone-100'
                          }`}
                      >
                        {level}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Turns per player selector */}
              <div>
                <div className="mb-1.5 flex items-center justify-between text-[10px] font-black uppercase tracking-wider opacity-60">
                  <span>Turns Per Player</span>
                  <span className="tabular-nums">
                    {totalRoundsPreview} rounds total
                  </span>
                </div>
                <div className="grid grid-cols-3 gap-2">
                  {[1, 2, 3].map((turns) => {
                    const active = turnsPerPlayer === turns;
                    return (
                      <button
                        key={turns}
                        type="button"
                        onClick={() => {
                          sfx.pop();
                          setTurnsPerPlayer(turns);
                          updateLobbySettings({ turnsPerPlayer: turns })
                        }}
                        className={`rounded-xl border-2 py-2 text-xs font-black transition-all active:translate-x-0.5 active:translate-y-0.5 active:shadow-none ${inkBorder} ${hardShadowSm} ${active
                          ? 'bg-sky-300 text-stone-950'
                          : dark
                            ? 'bg-neutral-800 text-neutral-300 hover:bg-neutral-700'
                            : 'bg-white text-stone-700 hover:bg-stone-100'
                          }`}
                      >
                        {turns}x
                      </button>
                    );
                  })}
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  sfx.pop();
                  startGame({ difficulty: activeDifficulty, turnsPerPlayer: activeTurns })
                }}
                disabled={session.players.length < 2}
                className={`w-full rounded-xl border-2 py-3 text-sm font-black uppercase tracking-wider transition-all active:translate-x-0.5 active:translate-y-0.5 active:shadow-none ${inkBorder} ${hardShadowSm} ${session.players.length < 2
                  ? 'cursor-not-allowed opacity-40'
                  : ''
                  } ${dark
                    ? 'bg-amber-400 text-stone-950 hover:bg-amber-300'
                    : 'bg-stone-900 text-amber-300 hover:bg-stone-800'
                  }`}
              >
                {session.players.length < 2
                  ? 'Waiting for players…'
                  : `Start Game (${totalRoundsPreview} Rounds)`}
              </button>
            </div>
          ) : (
            <div className="space-y-3">
              <div
                className={`flex items-center justify-between rounded-xl border-2 px-3.5 py-2.5 text-xs ${inkBorder} ${dark
                  ? 'bg-neutral-900 text-neutral-200'
                  : 'bg-white text-stone-800'
                  }`}
              >
                <span className="font-bold uppercase tracking-wider opacity-60">
                  Game Setup
                </span>
                <span className="font-black capitalize">
                  {activeDifficulty} · {activeTurns}x ({totalRoundsPreview} rounds)
                </span>
              </div>

              <div
                className={`rounded-xl border-2 py-3 text-center text-sm font-bold ${inkBorder} ${dark
                  ? 'bg-neutral-800 text-neutral-300'
                  : 'bg-stone-100 text-stone-600'
                  }`}
              >
                Waiting for the host to start…
              </div>
            </div>
          )}
        </div>
      </div>
    );
  }

  // ---------- IN-GAME ----------
  const drawer = session.players.find((p) => p.id === session.drawerId);
  const drawerPlayer = session.players.find((p) => p.id === clientId);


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

      {/* Drawer controls */}
      {role === 'drawer' && !isReveal && (
        <Toolbar
          brush={brush}
          tool={tool}
          theme={theme as Theme}
          scale={scale}
          onBrushChange={setBrush}
          onToolChange={handleToolChange}
          onThemeChange={() => { }}
          onClear={() => {
            sfx.skip();
            clear();
          }}
          onUndo={() => {
            sfx.skip();
            undo();
          }}
          onRedo={() => {
            sfx.pop();
            redo();
          }}
          onExport={() => {
            sfx.pop();
            exportPNG();
          }}
          onZoomIn={() => {
            sfx.pop();
            zoomBy(1.25);
          }}
          onZoomOut={() => {
            sfx.pop();
            zoomBy(0.8);
          }}
          onResetZoom={() => {
            sfx.pop();
            resetZoom();
          }}
          onFit={() => {
            sfx.pop();
            fitToDrawing();
          }}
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
          onBrushTypeChange={(b) => {
            sfx.pop();
            setBrush({ ...brush, brushType: b });
          }}
          traceEditing={false}
          onTraceEditingChange={() => { }}
          onAddColoringPage={() => { }}
          mode="draw"
          hideViewControls={true}
        />
      )}

      {/* Drawer top bar */}
      {role === 'drawer' && !isReveal && (
        <div
          className={`fixed left-1/2 top-14 z-20 w-[calc(100%-2rem)] max-w-xl -translate-x-1/2 rounded-2xl border-2 px-3 py-1.5 sm:top-4 sm:w-[calc(100%-1.5rem)] sm:px-4 sm:py-2 ${inkBorder} ${hardShadowSm} ${dark
            ? 'bg-neutral-900/95 text-neutral-100'
            : 'bg-[#FFFDF7]/95 text-stone-900'
            }`}
        >
          <div className="flex items-center justify-between gap-2 sm:gap-4">
            <div className="min-w-0">
              <div className="truncate text-[10px] font-bold uppercase tracking-wider opacity-65 sm:text-xs">
                Round {session.roundIndex + 1} / {session.totalRounds}
              </div>
              <div className="truncate text-xs font-black sm:text-sm">
                {drawer?.name ?? 'You'} is drawing
              </div>
            </div>

            <div className="flex shrink-0 items-center gap-1.5 sm:gap-2.5">
              {drawerPlayer && (
                <div
                  className={`rounded-xl border-2 px-2 py-0.5 text-xs font-black tabular-nums ${inkBorder} ${dark
                    ? 'bg-sky-400/20 text-sky-300'
                    : 'bg-sky-200 text-stone-950'
                    }`}
                  title="Your score"
                >
                  {drawerPlayer.score} pts
                </div>
              )}

              {secondsLeft !== null && (
                <>
                  <div
                    className={`hidden h-7 w-0.5 sm:block ${dark ? 'bg-neutral-700' : 'bg-stone-900/20'
                      }`}
                  />
                  <div
                    className={`rounded-xl border-2 px-2 py-0.5 text-sm font-black tabular-nums sm:px-2.5 sm:py-1 sm:text-base ${inkBorder} ${secondsLeft <= 10
                      ? 'bg-rose-400 text-stone-950 animate-pulse'
                      : 'bg-amber-300 text-stone-950'
                      }`}
                  >
                    {secondsLeft}s
                  </div>
                </>
              )}

              <div
                className={`hidden h-7 w-0.5 sm:block ${dark ? 'bg-neutral-700' : 'bg-stone-900/20'
                  }`}
              />

              <button
                type="button"
                onClick={() => {
                  sfx.skip();
                  endRound('skipped', null);
                }}
                className={`rounded-xl border-2 px-2.5 py-1 text-[11px] font-extrabold uppercase tracking-wider sm:px-3 sm:py-1.5 sm:text-xs ${inkBorder} ${hardShadowSm} ${dark
                  ? 'bg-neutral-800 text-neutral-200 hover:bg-neutral-700'
                  : 'bg-stone-100 text-stone-800 hover:bg-stone-200'
                  }`}
              >
                Skip
              </button>

              <button
                type="button"
                onClick={toggleSound}
                className={`rounded-xl border-2 px-2 py-1 text-xs font-black sm:px-2.5 sm:py-1.5 ${inkBorder} ${hardShadowSm} ${soundOn
                  ? 'bg-amber-300 text-stone-950'
                  : dark
                    ? 'bg-neutral-800 text-neutral-400'
                    : 'bg-stone-100 text-stone-500'
                  }`}
                title="Toggle sound"
              >
                {soundOn ? '🔊' : '🔇'}
              </button>
            </div>
          </div>
        </div>
      )}

      {role === 'drawer' && session.phase === 'drawing' && guessHistory.length > 0 && (
        <div
          className={`fixed right-4 top-1/2 z-10 hidden w-56 -translate-y-1/2 rounded-2xl border-2 p-3 md:block ${inkBorder} ${hardShadowSm} ${dark ? 'bg-neutral-900/95 text-neutral-100' : 'bg-[#FFFDF7]/95 text-stone-900'}`}
        >
          <div className="mb-1.5 text-[10px] font-black uppercase tracking-wider opacity-60">
            Guesses
          </div>
          <div className="max-h-48 space-y-1 overflow-y-auto">
            {guessHistory.slice(-5).reverse().map((g, i) => (
              <div key={i} className="flex items-center justify-between text-xs">
                <span className="font-bold truncate">
                  {session.players.find((p) => p.id === g.playerId)?.name ?? '?'}
                </span>
                <span className="ml-2 truncate opacity-80">{g.text}</span>
                <span className="ml-1 shrink-0">
                  {g.correct === true ? '✅' : g.correct === false ? '❌' : '…'}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Mobile: compact last-guess pill */}
      {role === 'drawer' && session.phase === 'drawing' && guessHistory.length > 0 && (
        <div
          className={`fixed left-1/2 top-28 z-20 -translate-x-1/2 rounded-full border-2 px-3 py-1 text-xs md:hidden ${inkBorder} ${hardShadowSm} ${dark ? 'bg-neutral-900/95 text-neutral-100' : 'bg-[#FFFDF7]/95 text-stone-900'}`}
        >
          {(() => {
            const last = guessHistory[guessHistory.length - 1];
            const player = session.players.find((p) => p.id === last.playerId);
            return (
              <>
                <span className="font-bold">{player?.name ?? '?'}: </span>
                <span className="opacity-80">{last.text}</span>
                <span className="ml-1">
                  {last.correct === true ? '✅' : last.correct === false ? '❌' : '…'}
                </span>
              </>
            );
          })()}
        </div>
      )}

      {/* Guesser HUD */}
      {role === 'guesser' && session.phase === 'drawing' && (
        <GuesserHUD
          session={session}
          clientId={clientId}
          onGuess={(text) => {
            sfx.pop();
            broadcast({ type: 'guess', clientId, text });
          }}
          secondsLeft={secondsLeft}
          wrongSeq={wrongSeq}
          guessHistory={guessHistory}
        />
      )}

      {/* Reveal — drawer */}
      {isReveal && role === 'drawer' && (
        <div
          style={dotGridStyle}
          className={`fixed inset-0 z-20 flex flex-col items-center justify-center px-4 py-6 sm:px-6 ${dark ? 'text-neutral-100' : 'text-stone-900'
            }`}
        >
          <style>{`
            @keyframes countdownPop {
              0% { transform: scale(1.45) rotate(-6deg); opacity: 0; }
              55% { transform: scale(0.92) rotate(2deg); opacity: 1; }
              100% { transform: scale(1) rotate(0deg); opacity: 1; }
            }
            @keyframes ringPulse {
              0% { transform: scale(0.95); opacity: 0.65; }
              100% { transform: scale(1.42); opacity: 0; }
            }
            @keyframes wordReveal {
              0% { transform: scale(0.88) rotate(-3deg) translateY(10px); opacity: 0; }
              100% { transform: scale(1) rotate(-1deg) translateY(0); opacity: 1; }
            }
            .animate-countdown-pop {
              animation: countdownPop 420ms cubic-bezier(0.22, 1, 0.36, 1) both;
            }
            .animate-ring-pulse {
              animation: ringPulse 900ms cubic-bezier(0, 0, 0.2, 1) both;
            }
            .animate-word-reveal {
              animation: wordReveal 380ms cubic-bezier(0.22, 1, 0.36, 1) both;
            }
          `}</style>

          <div className="w-full max-w-md text-center">
            <span
              className={`mb-3 inline-block rounded-full border-2 px-4 py-1 text-xs font-black uppercase tracking-wider ${inkBorder} ${hardShadowSm} bg-sky-300 text-stone-950`}
            >
              Round {session.roundIndex + 1} of {session.totalRounds}
            </span>

            <h2 className="mb-4 text-2xl font-black tracking-tight sm:text-3xl">
              Your word is
            </h2>

            {/* Secret word card */}
            <div
              className={`animate-word-reveal mb-6 rounded-3xl border-2 p-6 sm:p-8 ${inkBorder} ${hardShadow} ${dark ? 'bg-neutral-900' : 'bg-white'
                }`}
            >
              <p className="break-words text-3xl font-black uppercase tracking-wide text-amber-500 sm:text-4xl">
                {session.currentWord}
              </p>
            </div>

            {/* Big animated countdown */}
            <div className="relative mx-auto mb-6 flex h-28 w-28 items-center justify-center sm:h-32 sm:w-32">
              <div
                key={`ring-${revealCountdown}`}
                className={`animate-ring-pulse pointer-events-none absolute inset-0 rounded-full border-4 ${revealCountdown <= 1
                  ? 'border-emerald-400'
                  : revealCountdown === 2
                    ? 'border-rose-400'
                    : 'border-amber-400'
                  }`}
              />
              <div
                key={revealCountdown}
                className={`animate-countdown-pop flex h-24 w-24 items-center justify-center rounded-full border-4 text-5xl font-black tabular-nums sm:h-28 sm:w-28 sm:text-6xl ${inkBorder} ${hardShadow} ${revealCountdown <= 0
                  ? 'bg-emerald-300 text-stone-950'
                  : revealCountdown === 1
                    ? 'bg-rose-400 text-stone-950'
                    : 'bg-amber-300 text-stone-950'
                  }`}
              >
                {revealCountdown > 0 ? revealCountdown : 'GO!'}
              </div>
            </div>

            <p
              className={`mb-5 text-xs font-bold uppercase tracking-wider sm:text-sm ${dark ? 'text-neutral-300' : 'text-stone-600'
                }`}
            >
              Guessers are waiting. Get ready!
            </p>

            <button
              type="button"
              onClick={() => {
                sfx.pop();
                beginDrawing();
              }}
              className={`w-full rounded-2xl border-2 py-3.5 text-sm font-black uppercase tracking-wider transition-all active:translate-x-0.5 active:translate-y-0.5 active:shadow-none ${inkBorder} ${hardShadowSm} ${dark
                ? 'bg-amber-400 text-stone-950 hover:bg-amber-300'
                : 'bg-stone-900 text-amber-300 hover:bg-stone-800'
                }`}
            >
              Got It — Start Drawing ✏️
            </button>
          </div>
        </div>
      )}

      {/* Reveal — guesser */}
      {isReveal && role === 'guesser' && (
        <div
          style={dotGridStyle}
          className={`fixed inset-0 z-20 flex flex-col items-center justify-center px-4 py-6 text-center sm:px-6 ${dark ? 'text-neutral-100' : 'text-stone-900'
            }`}
        >
          <style>{`
            @keyframes countdownPop {
              0% { transform: scale(1.45) rotate(-6deg); opacity: 0; }
              55% { transform: scale(0.92) rotate(2deg); opacity: 1; }
              100% { transform: scale(1) rotate(0deg); opacity: 1; }
            }
            @keyframes ringPulse {
              0% { transform: scale(0.95); opacity: 0.65; }
              100% { transform: scale(1.42); opacity: 0; }
            }
            .animate-countdown-pop {
              animation: countdownPop 420ms cubic-bezier(0.22, 1, 0.36, 1) both;
            }
            .animate-ring-pulse {
              animation: ringPulse 900ms cubic-bezier(0, 0, 0.2, 1) both;
            }
          `}</style>

          <span
            className={`mb-4 inline-block rounded-full border-2 px-4 py-1 text-xs font-black uppercase tracking-wider ${inkBorder} ${hardShadowSm} bg-sky-300 text-stone-950`}
          >
            Round {session.roundIndex + 1} of {session.totalRounds}
          </span>

          <h2 className="mb-8 text-2xl font-black tracking-tight sm:text-4xl">
            <span className="text-amber-500">
              {drawer?.name ?? 'The drawer'}
            </span>{' '}
            is getting ready…
          </h2>

          {/* Big animated countdown */}
          <div className="relative flex h-36 w-36 items-center justify-center sm:h-44 sm:w-44">
            <div
              key={`ring-${revealCountdown}`}
              className={`animate-ring-pulse pointer-events-none absolute inset-0 rounded-full border-4 ${revealCountdown <= 1
                ? 'border-emerald-400'
                : revealCountdown === 2
                  ? 'border-rose-400'
                  : 'border-amber-400'
                }`}
            />
            <div
              key={revealCountdown}
              className={`animate-countdown-pop flex h-32 w-32 items-center justify-center rounded-full border-4 text-6xl font-black tabular-nums sm:h-40 sm:w-40 sm:text-7xl ${inkBorder} ${hardShadow} ${revealCountdown <= 0
                ? 'bg-emerald-300 text-stone-950'
                : revealCountdown === 1
                  ? 'bg-rose-400 text-stone-950'
                  : 'bg-amber-300 text-stone-950'
                }`}
            >
              {revealCountdown > 0 ? revealCountdown : 'GO!'}
            </div>
          </div>

          <p
            className={`mt-6 text-xs font-bold uppercase tracking-widest opacity-65 sm:text-sm`}
          >
            {revealCountdown > 0 ? 'Eyes on the canvas!' : 'Guess fast!'}
          </p>
        </div>
      )}

      {/* Result overlay */}
      {session.phase === "result" && (
        <div className="fixed inset-0 z-30 flex items-center justify-center bg-black/60 px-4 backdrop-blur-sm">
          {session.roundOutcome === "guessed" && <GuessedConfetti />}
          <div
            className={`w-full max-w-md rounded-3xl border-2 p-8 text-center ${inkBorder} ${hardShadow} ${dark ? "bg-neutral-900 text-neutral-100" : "bg-[#FFFDF7] text-stone-900"
              }`}
          >
            <style>{`
        @keyframes popIn {
          0% { transform: scale(0.5); opacity: 0; }
          60% { transform: scale(1.15); opacity: 1; }
          100% { transform: scale(1); opacity: 1; }
        }
      `}</style>

            <span
              className={`mb-3 inline-block rounded-full border-2 px-3.5 py-1 text-xs font-black uppercase tracking-wider ${inkBorder} ${session.roundOutcome === "guessed"
                ? "bg-emerald-300 text-stone-950"
                : "bg-amber-300 text-stone-950"
                }`}
            >
              {session.roundOutcome === "guessed" ? "Nailed It! 🎉" : "Time Up"}
            </span>
            <h3 className="text-2xl font-black">
              {session.roundOutcome === "guessed"
                ? `${session.players.find((p) => p.id === session.winnerId)?.name ??
                "Someone"
                } got it!`
                : "Nobody guessed it"}
            </h3>
            <p className="mt-2 text-xs font-extrabold uppercase tracking-wider opacity-60">
              The word was
            </p>
            <p className="mb-6 mt-1 text-2xl font-black uppercase tracking-wide text-amber-500">
              {session.currentWord}
            </p>

            {guessHistory.length > 0 && (
              <div className="mb-6 space-y-1 text-left">
                <div className="mb-2 text-[10px] font-black uppercase tracking-wider opacity-60">
                  Guesses
                </div>
                {guessHistory.map((g, i) => {
                  const player = session.players.find((p) => p.id === g.playerId);
                  return (
                    <div
                      key={i}
                      className={`text-xs ${g.correct === true ? 'font-bold text-emerald-500' : 'opacity-70'
                        }`}
                    >
                      {player?.name ?? '?'}: {g.text}
                      {g.correct === true && ' ✅'}
                    </div>
                  );
                })}
              </div>
            )}

            <div className="mb-6 space-y-2 text-left text-sm">
              {[...session.players]
                .sort((a, b) => b.score - a.score)
                .map((p) => (
                  <div
                    key={p.id}
                    className={`flex items-center justify-between rounded-xl border-2 px-3.5 py-2 ${inkBorder} ${dark ? "bg-neutral-950" : "bg-white"
                      }`}
                  >
                    <span className="font-bold">{p.name}</span>
                    <span className="rounded-lg border-2 border-stone-900 bg-sky-300 px-2.5 py-0.5 text-xs font-black tabular-nums text-stone-950">
                      {p.score}
                    </span>
                  </div>
                ))}
            </div>

            {/* Auto-advance countdown */}
            <div
              className={`w-full rounded-2xl border-2 py-3.5 text-center text-sm font-black uppercase tracking-wider ${inkBorder} ${hardShadowSm} ${role === "drawer"
                ? dark
                  ? "bg-amber-400 text-stone-950"
                  : "bg-stone-900 text-amber-300"
                : dark
                  ? "bg-neutral-800 text-neutral-300"
                  : "bg-stone-100 text-stone-600"
                }`}
            >
              {session.roundIndex + 1 >= session.totalRounds ? (
                resultCountdown > 0 ? (
                  <>
                    <span className="opacity-70">Final scores in </span>
                    <span
                      key={resultCountdown}
                      className="inline-block"
                      style={{ animation: "popIn 0.3s ease-out" }}
                    >
                      {resultCountdown}
                    </span>
                    <span className="opacity-70">…</span>
                  </>
                ) : (
                  "Loading final scores…"
                )
              ) : resultCountdown > 0 ? (
                <>
                  <span className="opacity-70">Next round in </span>
                  <span
                    key={resultCountdown}
                    className="inline-block"
                    style={{ animation: "popIn 0.3s ease-out" }}
                  >
                    {resultCountdown}
                  </span>
                  <span className="opacity-70">…</span>
                </>
              ) : (
                "Starting…"
              )}
            </div>
          </div>
        </div>
      )}

      {/* Game over */}
      {session.phase === 'over' && (
        <div className="fixed inset-0 z-30 flex items-center justify-center bg-black/60 px-4 backdrop-blur-sm">
          <GuessedConfetti />
          <div
            className={`w-full max-w-md rounded-3xl border-2 p-8 text-center ${inkBorder} ${hardShadow} ${dark
              ? 'bg-neutral-900 text-neutral-100'
              : 'bg-[#FFFDF7] text-stone-900'
              }`}
          >
            <span className="mb-3 inline-block rounded-full border-2 px-3.5 py-1 text-xs font-black uppercase tracking-wider bg-amber-300 text-stone-950">
              🏆 Game Over
            </span>
            <h3 className="mb-6 text-3xl font-black">Final Scores</h3>
            <div className="mb-6 space-y-2 text-left text-sm">
              {[...session.players]
                .sort((a, b) => b.score - a.score)
                .map((p, idx) => (
                  <div
                    key={p.id}
                    className={`flex items-center justify-between rounded-xl border-2 px-3.5 py-2 ${inkBorder} ${idx === 0
                      ? dark
                        ? 'bg-amber-400/15'
                        : 'bg-amber-200/70'
                      : dark
                        ? 'bg-neutral-950'
                        : 'bg-white'
                      }`}
                  >
                    <span className="font-bold">
                      <span className="mr-2 opacity-60">#{idx + 1}</span>
                      {p.name}
                    </span>
                    <span className="rounded-lg border-2 border-stone-900 bg-emerald-300 px-2.5 py-0.5 text-xs font-black tabular-nums text-stone-950">
                      {p.score}
                    </span>
                  </div>
                ))}
            </div>

            <div className="flex gap-2">
              {role === 'drawer' && (
                <button
                  onClick={() => {
                    sfx.pop();
                    rematch();
                  }}
                  className={`flex-1 rounded-2xl border-2 py-3 text-sm font-black uppercase tracking-wider transition-all active:translate-x-0.5 active:translate-y-0.5 active:shadow-none ${inkBorder} ${hardShadowSm} ${dark
                    ? 'bg-amber-400 text-stone-950 hover:bg-amber-300'
                    : 'bg-stone-900 text-amber-300 hover:bg-stone-800'
                    }`}
                >
                  Play Again
                </button>
              )}
              <button
                onClick={() => {
                  sfx.pop();
                  onExit();
                }}
                className={`flex-1 rounded-2xl border-2 py-3 text-sm font-black uppercase tracking-wider transition-all active:translate-x-0.5 active:translate-y-0.5 active:shadow-none ${inkBorder} ${hardShadowSm} ${dark
                  ? 'bg-neutral-800 text-neutral-200 hover:bg-neutral-700'
                  : 'bg-white text-stone-800 hover:bg-stone-100'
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