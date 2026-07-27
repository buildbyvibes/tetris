import { Game } from './shared/engine.js';
import { Renderer, DARK_THEME } from './shared/renderer.js';
import { InputManager } from './shared/input.js';
import { AudioManager } from './shared/audio.js';
import { DEFAULT_CONFIG } from './shared/types.js';
import { PIECE_COLORS, GARBAGE_COLOR } from './shared/pieces.js';
import type { Cell } from './shared/types.js';
import type { OpponentSnapshot, PlayerInfo, ServerMessage } from './shared/protocol.js';
import { Network } from './network.js';

const STATE_SEND_INTERVAL_MS = 150;

interface OpponentView {
  info: PlayerInfo;
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
  latest: OpponentSnapshot | null;
}

function byId<T extends HTMLElement>(id: string): T {
  return document.getElementById(id) as T;
}

function show(screenId: string): void {
  for (const screen of document.querySelectorAll<HTMLElement>('.screen')) {
    screen.hidden = screen.id !== screenId;
  }
}

function escapeHtml(text: string): string {
  const div = document.createElement('div');
  div.textContent = text;
  return div.innerHTML;
}

function cellColor(cell: Exclude<Cell, null>): string {
  return cell === 'garbage' ? GARBAGE_COLOR : PIECE_COLORS[cell];
}

function main(): void {
  const joinForm = byId<HTMLFormElement>('join-form');
  const nameInput = byId<HTMLInputElement>('name-input');
  const joinError = byId<HTMLParagraphElement>('join-error');
  const lobbyBanner = byId<HTMLParagraphElement>('lobby-banner');
  const playerList = byId<HTMLUListElement>('player-list');
  const startBtn = byId<HTMLButtonElement>('start-btn');
  const selfPanel = byId<HTMLDivElement>('self-panel');
  const selfCanvas = byId<HTMLCanvasElement>('self-canvas');
  const opponentsPanel = byId<HTMLDivElement>('opponents-panel');

  const selfCtxOrNull = selfCanvas.getContext('2d');
  if (!selfCtxOrNull) throw new Error('Canvas 2D context unavailable');
  const selfCtx: CanvasRenderingContext2D = selfCtxOrNull;

  const audio = new AudioManager();

  let myId = '';
  let roster: PlayerInfo[] = [];
  const opponents = new Map<string, OpponentView>();

  let game: Game | null = null;
  let renderer: Renderer | null = null;
  let input: InputManager | null = null;
  let rafHandle = 0;
  let lastTime = 0;
  let stateSendTimer = 0;
  let reportedDead = false;
  let resizeObserver: ResizeObserver | null = null;

  const network = new Network(onMessage, onOpen, onClose);

  function onOpen(): void {
    joinError.hidden = true;
  }

  function onClose(): void {
    joinError.hidden = false;
    joinError.textContent = 'Disconnected from server — reload the page to reconnect.';
  }

  joinForm.addEventListener('submit', (event) => {
    event.preventDefault();
    const name = nameInput.value.trim();
    if (!name) return;
    network.send({ type: 'join', name });
  });

  startBtn.addEventListener('click', () => {
    network.send({ type: 'start' });
  });

  function renderRoster(): void {
    playerList.innerHTML = '';
    for (const player of roster) {
      const li = document.createElement('li');
      const you = player.id === myId ? ' (you)' : '';
      li.innerHTML = `<span class="swatch" style="background:${player.color}"></span>${escapeHtml(player.name)}${you}`;
      playerList.appendChild(li);
    }
    startBtn.disabled = roster.length < 2;
    lobbyBanner.textContent = `${roster.length}/4 players in room`;
  }

  function setupOpponentPanels(): void {
    opponentsPanel.innerHTML = '';
    opponents.clear();
    for (const player of roster) {
      if (player.id === myId) continue;
      const wrapper = document.createElement('div');
      wrapper.className = 'opponent';

      const label = document.createElement('div');
      label.className = 'opponent-name';
      label.style.color = player.color;
      label.textContent = player.name;

      const canvas = document.createElement('canvas');
      canvas.width = 150;
      canvas.height = 300;

      wrapper.appendChild(label);
      wrapper.appendChild(canvas);
      opponentsPanel.appendChild(wrapper);

      const ctx = canvas.getContext('2d');
      if (!ctx) continue;
      opponents.set(player.id, { info: player, canvas, ctx, latest: null });
    }
  }

  function drawOpponent(opp: OpponentView): void {
    const { ctx, canvas, latest } = opp;
    ctx.fillStyle = '#0f1117';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    if (!latest) return;

    const { cols, bufferRows, visibleRows } = DEFAULT_CONFIG;
    const cell = Math.min(canvas.width / cols, canvas.height / visibleRows);
    const offsetX = (canvas.width - cell * cols) / 2;

    for (let y = bufferRows; y < bufferRows + visibleRows; y++) {
      const row = latest.board[y];
      if (!row) continue;
      for (let x = 0; x < row.length; x++) {
        const value = row[x];
        if (!value) continue;
        ctx.fillStyle = cellColor(value);
        ctx.fillRect(offsetX + x * cell, (y - bufferRows) * cell, Math.max(1, cell - 1), Math.max(1, cell - 1));
      }
    }

    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.font = '11px "Segoe UI", system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(`${latest.score}`, 4, canvas.height - 6);

    if (latest.phase === 'gameOver') {
      ctx.fillStyle = 'rgba(6,7,12,0.75)';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.fillStyle = '#f0f2f8';
      ctx.textAlign = 'center';
      ctx.font = 'bold 14px "Segoe UI", system-ui, sans-serif';
      ctx.fillText('OUT', canvas.width / 2, canvas.height / 2);
    }
  }

  function startGame(): void {
    show('screen-game');
    setupOpponentPanels();
    reportedDead = false;
    stateSendTimer = 0;

    input = new InputManager(document);
    game = new Game({
      onSound: (event) => audio.play(event),
      onGarbageSent: (lines) => network.send({ type: 'attack', lines }),
    });
    renderer = new Renderer(selfCtx, DEFAULT_CONFIG, DARK_THEME);

    const resize = (): void => {
      const rect = selfPanel.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) renderer?.resize(rect.width, rect.height);
    };
    resize();
    resizeObserver?.disconnect();
    resizeObserver = new ResizeObserver(resize);
    resizeObserver.observe(selfPanel);

    selfCanvas.addEventListener('click', () => selfCanvas.focus());
    selfCanvas.focus();

    lastTime = performance.now();
    cancelAnimationFrame(rafHandle);
    const frame = (now: number): void => {
      const dt = Math.min(now - lastTime, 100);
      lastTime = now;

      game!.update(dt, input!);
      const snapshot = game!.getSnapshot();
      renderer!.render(snapshot);

      stateSendTimer += dt;
      if (stateSendTimer >= STATE_SEND_INTERVAL_MS) {
        stateSendTimer = 0;
        network.send({
          type: 'state',
          snapshot: {
            board: snapshot.board,
            score: snapshot.score.score,
            lines: snapshot.score.lines,
            phase: snapshot.phase,
            pendingGarbage: snapshot.pendingGarbage,
          },
        });
      }

      if (snapshot.phase === 'gameOver' && !reportedDead) {
        reportedDead = true;
        network.send({ type: 'dead' });
      }

      for (const opp of opponents.values()) drawOpponent(opp);

      rafHandle = requestAnimationFrame(frame);
    };
    rafHandle = requestAnimationFrame(frame);
  }

  function endGame(winnerId: string | null, winnerName: string | null): void {
    cancelAnimationFrame(rafHandle);
    resizeObserver?.disconnect();
    resizeObserver = null;
    input?.dispose();
    input = null;
    game = null;
    renderer = null;

    show('screen-lobby');
    renderRoster();
    if (winnerId && winnerId === myId) {
      lobbyBanner.textContent = 'You won! Start another match?';
    } else if (winnerName) {
      lobbyBanner.textContent = `${winnerName} won. Start another match?`;
    } else {
      lobbyBanner.textContent = 'Match ended. Start another?';
    }
  }

  function onMessage(message: ServerMessage): void {
    switch (message.type) {
      case 'welcome':
        myId = message.playerId;
        roster = message.players;
        show('screen-lobby');
        renderRoster();
        break;
      case 'players':
        roster = message.players;
        renderRoster();
        break;
      case 'started':
        startGame();
        break;
      case 'opponentState': {
        const opp = opponents.get(message.playerId);
        if (opp) opp.latest = message.snapshot;
        break;
      }
      case 'attacked':
        game?.receiveGarbage(message.lines);
        break;
      case 'playerDead': {
        const opp = opponents.get(message.playerId);
        if (opp?.latest) opp.latest = { ...opp.latest, phase: 'gameOver' };
        break;
      }
      case 'matchOver':
        endGame(message.winnerId, message.winnerName);
        break;
      case 'error':
        joinError.hidden = false;
        joinError.textContent = message.message;
        break;
    }
  }

  window.addEventListener('pagehide', () => {
    cancelAnimationFrame(rafHandle);
    input?.dispose();
    audio.dispose();
  });
}

main();
