export type GameType = 'pictionary' | 'telephone' | 'corpse' | 'relay';

export type GamePhase =
  | 'setup'
  | 'reveal'
  | 'drawing'
  | 'result'
  | 'over';

export type Player = {
  id: string;
  name: string;
  score: number;
};

export type Difficulty = 'easy' | 'medium' | 'hard';

export type PictionarySession = {
  type: 'pictionary';
  phase: GamePhase;
  players: Player[];
  roundIndex: number;
  totalRounds: number;
  difficulty: Difficulty;
  currentWord: string;
  drawerIndex: number;
  timerEnd: number | null;
  roundOutcome: 'guessed' | 'skipped' | 'revealed' | null;
};

export type GameSession = PictionarySession;