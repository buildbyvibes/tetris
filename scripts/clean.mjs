// Removes all generated build output (compiled JS/declarations/tsbuildinfo,
// the VS Code `out/` folder, and packaged artifacts) so the tree matches a
// fresh checkout.
import { rmSync, readdirSync, statSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = dirname(dirname(fileURLToPath(import.meta.url)));

const GENERATED_EXTENSIONS = new Set(['.js', '.js.map', '.d.ts', '.d.ts.map', '.tsbuildinfo']);
const SKIP_DIRS = new Set(['node_modules', '.git', 'dist-packages', 'out']);

function hasGeneratedExtension(filename) {
  for (const ext of GENERATED_EXTENSIONS) {
    if (filename.endsWith(ext)) return true;
  }
  return false;
}

function walk(dir) {
  for (const entry of readdirSync(dir)) {
    if (SKIP_DIRS.has(entry)) continue;
    const full = join(dir, entry);
    const stats = statSync(full);
    if (stats.isDirectory()) {
      walk(full);
    } else if (hasGeneratedExtension(entry)) {
      rmSync(full, { force: true });
      console.log(`removed ${full}`);
    }
  }
}

walk(root);
rmSync(join(root, 'vscode-extension', 'out'), { recursive: true, force: true });
rmSync(join(root, 'dist-packages'), { recursive: true, force: true });
console.log('clean complete');
