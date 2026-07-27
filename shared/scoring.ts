import type { ScoreState } from './types.js';

const LINE_SCORES: Record<number, number> = {
  1: 100,
  2: 300,
  3: 500,
  4: 800,
};

const LINES_PER_LEVEL = 10;
const BACK_TO_BACK_MULTIPLIER = 1.5;
const COMBO_SCORE_PER_LEVEL = 50;

export interface LineClearResult {
  linesCleared: number;
  scoreGained: number;
  leveledUp: boolean;
}

export class ScoreManager {
  private state: ScoreState = { score: 0, level: 1, lines: 0, combo: 0, backToBack: false };

  get snapshot(): ScoreState {
    return { ...this.state };
  }

  reset(): void {
    this.state = { score: 0, level: 1, lines: 0, combo: 0, backToBack: false };
  }

  addSoftDrop(cells: number): void {
    this.state.score += cells;
  }

  addHardDrop(cells: number): void {
    this.state.score += cells * 2;
  }

  /** Applies scoring for a line clear (or resets combo when no lines cleared). */
  applyLineClear(linesCleared: number): LineClearResult {
    if (linesCleared === 0) {
      this.state.combo = 0;
      return { linesCleared: 0, scoreGained: 0, leveledUp: false };
    }

    const isTetris = linesCleared === 4;
    let base = LINE_SCORES[linesCleared] ?? 0;
    base *= this.state.level;

    if (isTetris && this.state.backToBack) {
      base *= BACK_TO_BACK_MULTIPLIER;
    }

    this.state.combo += 1;
    const comboBonus = this.state.combo > 1 ? COMBO_SCORE_PER_LEVEL * (this.state.combo - 1) * this.state.level : 0;

    const scoreGained = Math.round(base + comboBonus);
    this.state.score += scoreGained;
    this.state.lines += linesCleared;
    this.state.backToBack = isTetris ? true : linesCleared > 0 ? false : this.state.backToBack;

    const previousLevel = this.state.level;
    this.state.level = Math.floor(this.state.lines / LINES_PER_LEVEL) + 1;
    const leveledUp = this.state.level > previousLevel;

    return { linesCleared, scoreGained, leveledUp };
  }
}

const GARBAGE_LINES: Record<number, number> = { 1: 0, 2: 1, 3: 2, 4: 4 };

/** Garbage rows sent to opponents for a line clear (versus multiplayer). Mirrors combo/back-to-back state at the moment of the clear. */
export function garbageForClear(linesCleared: number, combo: number, backToBack: boolean): number {
  if (linesCleared === 0) return 0;
  let garbage = GARBAGE_LINES[linesCleared] ?? 0;
  if (linesCleared === 4 && backToBack) garbage += 1;
  if (combo > 1) garbage += Math.floor((combo - 1) / 2);
  return garbage;
}

/** Milliseconds a piece takes to fall one row at the given level (Tetris Guideline formula). */
export function gravityIntervalMs(level: number): number {
  const seconds = Math.pow(0.8 - (level - 1) * 0.007, level - 1);
  return Math.max(50, Math.round(seconds * 1000));
}
