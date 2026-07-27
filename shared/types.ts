export type PieceType = 'I' | 'O' | 'T' | 'S' | 'Z' | 'J' | 'L';

/** 'garbage' cells come from an opponent's attack in multiplayer; they render distinctly and aren't a placeable piece type. */
export type Cell = PieceType | 'garbage' | null;

export type RotationState = 0 | 1 | 2 | 3;

export interface Vec2 {
  x: number;
  y: number;
}

export interface ActivePiece {
  type: PieceType;
  rotation: RotationState;
  position: Vec2;
}

export type GamePhase = 'ready' | 'playing' | 'paused' | 'lineClear' | 'gameOver';

export type InputAction =
  | 'moveLeft'
  | 'moveRight'
  | 'softDrop'
  | 'hardDrop'
  | 'rotateCW'
  | 'rotateCCW'
  | 'hold'
  | 'pause'
  | 'restart';

export type SoundEvent = 'move' | 'rotate' | 'drop' | 'lineClear' | 'tetris' | 'gameOver' | 'hold';

export interface ScoreState {
  score: number;
  level: number;
  lines: number;
  combo: number;
  backToBack: boolean;
}

export interface LineClearAnimation {
  rows: number[];
  startedAt: number;
  durationMs: number;
}

export interface GameSnapshot {
  board: Cell[][];
  active: ActivePiece | null;
  ghostY: number | null;
  hold: PieceType | null;
  canHold: boolean;
  next: PieceType[];
  score: ScoreState;
  phase: GamePhase;
  lineClear: LineClearAnimation | null;
  highScore: number;
  /** Garbage rows queued from opponent attacks, not yet inserted (applied just before the next piece spawns). */
  pendingGarbage: number;
}

export interface GameConfig {
  cols: number;
  visibleRows: number;
  bufferRows: number;
  lockDelayMs: number;
  maxLockResets: number;
  lineClearDurationMs: number;
  dasMs: number;
  arrMs: number;
}

export const DEFAULT_CONFIG: GameConfig = {
  cols: 10,
  visibleRows: 20,
  bufferRows: 2,
  lockDelayMs: 500,
  maxLockResets: 15,
  lineClearDurationMs: 300,
  dasMs: 170,
  arrMs: 40,
};
