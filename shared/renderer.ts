import type { ActivePiece, Cell, GameConfig, GameSnapshot, PieceType } from './types.js';
import { getCells, pieceGridSize, PIECE_COLORS, GARBAGE_COLOR } from './pieces.js';

function cellColor(cell: Exclude<Cell, null>): string {
  return cell === 'garbage' ? GARBAGE_COLOR : PIECE_COLORS[cell];
}

export interface RendererTheme {
  background: string;
  gridLine: string;
  panelBackground: string;
  panelBorder: string;
  text: string;
  textMuted: string;
  overlayBackground: string;
}

export const DARK_THEME: RendererTheme = {
  background: '#0f1117',
  gridLine: 'rgba(255,255,255,0.06)',
  panelBackground: '#181b24',
  panelBorder: 'rgba(255,255,255,0.12)',
  text: '#f0f2f8',
  textMuted: '#9096a8',
  overlayBackground: 'rgba(6,7,12,0.78)',
};

export const LIGHT_THEME: RendererTheme = {
  background: '#f4f5f8',
  gridLine: 'rgba(20,20,30,0.08)',
  panelBackground: '#ffffff',
  panelBorder: 'rgba(20,20,30,0.12)',
  text: '#181b24',
  textMuted: '#5b6072',
  overlayBackground: 'rgba(244,245,248,0.85)',
};

const SIDEBAR_WIDTH_CELLS = 5.4;

/** Renders a GameSnapshot onto a 2D canvas. Pure rendering — no game logic. */
export class Renderer {
  private cellSize = 24;
  private boardPixelWidth = 0;
  private boardPixelHeight = 0;
  private theme: RendererTheme;

  constructor(
    private ctx: CanvasRenderingContext2D,
    private config: GameConfig,
    theme: RendererTheme = DARK_THEME,
  ) {
    this.theme = theme;
  }

  setTheme(theme: RendererTheme): void {
    this.theme = theme;
  }

  /** Recomputes cell size to fit the given pixel dimensions, preserving aspect ratio. */
  resize(width: number, height: number): void {
    const totalCols = this.config.cols + SIDEBAR_WIDTH_CELLS;
    const cellFromWidth = width / totalCols;
    const cellFromHeight = height / this.config.visibleRows;
    this.cellSize = Math.max(8, Math.floor(Math.min(cellFromWidth, cellFromHeight)));
    this.boardPixelWidth = this.cellSize * this.config.cols;
    this.boardPixelHeight = this.cellSize * this.config.visibleRows;

    const canvas = this.ctx.canvas;
    const dpr = typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1;
    const displayWidth = Math.round(this.cellSize * totalCols);
    const displayHeight = this.boardPixelHeight;
    canvas.width = Math.round(displayWidth * dpr);
    canvas.height = Math.round(displayHeight * dpr);
    canvas.style.width = `${displayWidth}px`;
    canvas.style.height = `${displayHeight}px`;
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  render(snapshot: GameSnapshot): void {
    const { ctx, theme } = this;
    const canvasWidth = this.ctx.canvas.width / (typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1);
    const canvasHeight = this.ctx.canvas.height / (typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1);

    ctx.fillStyle = theme.background;
    ctx.fillRect(0, 0, canvasWidth, canvasHeight);

    this.drawBoardFrame();
    this.drawGrid();
    this.drawLockedCells(snapshot);
    this.drawLineClearFlash(snapshot);

    if (snapshot.active && snapshot.phase === 'playing') {
      if (snapshot.ghostY !== null) {
        this.drawPieceCells(snapshot.active.type, snapshot.active.rotation, snapshot.active.position.x, snapshot.ghostY, true);
      }
      this.drawPieceCells(snapshot.active.type, snapshot.active.rotation, snapshot.active.position.x, snapshot.active.position.y, false);
    }

    this.drawSidebar(snapshot);
    this.drawGarbageWarning(snapshot);

    if (snapshot.phase === 'paused') {
      this.drawOverlay('PAUSED', 'Press P to resume');
    } else if (snapshot.phase === 'gameOver') {
      this.drawOverlay('GAME OVER', `Score ${snapshot.score.score}  •  Press R to restart`);
    }
  }

  private boardOriginX(): number {
    return 0;
  }

  private boardOriginY(): number {
    return 0;
  }

  private drawBoardFrame(): void {
    const { ctx, theme } = this;
    ctx.fillStyle = 'rgba(0,0,0,0.15)';
    ctx.fillRect(this.boardOriginX(), this.boardOriginY(), this.boardPixelWidth, this.boardPixelHeight);
    ctx.strokeStyle = theme.panelBorder;
    ctx.lineWidth = 1;
    ctx.strokeRect(this.boardOriginX() + 0.5, this.boardOriginY() + 0.5, this.boardPixelWidth - 1, this.boardPixelHeight - 1);
  }

  private drawGrid(): void {
    const { ctx, theme, cellSize } = this;
    ctx.strokeStyle = theme.gridLine;
    ctx.lineWidth = 1;
    const ox = this.boardOriginX();
    const oy = this.boardOriginY();

    for (let col = 1; col < this.config.cols; col++) {
      const x = ox + col * cellSize + 0.5;
      ctx.beginPath();
      ctx.moveTo(x, oy);
      ctx.lineTo(x, oy + this.boardPixelHeight);
      ctx.stroke();
    }
    for (let row = 1; row < this.config.visibleRows; row++) {
      const y = oy + row * cellSize + 0.5;
      ctx.beginPath();
      ctx.moveTo(ox, y);
      ctx.lineTo(ox + this.boardPixelWidth, y);
      ctx.stroke();
    }
  }

  private drawLockedCells(snapshot: GameSnapshot): void {
    const bufferRows = this.config.bufferRows;
    for (let y = bufferRows; y < this.config.visibleRows + bufferRows; y++) {
      const row = snapshot.board[y];
      if (!row) continue;
      for (let x = 0; x < row.length; x++) {
        const cell = row[x];
        if (cell) {
          this.drawCell(x, y - bufferRows, cellColor(cell), 1);
        }
      }
    }
  }

  private drawLineClearFlash(snapshot: GameSnapshot): void {
    if (!snapshot.lineClear) return;
    const bufferRows = this.config.bufferRows;
    const { ctx } = this;
    for (const row of snapshot.lineClear.rows) {
      const visibleRow = row - bufferRows;
      if (visibleRow < 0) continue;
      ctx.fillStyle = 'rgba(255,255,255,0.85)';
      ctx.fillRect(this.boardOriginX(), this.boardOriginY() + visibleRow * this.cellSize, this.boardPixelWidth, this.cellSize);
    }
  }

  private drawPieceCells(type: PieceType, rotation: ActivePiece['rotation'], posX: number, posY: number, ghost: boolean): void {
    const cells = getCells(type, rotation);
    const bufferRows = this.config.bufferRows;
    for (const cell of cells) {
      const boardX = posX + cell.x;
      const boardY = posY + cell.y - bufferRows;
      if (boardY < 0) continue;
      this.drawCell(boardX, boardY, cellColor(type), ghost ? 0.25 : 1, ghost);
    }
  }

  private drawCell(x: number, y: number, color: string, alpha: number, outlineOnly = false): void {
    const { ctx, cellSize } = this;
    const px = this.boardOriginX() + x * cellSize;
    const py = this.boardOriginY() + y * cellSize;
    const inset = 1;

    ctx.save();
    ctx.globalAlpha = alpha;
    if (outlineOnly) {
      ctx.strokeStyle = color;
      ctx.lineWidth = 2;
      ctx.strokeRect(px + inset + 1, py + inset + 1, cellSize - inset * 2 - 2, cellSize - inset * 2 - 2);
    } else {
      ctx.fillStyle = color;
      ctx.fillRect(px + inset, py + inset, cellSize - inset * 2, cellSize - inset * 2);
      ctx.fillStyle = 'rgba(255,255,255,0.25)';
      ctx.fillRect(px + inset, py + inset, cellSize - inset * 2, Math.max(2, cellSize * 0.18));
      ctx.fillStyle = 'rgba(0,0,0,0.2)';
      ctx.fillRect(px + inset, py + cellSize - inset - Math.max(2, cellSize * 0.16), cellSize - inset * 2, Math.max(2, cellSize * 0.16));
    }
    ctx.restore();
  }

  /** Thin red bar along the board's left edge showing queued incoming garbage rows (versus multiplayer). */
  private drawGarbageWarning(snapshot: GameSnapshot): void {
    if (snapshot.pendingGarbage <= 0) return;
    const { ctx, cellSize } = this;
    const rows = Math.min(snapshot.pendingGarbage, this.config.visibleRows);
    const width = Math.max(3, cellSize * 0.15);
    const x = this.boardOriginX();
    const y = this.boardOriginY() + this.boardPixelHeight - rows * cellSize;
    ctx.fillStyle = '#e04b4b';
    ctx.fillRect(x, y, width, rows * cellSize);
  }

  private sidebarOriginX(): number {
    return this.boardOriginX() + this.boardPixelWidth + this.cellSize * 0.4;
  }

  private drawSidebar(snapshot: GameSnapshot): void {
    const { ctx, theme, cellSize } = this;
    const x = this.sidebarOriginX();
    const width = SIDEBAR_WIDTH_CELLS * cellSize - cellSize * 0.4;
    let y = 0;

    y = this.drawPanel(x, y, width, cellSize * 3.2, 'HOLD', () => {
      if (snapshot.hold) {
        this.drawMiniPiece(snapshot.hold, x + width / 2, y + cellSize * 3.2 * 0.62, snapshot.canHold ? 1 : 0.35);
      }
    });

    y += cellSize * 0.35;

    const scorePanelHeight = cellSize * 4.6;
    y = this.drawPanel(x, y, width, scorePanelHeight, 'SCORE', () => {
      ctx.fillStyle = theme.text;
      ctx.font = `bold ${Math.round(cellSize * 0.62)}px "Segoe UI", system-ui, sans-serif`;
      ctx.textAlign = 'left';
      ctx.fillText(String(snapshot.score.score), x + cellSize * 0.3, y + cellSize * 1.05);

      ctx.font = `${Math.round(cellSize * 0.4)}px "Segoe UI", system-ui, sans-serif`;
      ctx.fillStyle = theme.textMuted;
      ctx.fillText(`HIGH  ${snapshot.highScore}`, x + cellSize * 0.3, y + cellSize * 1.75);
      ctx.fillText(`LEVEL ${snapshot.score.level}`, x + cellSize * 0.3, y + cellSize * 2.35);
      ctx.fillText(`LINES ${snapshot.score.lines}`, x + cellSize * 0.3, y + cellSize * 2.95);
      if (snapshot.score.combo > 1) {
        ctx.fillStyle = '#ffcc66';
        ctx.fillText(`COMBO x${snapshot.score.combo}`, x + cellSize * 0.3, y + cellSize * 3.55);
      }
    });

    y += cellSize * 0.35;

    const slotHeight = cellSize * 2.1;
    const nextPanelHeight = Math.min(cellSize * 0.9 + slotHeight * snapshot.next.length, this.boardPixelHeight - y);
    this.drawPanel(x, y, width, nextPanelHeight, 'NEXT', () => {
      snapshot.next.forEach((type, index) => {
        this.drawMiniPiece(type, x + width / 2, y + cellSize * 1.0 + index * slotHeight, 1);
      });
    });
  }

  private drawPanel(x: number, y: number, width: number, height: number, label: string, drawContent: () => void): number {
    const { ctx, theme, cellSize } = this;
    ctx.fillStyle = theme.panelBackground;
    ctx.fillRect(x, y, width, height);
    ctx.strokeStyle = theme.panelBorder;
    ctx.lineWidth = 1;
    ctx.strokeRect(x + 0.5, y + 0.5, width - 1, height - 1);

    ctx.fillStyle = theme.textMuted;
    ctx.font = `600 ${Math.round(cellSize * 0.36)}px "Segoe UI", system-ui, sans-serif`;
    ctx.textAlign = 'left';
    ctx.fillText(label, x + cellSize * 0.25, y + cellSize * 0.5);

    drawContent();
    return y + height;
  }

  private drawMiniPiece(type: PieceType, centerX: number, centerY: number, alpha: number): void {
    const { ctx, cellSize } = this;
    const cells = getCells(type, 0);
    const size = pieceGridSize(type);
    const miniCell = cellSize * 0.5;
    const originX = centerX - (size * miniCell) / 2;
    const originY = centerY - (size * miniCell) / 2;

    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = PIECE_COLORS[type];
    for (const cell of cells) {
      ctx.fillRect(originX + cell.x * miniCell + 1, originY + cell.y * miniCell + 1, miniCell - 2, miniCell - 2);
    }
    ctx.restore();
  }

  private drawOverlay(title: string, subtitle: string): void {
    const { ctx, theme, cellSize } = this;
    ctx.fillStyle = theme.overlayBackground;
    ctx.fillRect(this.boardOriginX(), this.boardOriginY(), this.boardPixelWidth, this.boardPixelHeight);

    ctx.textAlign = 'center';
    ctx.fillStyle = theme.text;
    ctx.font = `bold ${Math.round(cellSize * 0.85)}px "Segoe UI", system-ui, sans-serif`;
    ctx.fillText(title, this.boardOriginX() + this.boardPixelWidth / 2, this.boardOriginY() + this.boardPixelHeight / 2 - cellSize * 0.3);

    ctx.font = `${Math.round(cellSize * 0.42)}px "Segoe UI", system-ui, sans-serif`;
    ctx.fillStyle = theme.textMuted;
    ctx.fillText(subtitle, this.boardOriginX() + this.boardPixelWidth / 2, this.boardOriginY() + this.boardPixelHeight / 2 + cellSize * 0.5);
  }
}
