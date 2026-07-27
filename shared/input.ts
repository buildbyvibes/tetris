import type { InputAction } from './types.js';

const HELD_ACTIONS: ReadonlySet<InputAction> = new Set(['moveLeft', 'moveRight', 'softDrop']);

const DEFAULT_KEY_MAP: Record<string, InputAction> = {
  ArrowLeft: 'moveLeft',
  ArrowRight: 'moveRight',
  ArrowDown: 'softDrop',
  Space: 'hardDrop',
  ArrowUp: 'rotateCW',
  KeyZ: 'rotateCCW',
  KeyC: 'hold',
  ShiftLeft: 'hold',
  KeyP: 'pause',
  KeyR: 'restart',
};

/**
 * Captures keyboard input and exposes it in two forms: a "held" set for
 * continuous actions (movement/soft drop, whose repeat timing the game loop
 * owns) and a discrete one-shot event queue for everything else.
 */
export class InputManager {
  private held = new Set<InputAction>();
  private queue: InputAction[] = [];
  private readonly keyMap: Record<string, InputAction>;
  private readonly onKeyDown = (event: KeyboardEvent): void => {
    const action = this.keyMap[event.code];
    if (!action) return;
    event.preventDefault();

    if (HELD_ACTIONS.has(action)) {
      if (!this.held.has(action)) {
        this.held.add(action);
        this.queue.push(action);
      }
      return;
    }

    if (!event.repeat) {
      this.queue.push(action);
    }
  };

  private readonly onKeyUp = (event: KeyboardEvent): void => {
    const action = this.keyMap[event.code];
    if (!action) return;
    if (HELD_ACTIONS.has(action)) {
      this.held.delete(action);
    }
  };

  constructor(private readonly target: Document | HTMLElement = document, keyMap: Record<string, InputAction> = DEFAULT_KEY_MAP) {
    this.keyMap = keyMap;
    this.target.addEventListener('keydown', this.onKeyDown as EventListener);
    this.target.addEventListener('keyup', this.onKeyUp as EventListener);
  }

  isHeld(action: InputAction): boolean {
    return this.held.has(action);
  }

  /** Drains and returns all discrete (one-shot) actions queued since the last call. */
  consumeEvents(): InputAction[] {
    const events = this.queue;
    this.queue = [];
    return events;
  }

  /** Clears all held/queued state, e.g. when the window loses focus. */
  reset(): void {
    this.held.clear();
    this.queue = [];
  }

  dispose(): void {
    this.target.removeEventListener('keydown', this.onKeyDown as EventListener);
    this.target.removeEventListener('keyup', this.onKeyUp as EventListener);
    this.reset();
  }
}
