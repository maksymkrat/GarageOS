import { spawnSync } from 'node:child_process';
import { copyFileSync, writeFileSync } from 'node:fs';

const result = spawnSync('npx expo export --platform web --clear --output-dir dist/demo', {
  stdio: 'inherit',
  shell: true,
  env: { ...process.env, EXPO_PUBLIC_DEMO: '1' },
});

if (result.status !== 0) process.exit(result.status ?? 1);

copyFileSync('dist/demo/index.html', 'dist/demo/404.html');
// Without it Jekyll drops the _expo folder, and the whole bundle with it.
writeFileSync('dist/demo/.nojekyll', '');
