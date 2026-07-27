import type { Cell, GamePhase } from './types.js';

/** Single LAN room, one match at a time. */
export const MAX_PLAYERS = 4;
export const MIN_PLAYERS_TO_START = 2;

export interface PlayerInfo {
  id: string;
  name: string;
  color: string;
  alive: boolean;
}

/** Lightweight per-frame board update broadcast to opponents — not the full GameSnapshot (no hold/next/ghost, to keep LAN traffic small). */
export interface OpponentSnapshot {
  board: Cell[][];
  score: number;
  lines: number;
  phase: GamePhase;
  pendingGarbage: number;
}

export type ClientMessage =
  | { type: 'join'; name: string }
  | { type: 'start' }
  | { type: 'state'; snapshot: OpponentSnapshot }
  | { type: 'attack'; lines: number }
  | { type: 'dead' };

export type ServerMessage =
  | { type: 'welcome'; playerId: string; players: PlayerInfo[] }
  | { type: 'players'; players: PlayerInfo[] }
  | { type: 'started' }
  | { type: 'opponentState'; playerId: string; snapshot: OpponentSnapshot }
  | { type: 'attacked'; lines: number; fromPlayerId: string }
  | { type: 'playerDead'; playerId: string }
  | { type: 'matchOver'; winnerId: string | null; winnerName: string | null }
  | { type: 'error'; message: string };
