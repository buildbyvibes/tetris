import type { ActivePiece, PieceType, RotationState, Vec2 } from './types.js';
import type { Board } from './board.js';

type KickTable = Record<string, Vec2[]>;

/** Wall kick offsets for J/L/S/T/Z pieces, row-down coordinate convention. */
const JLSTZ_KICKS: KickTable = {
  '0>1': [{ x: 0, y: 0 }, { x: -1, y: 0 }, { x: -1, y: 1 }, { x: 0, y: -2 }, { x: -1, y: -2 }],
  '1>0': [{ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 1, y: -1 }, { x: 0, y: 2 }, { x: 1, y: 2 }],
  '1>2': [{ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 1, y: -1 }, { x: 0, y: 2 }, { x: 1, y: 2 }],
  '2>1': [{ x: 0, y: 0 }, { x: -1, y: 0 }, { x: -1, y: 1 }, { x: 0, y: -2 }, { x: -1, y: -2 }],
  '2>3': [{ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 1, y: 1 }, { x: 0, y: -2 }, { x: 1, y: -2 }],
  '3>2': [{ x: 0, y: 0 }, { x: -1, y: 0 }, { x: -1, y: -1 }, { x: 0, y: 2 }, { x: -1, y: 2 }],
  '3>0': [{ x: 0, y: 0 }, { x: -1, y: 0 }, { x: -1, y: -1 }, { x: 0, y: 2 }, { x: -1, y: 2 }],
  '0>3': [{ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 1, y: 1 }, { x: 0, y: -2 }, { x: 1, y: -2 }],
};

/** Wall kick offsets for the I piece, row-down coordinate convention. */
const I_KICKS: KickTable = {
  '0>1': [{ x: 0, y: 0 }, { x: -2, y: 0 }, { x: 1, y: 0 }, { x: -2, y: 1 }, { x: 1, y: -2 }],
  '1>0': [{ x: 0, y: 0 }, { x: 2, y: 0 }, { x: -1, y: 0 }, { x: 2, y: -1 }, { x: -1, y: 2 }],
  '1>2': [{ x: 0, y: 0 }, { x: -1, y: 0 }, { x: 2, y: 0 }, { x: -1, y: -2 }, { x: 2, y: 1 }],
  '2>1': [{ x: 0, y: 0 }, { x: 1, y: 0 }, { x: -2, y: 0 }, { x: 1, y: 2 }, { x: -2, y: -1 }],
  '2>3': [{ x: 0, y: 0 }, { x: 2, y: 0 }, { x: -1, y: 0 }, { x: 2, y: -1 }, { x: -1, y: 2 }],
  '3>2': [{ x: 0, y: 0 }, { x: -2, y: 0 }, { x: 1, y: 0 }, { x: -2, y: 1 }, { x: 1, y: -2 }],
  '3>0': [{ x: 0, y: 0 }, { x: 1, y: 0 }, { x: -2, y: 0 }, { x: 1, y: 2 }, { x: -2, y: -1 }],
  '0>3': [{ x: 0, y: 0 }, { x: -1, y: 0 }, { x: 2, y: 0 }, { x: -1, y: -2 }, { x: 2, y: 1 }],
};

const O_KICKS: KickTable = {
  '0>1': [{ x: 0, y: 0 }],
  '1>0': [{ x: 0, y: 0 }],
  '1>2': [{ x: 0, y: 0 }],
  '2>1': [{ x: 0, y: 0 }],
  '2>3': [{ x: 0, y: 0 }],
  '3>2': [{ x: 0, y: 0 }],
  '3>0': [{ x: 0, y: 0 }],
  '0>3': [{ x: 0, y: 0 }],
};

function kicksFor(type: PieceType): KickTable {
  if (type === 'I') return I_KICKS;
  if (type === 'O') return O_KICKS;
  return JLSTZ_KICKS;
}

function nextRotation(rotation: RotationState, clockwise: boolean): RotationState {
  const delta = clockwise ? 1 : 3;
  return ((rotation + delta) % 4) as RotationState;
}

export interface RotationResult {
  success: boolean;
  piece: ActivePiece;
  usedKickIndex: number;
}

/** Attempts an SRS rotation, trying each wall-kick offset in order. */
export function tryRotate(board: Board, piece: ActivePiece, clockwise: boolean): RotationResult {
  const from = piece.rotation;
  const to = nextRotation(from, clockwise);
  const table = kicksFor(piece.type);
  const offsets = table[`${from}>${to}`] ?? [{ x: 0, y: 0 }];

  for (let i = 0; i < offsets.length; i++) {
    const offset = offsets[i];
    const candidate: ActivePiece = {
      type: piece.type,
      rotation: to,
      position: { x: piece.position.x + offset.x, y: piece.position.y + offset.y },
    };
    if (board.isValidPosition(candidate)) {
      return { success: true, piece: candidate, usedKickIndex: i };
    }
  }

  return { success: false, piece, usedKickIndex: -1 };
}
