import type { Stroke } from "../types";

export type GameType = "pictionary" | "telephone" | "corpse" | "relay";

export type GamePhase = "lobby" | "reveal" | "drawing" | "result" | "over";

export type Player = {
  id: string;
  name: string;
  role: "drawer" | "guesser";
  score: number;
  connected: boolean;
};

export type Difficulty = "easy" | "medium" | "hard";

export type RoundOutcome = "guessed" | "skipped" | null;

export type RoomSession = {
  type: "pictionary";
  phase: GamePhase;
  roomCode: string;
  drawerId: string;
  players: Player[];
  roundIndex: number;
  totalRounds: number;
  difficulty: Difficulty;
  currentWord: string;
  timerEnd: number | null;
  roundOutcome: RoundOutcome;
  winnerId: string | null;
  started: boolean;
  turnsPerPlayer: number;
  usedWords: string[];
  resultEndsAt: number | null; 
  revealEndsAt: number | null;
};

export type RoomMessage =
  | { type: "join"; clientId: string; name: string }
  | { type: "leave"; clientId: string }
  | { type: "requestState"; clientId: string }
  | { type: "state"; session: RoomSession }
  | { type: "strokes:full"; strokes: Stroke[] }
  | { type: "guess"; clientId: string; text: string }
  | { type: "guess:result"; clientId: string; correct: boolean };
