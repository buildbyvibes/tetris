// Best-effort helper: opens Chrome's extensions page so the unpacked
// chrome-extension/ folder can be loaded. Chrome has no CLI to load an
// unpacked extension directly, so this just gets the user to the right
// place and prints the manual steps either way.
import { execSync } from 'node:child_process';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = dirname(dirname(fileURLToPath(import.meta.url)));
const extensionPath = join(root, 'chrome-extension');
const url = 'chrome://extensions/';

function tryOpen() {
  const platform = process.platform;
  try {
    if (platform === 'darwin') {
      execSync(`open -a "Google Chrome" "${url}"`, { stdio: 'ignore' });
    } else if (platform === 'win32') {
      execSync(`start chrome "${url}"`, { stdio: 'ignore', shell: 'cmd.exe' });
    } else {
      execSync(`google-chrome "${url}" || chromium "${url}"`, { stdio: 'ignore', shell: '/bin/sh' });
    }
    return true;
  } catch {
    return false;
  }
}

const opened = tryOpen();

console.log('\nChrome extension build is ready at:');
console.log(`  ${extensionPath}\n`);
if (opened) {
  console.log('Opened chrome://extensions — now:');
} else {
  console.log('Could not auto-launch Chrome. Open chrome://extensions manually, then:');
}
console.log('  1. Enable "Developer mode" (top-right toggle)');
console.log('  2. Click "Load unpacked"');
console.log(`  3. Select: ${extensionPath}`);
