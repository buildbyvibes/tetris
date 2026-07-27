// Watches all three TypeScript projects concurrently. The shared engine is
// compiled independently, then re-vendored into each extension's folder
// whenever its output changes, so chrome-extension/ and
// vscode-extension/webview/ always see a fresh copy without a bundler.
import { spawn } from 'node:child_process';
import { watch } from 'node:fs';
import { execSync } from 'node:child_process';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = dirname(dirname(fileURLToPath(import.meta.url)));

function run(label, args) {
  const child = spawn('npx', ['tsc', ...args], { cwd: root, stdio: 'inherit', shell: process.platform === 'win32' });
  child.on('exit', (code) => {
    if (code !== 0 && code !== null) console.error(`[${label}] exited with code ${code}`);
  });
  return child;
}

console.log('Running initial build...');
execSync('npm run build', { cwd: root, stdio: 'inherit' });

let copyTimer = null;
function debouncedCopyShared() {
  clearTimeout(copyTimer);
  copyTimer = setTimeout(() => {
    try {
      execSync('node scripts/copy-shared.mjs', { cwd: root, stdio: 'inherit' });
    } catch {
      // tsc may be mid-write; the next change event will retry.
    }
  }, 150);
}

watch(join(root, 'shared'), { recursive: false }, (_event, filename) => {
  if (filename && (filename.endsWith('.js') || filename.endsWith('.d.ts'))) {
    debouncedCopyShared();
  }
});

console.log('Watching shared/, chrome-extension/, vscode-extension/ for changes...');
run('shared', ['-p', 'shared', '--watch', '--preserveWatchOutput']);
run('chrome', ['-p', 'chrome-extension', '--watch', '--preserveWatchOutput']);
run('vscode-ext', ['-p', 'vscode-extension', '--watch', '--preserveWatchOutput']);
run('vscode-webview', ['-p', 'vscode-extension/webview', '--watch', '--preserveWatchOutput']);
