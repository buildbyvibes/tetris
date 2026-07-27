import { randomUUID } from 'node:crypto';
import type { WebSocket } from 'ws';
import type { ClientMessage, PlayerInfo, ServerMessage } from './shared/protocol.js';
import { MAX_PLAYERS, MIN_PLAYERS_TO_START } from './shared/protocol.js';

const COLORS = ['#ff5c5c', '#5cc8ff', '#ffd75c', '#7cfc8a'];

interface Player {
  id: string;
  name: string;
  color: string;
  alive: boolean;
  ws: WebSocket;
}

function send(ws: WebSocket, message: ServerMessage): void {
  if (ws.readyState === ws.OPEN) ws.send(JSON.stringify(message));
}

/**
 * A single LAN room: up to MAX_PLAYERS players, one versus match at a time.
 * Clients simulate their own board locally and only relay lightweight state
 * snapshots and garbage-line attacks through here.
 */
export class Room {
  private players = new Map<WebSocket, Player>();
  private started = false;

  handleMessage(ws: WebSocket, message: ClientMessage): void {
    if (message.type === 'join') {
      this.join(ws, message.name);
      return;
    }

    const player = this.players.get(ws);
    if (!player) return;

    switch (message.type) {
      case 'start':
        this.start();
        break;
      case 'state':
        this.broadcast({ type: 'opponentState', playerId: player.id, snapshot: message.snapshot }, ws);
        break;
      case 'attack': {
        const target = this.pickAttackTarget(player);
        if (target) send(target.ws, { type: 'attacked', lines: message.lines, fromPlayerId: player.id });
        break;
      }
      case 'dead':
        this.markDead(player);
        break;
    }
  }

  leave(ws: WebSocket): void {
    const player = this.players.get(ws);
    if (!player) return;
    this.players.delete(ws);
    if (this.started && player.alive) {
      player.alive = false;
      this.checkMatchOver();
    }
    this.broadcast({ type: 'players', players: this.roster() });
    if (this.players.size === 0) this.started = false;
  }

  private join(ws: WebSocket, name: string): void {
    if (this.players.size >= MAX_PLAYERS) {
      send(ws, { type: 'error', message: 'Room is full (4 players max).' });
      return;
    }
    if (this.started) {
      send(ws, { type: 'error', message: 'A match is already in progress — wait for it to finish.' });
      return;
    }

    const color = COLORS[this.players.size] ?? '#ffffff';
    const player: Player = { id: randomUUID(), name: name.trim().slice(0, 16) || 'Player', color, alive: true, ws };
    this.players.set(ws, player);
    send(ws, { type: 'welcome', playerId: player.id, players: this.roster() });
    this.broadcast({ type: 'players', players: this.roster() }, ws);
  }

  private start(): void {
    if (this.started || this.players.size < MIN_PLAYERS_TO_START) return;
    this.started = true;
    for (const player of this.players.values()) player.alive = true;
    this.broadcast({ type: 'players', players: this.roster() });
    this.broadcast({ type: 'started' });
  }

  private pickAttackTarget(sender: Player): Player | null {
    const opponents = [...this.players.values()].filter((p) => p !== sender && p.alive);
    if (opponents.length === 0) return null;
    return opponents[Math.floor(Math.random() * opponents.length)];
  }

  private markDead(player: Player): void {
    if (!player.alive) return;
    player.alive = false;
    this.broadcast({ type: 'playerDead', playerId: player.id });
    this.checkMatchOver();
  }

  private checkMatchOver(): void {
    if (!this.started) return;
    const alive = [...this.players.values()].filter((p) => p.alive);
    if (alive.length <= 1) {
      this.started = false;
      const winner = alive[0] ?? null;
      this.broadcast({ type: 'matchOver', winnerId: winner?.id ?? null, winnerName: winner?.name ?? null });
    }
  }

  private roster(): PlayerInfo[] {
    return [...this.players.values()].map((p) => ({ id: p.id, name: p.name, color: p.color, alive: p.alive }));
  }

  private broadcast(message: ServerMessage, exclude?: WebSocket): void {
    for (const player of this.players.values()) {
      if (player.ws !== exclude) send(player.ws, message);
    }
  }
}
