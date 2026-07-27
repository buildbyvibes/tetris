import { Game } from './shared/engine.js';
import { Renderer, DARK_THEME } from './shared/renderer.js';
import { InputManager } from './shared/input.js';
import { AudioManager } from './shared/audio.js';
import { DEFAULT_CONFIG } from './shared/types.js';

const HIGH_SCORE_KEY = 'tetris-high-score';

function loadHighScore(): Promise<number> {
  return new Promise((resolve) => {
    chrome.storage.local.get([HIGH_SCORE_KEY], (result) => {
      const value = result[HIGH_SCORE_KEY];
      resolve(typeof value === 'number' ? value : 0);
    });
  });
}

function saveHighScore(score: number): void {
  void chrome.storage.local.set({ [HIGH_SCORE_KEY]: score });
}

function computeAvailableSize(app: HTMLElement, header: HTMLElement, footer: HTMLElement): { width: number; height: number } {
  const appRect = app.getBoundingClientRect();
  const headerRect = header.getBoundingClientRect();
  const footerRect = footer.getBoundingClientRect();
  const styles = getComputedStyle(app);
  const gap = parseFloat(styles.rowGap || styles.gap || '0');
  const paddingX = parseFloat(styles.paddingLeft || '0') + parseFloat(styles.paddingRight || '0');
  const paddingY = parseFloat(styles.paddingTop || '0') + parseFloat(styles.paddingBottom || '0');
  return {
    width: appRect.width - paddingX,
    height: appRect.height - paddingY - headerRect.height - footerRect.height - gap * 2,
  };
}

async function main(): Promise<void> {
  const app = document.getElementById('app') as HTMLElement;
  const header = document.getElementById('app-header') as HTMLElement;
  const footer = document.getElementById('app-footer') as HTMLElement;
  const canvas = document.getElementById('game-canvas') as HTMLCanvasElement;
  const muteBtn = document.getElementById('mute-btn') as HTMLButtonElement;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D context unavailable');

  const audio = new AudioManager();
  const initialHighScore = await loadHighScore();

  const input = new InputManager(document);
  const game = new Game({
    initialHighScore,
    onSound: (event) => audio.play(event),
    onHighScoreChange: (score) => saveHighScore(score),
  });
  const renderer = new Renderer(ctx, DEFAULT_CONFIG, DARK_THEME);

  const resize = (): void => {
    const { width, height } = computeAvailableSize(app, header, footer);
    if (width > 0 && height > 0) renderer.resize(width, height);
  };
  resize();
  new ResizeObserver(resize).observe(app);

  let muted = false;
  muteBtn.addEventListener('click', () => {
    muted = !muted;
    audio.setMuted(muted);
    muteBtn.textContent = muted ? '🔇' : '🔊';
  });

  canvas.addEventListener('click', () => canvas.focus());
  canvas.focus();

  let lastTime = performance.now();
  let rafHandle = 0;
  const frame = (now: number): void => {
    const dt = Math.min(now - lastTime, 100);
    lastTime = now;
    game.update(dt, input);
    renderer.render(game.getSnapshot());
    rafHandle = requestAnimationFrame(frame);
  };
  rafHandle = requestAnimationFrame(frame);

  window.addEventListener('pagehide', () => {
    cancelAnimationFrame(rafHandle);
    input.dispose();
    audio.dispose();
  });
}

void main();
