import test from 'node:test';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
test('main game integrates expeditions, transitions, remote failure and saved progress', () => {
  execFileSync(
    process.execPath,
    ['--experimental-vm-modules', fileURLToPath(new URL('./support/headless-game.mjs', import.meta.url))],
    { timeout: 30000, stdio: 'pipe' },
  );
});
