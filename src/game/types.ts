import type { Stroke, View } from "../types";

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
  winnerId: string | null; // playerId of guessing winner
  started: boolean; // has the game started from lobby
};

// Messages over the BroadcastChannel
export type RoomMessage =
  | { type: "join"; clientId: string; name: string }
  | { type: "leave"; clientId: string }
  | { type: "requestState"; clientId: string }
  | { type: "state"; session: RoomSession }
  | { type: "guess"; clientId: string; text: string }
  | { type: "strokes:full"; strokes: Stroke[]; view: View };

export type SerializedStroke = {
  points: Array<{ x: number; y: number }>;
  color: string;
  width: number;
  eraser?: boolean;
  pressures?: number[];
  brushType?: string;
};
