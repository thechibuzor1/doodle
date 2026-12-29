import { useCallback, useEffect, useRef, useState } from "react";
import type { Difficulty, RoomSession } from "./types";
import { pickWord } from "./words";

const ROUND_MS = 30_000;
const DEFAULT_TURNS_PER_PLAYER = 2;
const RESULT_MS = 3_000;
const REVEAL_MS = 3_000;

type Setup = {
  difficulty: Difficulty;
  turnsPerPlayer?: number;
  totalRounds?: number;
};

export type GuessEntry = {
  playerId: string;
  text: string;
  correct: boolean | null;
};

export function useGameSession(
  session: RoomSession | null,
  role: "drawer" | "guesser" | null,
  setSessionAsDrawer: (next: RoomSession) => void,
  broadcastGuessResult?: (clientId: string, correct: boolean) => void,
) {
  const [now, setNow] = useState(() => Date.now());
  const [guessHistoryByRound, setGuessHistoryByRound] = useState<
    Record<number, GuessEntry[]>
  >({});

  const guessHistory: GuessEntry[] = session
    ? (guessHistoryByRound[session.roundIndex] ?? [])
    : [];

  const startGame = useCallback(
    (setup: Setup) => {
      if (!session || role !== "drawer") return;
      const word = pickWord(setup.difficulty, new Set(session.usedWords));

      const turnsPerPlayer = setup.turnsPerPlayer ?? DEFAULT_TURNS_PER_PLAYER;
      const totalRounds =
        setup.totalRounds ??
        Math.max(2, session.players.length * turnsPerPlayer);

      const next: RoomSession = {
        ...session,
        phase: "reveal",
        roundIndex: 0,
        totalRounds,
        difficulty: setup.difficulty,
        currentWord: word,
        usedWords: [...session.usedWords, word],
        timerEnd: null,
        resultEndsAt: null,
        revealEndsAt: Date.now() + REVEAL_MS,
        roundOutcome: null,
        winnerId: null,
        started: true,
      };
      setSessionAsDrawer(next);
    },
    [session, role, setSessionAsDrawer],
  );

  const beginDrawing = useCallback(() => {
    if (!session || role !== "drawer") return;
    setSessionAsDrawer({
      ...session,
      phase: "drawing",
      timerEnd: Date.now() + ROUND_MS,
      revealEndsAt: null,
      resultEndsAt: null,
    });
    setNow(Date.now());
  }, [session, role, setSessionAsDrawer]);

  const roundEndedRef = useRef(false);

  const endRound = useCallback(
    (outcome: "guessed" | "skipped", winnerId: string | null) => {
      if (!session || role !== "drawer") return;
      if (roundEndedRef.current) return;
      roundEndedRef.current = true;

      const drawer = session.players.find((p) => p.id === session.drawerId);
      const winner = winnerId
        ? session.players.find((p) => p.id === winnerId)
        : null;

      const nextPlayers = session.players.map((p) => {
        if (winner && p.id === winner.id) return { ...p, score: p.score + 1 };
        if (outcome === "guessed" && drawer && p.id === drawer.id)
          return { ...p, score: p.score + 1 };
        if (outcome === "skipped" && drawer && p.id === drawer.id)
          return { ...p, score: Math.max(0, p.score - 1) };
        return p;
      });

      setSessionAsDrawer({
        ...session,
        phase: "result",
        players: nextPlayers,
        timerEnd: null,
        revealEndsAt: null,
        resultEndsAt: Date.now() + RESULT_MS,
        roundOutcome: outcome,
        winnerId,
      });
    },
    [session, role, setSessionAsDrawer],
  );

  useEffect(() => {
    if (session?.phase === "drawing") {
      roundEndedRef.current = false;
    }
  }, [session?.phase]);

  const nextRound = useCallback(() => {
    if (!session || role !== "drawer") return;
    const isLast = session.roundIndex + 1 >= session.totalRounds;
    if (isLast) {
      setSessionAsDrawer({
        ...session,
        phase: "over",
        resultEndsAt: null,
      });
      return;
    }

    const nextIndex = session.roundIndex + 1;
    const currentIdx = session.players.findIndex(
      (p) => p.id === session.drawerId,
    );
    const safeIdx = currentIdx >= 0 ? currentIdx : 0;
    const nextPlayer = session.players[(safeIdx + 1) % session.players.length];

    const word = pickWord(session.difficulty, new Set(session.usedWords));

    const nextPlayers = session.players.map((p) => ({
      ...p,
      role: p.id === nextPlayer.id ? ("drawer" as const) : ("guesser" as const),
    }));

    setSessionAsDrawer({
      ...session,
      phase: "reveal",
      roundIndex: nextIndex,
      drawerId: nextPlayer.id,
      currentWord: word,
      usedWords: [...session.usedWords, word],
      players: nextPlayers,
      timerEnd: null,
      resultEndsAt: null,
      revealEndsAt: Date.now() + REVEAL_MS,
      roundOutcome: null,
      winnerId: null,
    });
  }, [session, role, setSessionAsDrawer]);

  // Tick for guesser display + auto-end for drawer (during drawing phase).
  useEffect(() => {
    const phase = session?.phase;
    const timerEnd = session?.timerEnd;
    if (phase !== "drawing" || !timerEnd) return;

    const tick = () => {
      const current = Date.now();
      if (current >= timerEnd) {
        if (role === "drawer") endRound("skipped", null);
      } else {
        setNow(current);
      }
    };

    tick();
    const id = setInterval(tick, 250);
    return () => clearInterval(id);
  }, [session?.phase, session?.timerEnd, role, endRound]);

  // Tick during result phase for countdown display.
  useEffect(() => {
    if (session?.phase !== "result") return;
    const tick = () => setNow(Date.now());
    tick();
    const id = setInterval(tick, 200);
    return () => clearInterval(id);
  }, [session?.phase, session?.roundIndex]);

  // Derived countdown for the result screen.
  const resultCountdown =
    session?.phase === "result" && session.resultEndsAt
      ? Math.max(0, Math.ceil((session.resultEndsAt - now) / 1000))
      : 0;

  // Auto-advance from result phase (drawer only).
  useEffect(() => {
    if (session?.phase !== "result") return;
    if (role !== "drawer") return;
    const endsAt = session.resultEndsAt;
    if (!endsAt) return;

    const tick = () => {
      if (Date.now() >= endsAt) {
        nextRound();
      }
    };
    const id = setInterval(tick, 200);
    return () => clearInterval(id);
  }, [session?.phase, session?.resultEndsAt, role, nextRound]);

  const secondsLeft =
    session?.phase === "drawing" && session.timerEnd
      ? Math.max(0, Math.ceil((session.timerEnd - now) / 1000))
      : null;

  // Tick during reveal phase for countdown display.
  useEffect(() => {
    if (session?.phase !== "reveal") return;
    const tick = () => setNow(Date.now());
    tick();
    const id = setInterval(tick, 200);
    return () => clearInterval(id);
  }, [session?.phase, session?.roundIndex]);

  // Derived countdown for the reveal screen.
  const revealCountdown =
    session?.phase === "reveal" && session.revealEndsAt
      ? Math.max(0, Math.ceil((session.revealEndsAt - now) / 1000))
      : 0;

  // Auto-advance from reveal phase (drawer only).
  useEffect(() => {
    if (session?.phase !== "reveal") return;
    if (role !== "drawer") return;
    const endsAt = session.revealEndsAt;
    if (!endsAt) return;

    const tick = () => {
      if (Date.now() >= endsAt) {
        beginDrawing();
      }
    };
    const id = setInterval(tick, 200);
    return () => clearInterval(id);
  }, [session?.phase, session?.revealEndsAt, role, beginDrawing]);

  const receiveGuess = useCallback(
    (playerId: string, text: string) => {
      if (!session || role !== "drawer" || session.phase !== "drawing") return;
      const normalized = text.trim().toLowerCase();
      const target = session.currentWord.trim().toLowerCase();
      const correct = normalized === target;

      broadcastGuessResult?.(playerId, correct);

      if (correct) {
        endRound("guessed", playerId);
      }
      // No longer records to guessHistoryByRound — that's done via recordGuess.
    },
    [session, role, endRound, broadcastGuessResult],
  );

  const recordGuess = useCallback(
    (playerId: string, text: string) => {
      if (!session) return;
      setGuessHistoryByRound((prev) => {
        const round = session.roundIndex;
        const existing = prev[round] ?? [];
        return {
          ...prev,
          [round]: [...existing, { playerId, text, correct: null }],
        };
      });
    },
    [session],
  );

  const recordGuessOutcome = useCallback(
    (playerId: string, correct: boolean) => {
      if (!session) return;
      setGuessHistoryByRound((prev) => {
        const round = session.roundIndex;
        const existing = prev[round] ?? [];
        // Find the most recent unresolved guess by this player.
        const idx = [...existing]
          .map((g, i) => ({ g, i }))
          .reverse()
          .find(({ g }) => g.playerId === playerId && g.correct === null)?.i;
        if (idx === undefined) return prev;
        const updated = [...existing];
        updated[idx] = { ...updated[idx], correct };
        return { ...prev, [round]: updated };
      });
    },
    [session],
  );

  const rematch = useCallback(() => {
    if (!session || role !== "drawer") return;
    setSessionAsDrawer({
      ...session,
      phase: "lobby",
      roundIndex: 0,
      started: false,
      usedWords: [],
      currentWord: "",
      timerEnd: null,
      resultEndsAt: null,
      revealEndsAt: null,
      roundOutcome: null,
      winnerId: null,
      players: session.players.map((p) => ({ ...p, score: 0 })),
    });
  }, [session, role, setSessionAsDrawer]);

  return {
    secondsLeft,
    resultCountdown,
    revealCountdown,
    guessHistory,
    startGame,
    beginDrawing,
    endRound,
    nextRound,
    receiveGuess,
    recordGuess,
    recordGuessOutcome,
    rematch
  };
}
