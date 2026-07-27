import type { ActivePiece } from './types.js';
import type { Board } from './board.js';

export function canMove(board: Board, piece: ActivePiece, dx: number, dy: number): boolean {
  const moved: ActivePiece = {
    ...piece,
    position: { x: piece.position.x + dx, y: piece.position.y + dy },
  };
  return board.isValidPosition(moved);
}

/** How far (in rows) a piece can fall before it collides, used for the ghost piece. */
export function dropDistance(board: Board, piece: ActivePiece): number {
  let distance = 0;
  while (canMove(board, piece, 0, distance + 1)) {
    distance++;
  }
  return distance;
}

export function isGrounded(board: Board, piece: ActivePiece): boolean {
  return !canMove(board, piece, 0, 1);
}
