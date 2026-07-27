// Packages the VS Code extension into a .vsix using @vscode/vsce. Requires
// the project to have been built first (npm run build:vscode).
import { execSync } from 'node:child_process';
import { mkdirSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = dirname(dirname(fileURLToPath(import.meta.url)));
const extensionDir = join(root, 'vscode-extension');
const outDir = join(root, 'dist-packages');
const vsixPath = join(outDir, 'tetris-vscode-extension.vsix');

if (!existsSync(join(extensionDir, 'out', 'extension.js'))) {
  console.error('vscode-extension/out/extension.js not found — run "npm run build:vscode" first.');
  process.exit(1);
}

mkdirSync(outDir, { recursive: true });

const vsceBin = join(root, 'node_modules', '.bin', process.platform === 'win32' ? 'vsce.cmd' : 'vsce');
const vsce = existsSync(vsceBin) ? vsceBin : 'npx vsce';

execSync(`${vsce} package --no-dependencies -o "${vsixPath}"`, { cwd: extensionDir, stdio: 'inherit' });
console.log(`\nPackaged: ${vsixPath}`);
