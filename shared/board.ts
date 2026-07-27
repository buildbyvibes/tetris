import type { ActivePiece, Cell, GameConfig } from './types.js';
import { getCells } from './pieces.js';

export class Board {
  readonly cols: number;
  readonly totalRows: number;
  grid: Cell[][];

  constructor(config: GameConfig) {
    this.cols = config.cols;
    this.totalRows = config.visibleRows + config.bufferRows;
    this.grid = Board.emptyGrid(this.totalRows, this.cols);
  }

  private static emptyGrid(rows: number, cols: number): Cell[][] {
    return Array.from({ length: rows }, () => new Array<Cell>(cols).fill(null));
  }

  reset(): void {
    this.grid = Board.emptyGrid(this.totalRows, this.cols);
  }

  isInsideBounds(x: number, y: number): boolean {
    return x >= 0 && x < this.cols && y < this.totalRows;
  }

  isCellEmpty(x: number, y: number): boolean {
    if (y < 0) return true;
    return this.grid[y]?.[x] === null;
  }

  /** Returns true if the piece (at its current rotation/position) fits without collision. */
  isValidPosition(piece: ActivePiece): boolean {
    const cells = getCells(piece.type, piece.rotation);
    for (const cell of cells) {
      const x = piece.position.x + cell.x;
      const y = piece.position.y + cell.y;
      if (!this.isInsideBounds(x, y)) return false;
      if (y >= 0 && !this.isCellEmpty(x, y)) return false;
    }
    return true;
  }

  lockPiece(piece: ActivePiece): void {
    const cells = getCells(piece.type, piece.rotation);
    for (const cell of cells) {
      const x = piece.position.x + cell.x;
      const y = piece.position.y + cell.y;
      if (y >= 0 && y < this.totalRows) {
        this.grid[y][x] = piece.type;
      }
    }
  }

  /** Returns the row indices (top-to-bottom) that are completely filled. */
  getFullRows(): number[] {
    const rows: number[] = [];
    for (let y = 0; y < this.totalRows; y++) {
      if (this.grid[y].every((cell) => cell !== null)) {
        rows.push(y);
      }
    }
    return rows;
  }

  /** Removes the given rows and shifts everything above them down. */
  clearRows(rows: number[]): void {
    const rowSet = new Set(rows);
    const remaining = this.grid.filter((_, index) => !rowSet.has(index));
    const cleared = Board.emptyGrid(rows.length, this.cols);
    this.grid = [...cleared, ...remaining];
  }

  /**
   * Inserts `count` garbage rows at the bottom (each with a single random
   * hole column) and drops the same number of rows off the top. Any locked
   * cells pushed off the top are simply discarded — the next spawn's
   * isValidPosition check naturally detects the resulting top-out.
   */
  insertGarbageRows(count: number, holeColumns: number[]): void {
    if (count <= 0) return;
    const newRows: Cell[][] = Array.from({ length: count }, (_, i) => {
      const row = new Array<Cell>(this.cols).fill('garbage');
      row[holeColumns[i % holeColumns.length]] = null;
      return row;
    });
    this.grid = [...this.grid.slice(count), ...newRows];
  }
}
