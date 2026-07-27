// Generates the VS Code Marketplace listing icon (PNG — the Marketplace does
// not accept SVG for this field) from the shared pixel-art icon design.
import { writeFileSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { encodePixelGridPng } from './lib/png-encoder.mjs';
import { ICON_GRID, ICON_COLOR_MAP } from './lib/icon-design.mjs';

const __dirname = dirname(fileURLToPath(import.meta.url));
const outDir = join(__dirname, '..', 'vscode-extension', 'media');
mkdirSync(outDir, { recursive: true });

const png = encodePixelGridPng(ICON_GRID, ICON_COLOR_MAP, 128);
const path = join(outDir, 'icon.png');
writeFileSync(path, png);
console.log(`wrote ${path} (${png.length} bytes)`);
