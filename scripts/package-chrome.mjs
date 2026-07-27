// Packages the (already self-contained) chrome-extension/ folder into a zip
// ready for the Chrome Web Store or manual distribution. Requires the
// project to have been built first (npm run build:chrome).
import { execSync } from 'node:child_process';
import { mkdirSync, existsSync, rmSync, cpSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = dirname(dirname(fileURLToPath(import.meta.url)));
const src = join(root, 'chrome-extension');
const outDir = join(root, 'dist-packages');
const stagingDir = join(outDir, '_chrome-staging');
const zipPath = join(outDir, 'tetris-chrome-extension.zip');

if (!existsSync(join(src, 'popup.js'))) {
  console.error('chrome-extension/popup.js not found — run "npm run build:chrome" first.');
  process.exit(1);
}

mkdirSync(outDir, { recursive: true });
rmSync(stagingDir, { recursive: true, force: true });
mkdirSync(stagingDir, { recursive: true });

cpSync(src, stagingDir, {
  recursive: true,
  filter: (path) => !/\.(ts|tsbuildinfo)$/.test(path) && !path.endsWith('tsconfig.json'),
});

rmSync(zipPath, { force: true });

try {
  execSync(`zip -r -X "${zipPath}" .`, { cwd: stagingDir, stdio: 'inherit' });
  console.log(`\nPackaged: ${zipPath}`);
} catch {
  console.warn('\nCould not find a "zip" binary on PATH. The unpacked, distribution-ready folder is still available at:');
  console.warn(`  ${stagingDir}`);
  console.warn('Zip it manually, or install zip (e.g. via your package manager) and re-run "npm run package:chrome".');
}
