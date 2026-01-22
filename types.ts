
export type Side = 'left' | 'right';

export interface LogSegment {
  id: number;
  branchSide: Side | null;
}

export enum GameStatus {
  START = 'START',
  PLAYING = 'PLAYING',
  GAME_OVER = 'GAME_OVER'
}

export interface GameState {
  status: GameStatus;
  score: number;
  level: number;
  combo: number;
  maxCombo: number; // Highest combo achieved in current run
  stamina: number; // 0 to 100
  playerSide: Side;
  segments: LogSegment[];
  lastStrikeTime: number;
  isKicking: boolean;
}
