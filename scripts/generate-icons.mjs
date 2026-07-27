// Generates the Chrome extension's toolbar/icons PNGs from the shared
// pixel-art icon design. No external image assets or dependencies.
import { writeFileSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { encodePixelGridPng } from './lib/png-encoder.mjs';
import { ICON_GRID, ICON_COLOR_MAP } from './lib/icon-design.mjs';

const __dirname = dirname(fileURLToPath(import.meta.url));
const outDir = join(__dirname, '..', 'chrome-extension', 'icons');
mkdirSync(outDir, { recursive: true });

for (const size of [16, 32, 48, 128]) {
  const png = encodePixelGridPng(ICON_GRID, ICON_COLOR_MAP, size);
  const path = join(outDir, `icon${size}.png`);
  writeFileSync(path, png);
  console.log(`wrote ${path} (${png.length} bytes)`);
}
