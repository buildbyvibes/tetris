import type {
  ActivePiece,
  GameConfig,
  GamePhase,
  GameSnapshot,
  InputAction,
  LineClearAnimation,
  PieceType,
  SoundEvent,
} from './types.js';
import { DEFAULT_CONFIG } from './types.js';
import { Board } from './board.js';
import { RandomBag } from './random.js';
import { ScoreManager, gravityIntervalMs, garbageForClear } from './scoring.js';
import { spawnPosition } from './pieces.js';
import { canMove, dropDistance, isGrounded } from './collision.js';
import { tryRotate } from './rotation.js';

/** Minimal input contract the engine needs; InputManager satisfies this. */
export interface InputSource {
  isHeld(action: InputAction): boolean;
  consumeEvents(): InputAction[];
}

export interface GameOptions {
  config?: GameConfig;
  rng?: () => number;
  initialHighScore?: number;
  onSound?: (event: SoundEvent) => void;
  onHighScoreChange?: (score: number) => void;
  /** Fired when a line clear generates garbage to send opponents (versus multiplayer). */
  onGarbageSent?: (lines: number) => void;
}

const HORIZONTAL_ACTIONS = ['moveLeft', 'moveRight'] as const;
type HorizontalAction = (typeof HORIZONTAL_ACTIONS)[number];

export class Game {
  readonly config: GameConfig;
  readonly board: Board;

  private randomBag: RandomBag;
  private scoreManager = new ScoreManager();
  private onSound?: (event: SoundEvent) => void;
  private onHighScoreChange?: (score: number) => void;
  private onGarbageSent?: (lines: number) => void;
  private rng: () => number;

  private active: ActivePiece | null = null;
  private holdType: PieceType | null = null;
  private canHold = true;
  private phase: GamePhase = 'playing';
  private highScore: number;
  private pendingGarbage = 0;

  private elapsedMs = 0;
  private gravityTimer = 0;
  private lockTimer = 0;
  private lockResets = 0;
  private lineClearAnim: LineClearAnimation | null = null;
  private dasState: Record<HorizontalAction, { timer: number; repeating: boolean }> = {
    moveLeft: { timer: 0, repeating: false },
    moveRight: { timer: 0, repeating: false },
  };

  constructor(options: GameOptions = {}) {
    this.config = options.config ?? DEFAULT_CONFIG;
    this.board = new Board(this.config);
    this.rng = options.rng ?? Math.random;
    this.randomBag = new RandomBag(options.rng);
    this.highScore = options.initialHighScore ?? 0;
    this.onSound = options.onSound;
    this.onHighScoreChange = options.onHighScoreChange;
    this.onGarbageSent = options.onGarbageSent;
    this.spawnNext();
  }

  restart(): void {
    this.board.reset();
    this.scoreManager.reset();
    this.randomBag.reset();
    this.holdType = null;
    this.canHold = true;
    this.phase = 'playing';
    this.elapsedMs = 0;
    this.gravityTimer = 0;
    this.lockTimer = 0;
    this.lockResets = 0;
    this.lineClearAnim = null;
    this.pendingGarbage = 0;
    this.dasState.moveLeft = { timer: 0, repeating: false };
    this.dasState.moveRight = { timer: 0, repeating: false };
    this.spawnNext();
  }

  setHighScore(score: number): void {
    this.highScore = score;
  }

  /** Queues garbage rows from an opponent's attack (versus multiplayer). Applied just before the next piece spawns. */
  receiveGarbage(lines: number): void {
    if (lines > 0) this.pendingGarbage += lines;
  }

  /** Advances the simulation by dtMs and applies any queued input. Call once per animation frame. */
  update(dtMs: number, input: InputSource): void {
    this.elapsedMs += dtMs;

    for (const action of input.consumeEvents()) {
      if (action === 'restart') {
        this.restart();
        continue;
      }
      if (action === 'pause') {
        if (this.phase === 'playing') this.phase = 'paused';
        else if (this.phase === 'paused') this.phase = 'playing';
        continue;
      }
      if (this.phase !== 'playing') continue;

      switch (action) {
        case 'moveLeft':
          this.moveHorizontal(-1);
          break;
        case 'moveRight':
          this.moveHorizontal(1);
          break;
        case 'softDrop':
          this.softDropStep();
          break;
        case 'rotateCW':
          this.rotatePiece(true);
          break;
        case 'rotateCCW':
          this.rotatePiece(false);
          break;
        case 'hold':
          this.holdPiece();
          break;
        case 'hardDrop':
          this.hardDrop();
          break;
      }
    }

    if (this.phase === 'lineClear') {
      if (this.lineClearAnim && this.elapsedMs - this.lineClearAnim.startedAt >= this.lineClearAnim.durationMs) {
        this.finishLineClear();
      }
      return;
    }

    if (this.phase !== 'playing') return;

    this.updateDas(dtMs, input);
    this.updateGravity(dtMs, input);
  }

  getSnapshot(): GameSnapshot {
    const ghostY = this.active ? this.active.position.y + dropDistance(this.board, this.active) : null;
    return {
      board: this.board.grid.map((row) => [...row]),
      active: this.active ? { ...this.active, position: { ...this.active.position } } : null,
      ghostY,
      hold: this.holdType,
      canHold: this.canHold,
      next: this.randomBag.peek(5),
      score: this.scoreManager.snapshot,
      phase: this.phase,
      lineClear: this.lineClearAnim,
      highScore: this.highScore,
      pendingGarbage: this.pendingGarbage,
    };
  }

  private moveHorizontal(dx: number): boolean {
    if (!this.active) return false;
    if (canMove(this.board, this.active, dx, 0)) {
      this.active = { ...this.active, position: { x: this.active.position.x + dx, y: this.active.position.y } };
      this.onSound?.('move');
      this.onGroundedMoveOrRotate();
      return true;
    }
    return false;
  }

  private rotatePiece(clockwise: boolean): void {
    if (!this.active) return;
    const result = tryRotate(this.board, this.active, clockwise);
    if (result.success) {
      this.active = result.piece;
      this.onSound?.('rotate');
      this.onGroundedMoveOrRotate();
    }
  }

  private onGroundedMoveOrRotate(): void {
    if (!this.active) return;
    if (isGrounded(this.board, this.active) && this.lockResets < this.config.maxLockResets) {
      this.lockTimer = 0;
      this.lockResets++;
    }
  }

  private softDropStep(): void {
    if (!this.active) return;
    if (canMove(this.board, this.active, 0, 1)) {
      this.active = { ...this.active, position: { x: this.active.position.x, y: this.active.position.y + 1 } };
      this.scoreManager.addSoftDrop(1);
      this.gravityTimer = 0;
      this.onGroundedMoveOrRotate();
    }
  }

  private hardDrop(): void {
    if (!this.active) return;
    const distance = dropDistance(this.board, this.active);
    this.active = { ...this.active, position: { x: this.active.position.x, y: this.active.position.y + distance } };
    this.scoreManager.addHardDrop(distance);
    this.onSound?.('drop');
    this.lockPieceNow();
  }

  private holdPiece(): void {
    if (!this.canHold || !this.active) return;
    const currentType = this.active.type;

    if (this.holdType === null) {
      this.holdType = currentType;
      this.spawnFromType(this.randomBag.next());
    } else {
      const swapType = this.holdType;
      this.holdType = currentType;
      this.spawnFromType(swapType);
    }

    this.canHold = false;
    this.onSound?.('hold');
  }

  private updateDas(dtMs: number, input: InputSource): void {
    this.updateDasForDirection('moveLeft', -1, dtMs, input);
    this.updateDasForDirection('moveRight', 1, dtMs, input);
  }

  private updateDasForDirection(action: HorizontalAction, dir: number, dtMs: number, input: InputSource): void {
    const state = this.dasState[action];
    if (!input.isHeld(action)) {
      state.timer = 0;
      state.repeating = false;
      return;
    }
    state.timer += dtMs;
    const threshold = state.repeating ? this.config.arrMs : this.config.dasMs;
    if (state.timer >= threshold) {
      state.timer -= threshold;
      state.repeating = true;
      this.moveHorizontal(dir);
    }
  }

  private updateGravity(dtMs: number, input: InputSource): void {
    if (!this.active) return;
    const softDropHeld = input.isHeld('softDrop');
    const baseInterval = gravityIntervalMs(this.scoreManager.snapshot.level);
    const interval = softDropHeld ? Math.min(baseInterval, 40) : baseInterval;

    const grounded = isGrounded(this.board, this.active);

    if (grounded) {
      this.gravityTimer = 0;
      this.lockTimer += dtMs;
      if (this.lockTimer >= this.config.lockDelayMs || this.lockResets >= this.config.maxLockResets) {
        this.lockPieceNow();
      }
      return;
    }

    this.lockTimer = 0;
    this.lockResets = 0;
    this.gravityTimer += dtMs;
    if (this.gravityTimer >= interval) {
      this.gravityTimer -= interval;
      if (canMove(this.board, this.active, 0, 1)) {
        this.active = { ...this.active, position: { x: this.active.position.x, y: this.active.position.y + 1 } };
        if (softDropHeld) this.scoreManager.addSoftDrop(1);
      }
    }
  }

  private lockPieceNow(): void {
    if (!this.active) return;
    this.board.lockPiece(this.active);
    this.active = null;
    const fullRows = this.board.getFullRows();

    if (fullRows.length > 0) {
      this.phase = 'lineClear';
      this.lineClearAnim = {
        rows: fullRows,
        startedAt: this.elapsedMs,
        durationMs: this.config.lineClearDurationMs,
      };
      this.onSound?.(fullRows.length === 4 ? 'tetris' : 'lineClear');
    } else {
      this.scoreManager.applyLineClear(0);
      this.spawnNext();
    }

    this.gravityTimer = 0;
    this.lockTimer = 0;
    this.lockResets = 0;
  }

  private finishLineClear(): void {
    if (!this.lineClearAnim) return;
    const linesCleared = this.lineClearAnim.rows.length;
    this.board.clearRows(this.lineClearAnim.rows);
    this.scoreManager.applyLineClear(linesCleared);
    this.lineClearAnim = null;
    this.maybeUpdateHighScore();

    const { combo, backToBack } = this.scoreManager.snapshot;
    const garbage = garbageForClear(linesCleared, combo, backToBack);
    if (garbage > 0) this.onGarbageSent?.(garbage);

    this.phase = 'playing';
    this.spawnNext();
  }

  private spawnNext(): void {
    this.applyPendingGarbage();
    this.spawnFromType(this.randomBag.next());
    this.canHold = true;
  }

  private applyPendingGarbage(): void {
    if (this.pendingGarbage <= 0) return;
    const holes = Array.from({ length: this.pendingGarbage }, () => Math.floor(this.rng() * this.config.cols));
    this.board.insertGarbageRows(this.pendingGarbage, holes);
    this.pendingGarbage = 0;
  }

  private spawnFromType(type: PieceType): void {
    const position = spawnPosition(type, this.config.cols);
    this.active = { type, rotation: 0, position };
    this.gravityTimer = 0;
    this.lockTimer = 0;
    this.lockResets = 0;

    if (!this.board.isValidPosition(this.active)) {
      this.phase = 'gameOver';
      this.onSound?.('gameOver');
      this.maybeUpdateHighScore();
    }
  }

  private maybeUpdateHighScore(): void {
    if (this.scoreManager.snapshot.score > this.highScore) {
      this.highScore = this.scoreManager.snapshot.score;
      this.onHighScoreChange?.(this.highScore);
    }
  }
}
