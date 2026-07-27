import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { networkInterfaces } from 'node:os';
import { dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { WebSocketServer, type WebSocket } from 'ws';
import { Room } from './room.js';
import type { ClientMessage } from './shared/protocol.js';

const root = dirname(fileURLToPath(import.meta.url));
const webClientDir = join(root, '..', 'web-client');
const PORT = Number(process.env.PORT) || 7777;

const MIME_TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.map': 'application/json; charset=utf-8',
};

async function handleRequest(req: IncomingMessage, res: ServerResponse): Promise<void> {
  const urlPath = (req.url ?? '/').split('?')[0];
  const relativePath = urlPath === '/' ? '/index.html' : urlPath;
  const filePath = normalize(join(webClientDir, relativePath));

  if (!filePath.startsWith(webClientDir)) {
    res.writeHead(403);
    res.end('Forbidden');
    return;
  }

  try {
    const data = await readFile(filePath);
    res.writeHead(200, { 'Content-Type': MIME_TYPES[extname(filePath)] ?? 'application/octet-stream' });
    res.end(data);
  } catch {
    res.writeHead(404);
    res.end('Not found');
  }
}

const server = createServer((req, res) => void handleRequest(req, res));
const wss = new WebSocketServer({ server, path: '/ws' });
const room = new Room();

wss.on('connection', (ws: WebSocket) => {
  ws.on('message', (data) => {
    let message: ClientMessage;
    try {
      message = JSON.parse(data.toString());
    } catch {
      return;
    }
    room.handleMessage(ws, message);
  });
  ws.on('close', () => room.leave(ws));
});

function lanAddresses(): string[] {
  const addresses: string[] = [];
  for (const iface of Object.values(networkInterfaces())) {
    for (const addr of iface ?? []) {
      if (addr.family === 'IPv4' && !addr.internal) addresses.push(addr.address);
    }
  }
  return addresses;
}

server.listen(PORT, () => {
  console.log(`\nTetris LAN server listening on port ${PORT}.\n`);
  console.log('Share one of these with the other players on your LAN (up to 4 total):\n');
  for (const address of lanAddresses()) {
    console.log(`  http://${address}:${PORT}`);
  }
  console.log(`\n  http://localhost:${PORT}  (this machine only)\n`);
});
