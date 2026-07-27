// Launches a VS Code Extension Development Host with this extension loaded,
// via the `code` CLI. Falls back to printing manual instructions if the CLI
// isn't on PATH (VS Code: Command Palette -> "Shell Command: Install 'code' command in PATH").
import { spawn } from 'node:child_process';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = dirname(dirname(fileURLToPath(import.meta.url)));
const extensionPath = join(root, 'vscode-extension');

const child = spawn('code', [`--extensionDevelopmentPath=${extensionPath}`], {
  stdio: 'inherit',
  shell: process.platform === 'win32',
});

child.on('error', () => {
  console.log('Could not find the "code" CLI on PATH.');
  console.log('In VS Code, run "Shell Command: Install \'code\' command in PATH" from the Command Palette, then re-run `npm run vscode`.');
  console.log('\nOr launch manually:');
  console.log('  1. Open this repository in VS Code');
  console.log('  2. Open the Run and Debug panel and start "Run Extension" (or press F5)');
});
