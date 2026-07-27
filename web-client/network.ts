import type { ClientMessage, ServerMessage } from './shared/protocol.js';

/** Thin WebSocket wrapper: JSON in, JSON out, connects to this same page's host. */
export class Network {
  private ws: WebSocket;

  constructor(onMessage: (message: ServerMessage) => void, onOpen: () => void, onClose: () => void) {
    const scheme = location.protocol === 'https:' ? 'wss' : 'ws';
    this.ws = new WebSocket(`${scheme}://${location.host}/ws`);
    this.ws.addEventListener('open', onOpen);
    this.ws.addEventListener('close', onClose);
    this.ws.addEventListener('message', (event) => {
      onMessage(JSON.parse(event.data as string) as ServerMessage);
    });
  }

  send(message: ClientMessage): void {
    if (this.ws.readyState === WebSocket.OPEN) this.ws.send(JSON.stringify(message));
  }
}
