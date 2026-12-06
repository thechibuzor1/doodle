import { useCallback, useEffect, useState } from "react";
import type { Difficulty, PictionarySession, Player } from "./types";
import { pickWord } from "./words";

type Setup = {
  players: Player[];
  totalRounds: number;
  difficulty: Difficulty;
};

const ROUND_MS = 15_000;

export function useGameSession() {
  const [session, setSession] = useState<PictionarySession | null>(null);
  const [usedWords, setUsedWords] = useState<Set<string>>(new Set());
  const [now, setNow] = useState(() => Date.now());

  const startGame = useCallback(
    (setup: Setup) => {
      const word = pickWord(setup.difficulty, usedWords);
      setSession({
        type: "pictionary",
        phase: "reveal",
        players: setup.players,
        roundIndex: 0,
        totalRounds: setup.totalRounds,
        difficulty: setup.difficulty,
        currentWord: word,
        drawerIndex: 0,
        timerEnd: null,
        roundOutcome: null,
      });
      setUsedWords((prev) => new Set([...prev, word]));
    },
    [usedWords],
  );

  const beginDrawing = useCallback(() => {
    setSession((s) =>
      s ? { ...s, phase: "drawing", timerEnd: Date.now() + ROUND_MS } : s,
    );
    setNow(Date.now());
  }, []);

  const endRound = useCallback(
    (outcome: "guessed" | "skipped" | "revealed") => {
      setSession((s) => {
        if (!s) return s;
        const drawer = s.players[s.drawerIndex];
        const score = outcome === "guessed" ? 3 : 0;
        const nextPlayers = s.players.map((p) =>
          p.id === drawer.id ? { ...p, score: p.score + score } : p,
        );
        return {
          ...s,
          phase: "result",
          players: nextPlayers,
          timerEnd: null,
          roundOutcome: outcome,
        };
      });
    },
    [],
  );

  const nextRound = useCallback(() => {
    setSession((s) => {
      if (!s) return s;
      const isLast = s.roundIndex + 1 >= s.totalRounds;
      if (isLast) return { ...s, phase: "over" };

      const nextIndex = s.roundIndex + 1;
      const nextDrawer = nextIndex % s.players.length;
      const word = pickWord(s.difficulty, usedWords);

      setUsedWords((prev) => new Set([...prev, word]));
      return {
        ...s,
        phase: "reveal",
        roundIndex: nextIndex,
        currentWord: word,
        drawerIndex: nextDrawer,
        timerEnd: null,
        roundOutcome: null,
      };
    });
  }, [usedWords]);

  const resetGame = useCallback(() => {
    setSession(null);
    setUsedWords(new Set());
  }, []);

  useEffect(() => {
    if (!session || session.phase !== "drawing" || !session.timerEnd) return;

    const timerEnd = session.timerEnd;

    const tick = () => {
      const current = Date.now();
      if (current >= timerEnd) {
        endRound("skipped");
      } else {
        setNow(current);
      }
    };

    // Initial tick so the first render shows the right value.
    tick();

    const id = setInterval(tick, 250);
    return () => clearInterval(id);
  }, [session, session?.phase, session?.timerEnd, endRound]);

  const secondsLeft =
    session?.phase === "drawing" && session.timerEnd
      ? Math.max(0, Math.ceil((session.timerEnd - now) / 1000))
      : null;

  return {
    session,
    secondsLeft,
    startGame,
    beginDrawing,
    endRound,
    nextRound,
    resetGame,
  };
}
