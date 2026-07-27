import type { PieceType } from './types.js';
import { PIECE_TYPES } from './pieces.js';

/**
 * Modern 7-bag randomizer: shuffles a full set of the 7 pieces, deals them
 * out one at a time, then refills with a freshly shuffled bag once empty.
 */
export class RandomBag {
  private queue: PieceType[] = [];

  constructor(private readonly rng: () => number = Math.random) {
    this.refill();
    this.refill();
  }

  private refill(): void {
    const bag = [...PIECE_TYPES];
    for (let i = bag.length - 1; i > 0; i--) {
      const j = Math.floor(this.rng() * (i + 1));
      [bag[i], bag[j]] = [bag[j], bag[i]];
    }
    this.queue.push(...bag);
  }

  next(): PieceType {
    if (this.queue.length <= PIECE_TYPES.length) {
      this.refill();
    }
    const piece = this.queue.shift();
    if (!piece) {
      throw new Error('RandomBag queue unexpectedly empty');
    }
    return piece;
  }

  peek(count: number): PieceType[] {
    while (this.queue.length < count) {
      this.refill();
    }
    return this.queue.slice(0, count);
  }

  reset(): void {
    this.queue = [];
    this.refill();
    this.refill();
  }
}
