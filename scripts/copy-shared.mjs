// Copies the compiled shared engine (.js + .d.ts, no .ts sources) into each
// host's own folder. Chrome extensions and installed VS Code extensions can
// only load files that live inside their own package root, and TypeScript's
// rootDir check rejects a plain '../shared' import reaching outside a
// project's own folder (web-client/ and server/ hit this too) — so the
// compiled engine has to be physically vendored into each target.
import { mkdirSync, readdirSync, copyFileSync, rmSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = dirname(dirname(fileURLToPath(import.meta.url)));
const sharedSrc = join(root, 'shared');

const targets = [
  join(root, 'chrome-extension', 'shared'),
  join(root, 'vscode-extension', 'webview', 'shared'),
  join(root, 'web-client', 'shared'),
  join(root, 'server', 'shared'),
];

function isCompiledOutput(filename) {
  return filename.endsWith('.js') || filename.endsWith('.d.ts');
}

for (const target of targets) {
  rmSync(target, { recursive: true, force: true });
  mkdirSync(target, { recursive: true });

  for (const entry of readdirSync(sharedSrc)) {
    if (!isCompiledOutput(entry)) continue;
    copyFileSync(join(sharedSrc, entry), join(target, entry));
  }

  console.log(`copied shared engine -> ${target}`);
}
