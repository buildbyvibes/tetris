import { Game } from './shared/engine.js';
import { Renderer, DARK_THEME, LIGHT_THEME } from './shared/renderer.js';
import { InputManager } from './shared/input.js';
import { AudioManager } from './shared/audio.js';
import { DEFAULT_CONFIG } from './shared/types.js';

interface VsCodeApi {
  postMessage(message: unknown): void;
  getState(): unknown;
  setState(state: unknown): void;
}

declare function acquireVsCodeApi(): VsCodeApi;

function requestHighScore(vscodeApi: VsCodeApi): Promise<number> {
  return new Promise((resolve) => {
    const handler = (event: MessageEvent): void => {
      const message = event.data as { type?: string; score?: number };
      if (message?.type === 'highScore') {
        window.removeEventListener('message', handler);
        resolve(typeof message.score === 'number' ? message.score : 0);
      }
    };
    window.addEventListener('message', handler);
    vscodeApi.postMessage({ type: 'getHighScore' });
  });
}

function currentTheme() {
  return document.body.classList.contains('vscode-light') || document.body.classList.contains('vscode-high-contrast-light')
    ? LIGHT_THEME
    : DARK_THEME;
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
  const vscodeApi = acquireVsCodeApi();
  const app = document.getElementById('app') as HTMLElement;
  const header = document.getElementById('app-header') as HTMLElement;
  const footer = document.getElementById('app-footer') as HTMLElement;
  const canvas = document.getElementById('game-canvas') as HTMLCanvasElement;
  const muteBtn = document.getElementById('mute-btn') as HTMLButtonElement;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D context unavailable');

  const audio = new AudioManager();
  const initialHighScore = await requestHighScore(vscodeApi);

  const input = new InputManager(document);
  const game = new Game({
    initialHighScore,
    onSound: (event) => audio.play(event),
    onHighScoreChange: (score) => vscodeApi.postMessage({ type: 'setHighScore', score }),
  });
  const renderer = new Renderer(ctx, DEFAULT_CONFIG, currentTheme());

  const resize = (): void => {
    const { width, height } = computeAvailableSize(app, header, footer);
    if (width > 0 && height > 0) renderer.resize(width, height);
  };
  resize();
  new ResizeObserver(resize).observe(app);

  new MutationObserver(() => renderer.setTheme(currentTheme())).observe(document.body, {
    attributes: true,
    attributeFilter: ['class'],
  });

  let muted = false;
  muteBtn.addEventListener('click', () => {
    muted = !muted;
    audio.setMuted(muted);
    muteBtn.textContent = muted ? 'Sound: Off' : 'Sound: On';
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
