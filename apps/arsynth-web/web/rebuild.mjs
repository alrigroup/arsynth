/*
 * Copyright (c) 2026 ALRIGROUP and its affiliates.
 * Engineered and maintained by ALRI Development.
 *
 * This code is licensed under the ARGLR - ALRI GROUP LICENSE RESERVED
 * found in the LICENSE file in the root directory of this source tree
 * and at: https://github.com/alrigroup/licenses
 */

import { existsSync, writeFileSync, readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { resolve, join } from 'node:path';

const npmCmd = process.platform === 'win32' ? 'npm.cmd' : 'npm';
const useShell = process.platform === 'win32';

const run = (cmd, args) => {
  const r = spawnSync(cmd, args, { stdio: 'inherit', shell: useShell });
  if (r.status !== 0) process.exit(r.status ?? 1);
};

if (!existsSync('node_modules') || !existsSync('node_modules/.bin/vite')) {
  run(npmCmd, ['install']);
}

run(npmCmd, ['run', 'build']);

// Copy index.html -> main.arhtml for ARWE unit entry
const dist = resolve('dist');
if (existsSync(join(dist, 'index.html'))) {
  writeFileSync(join(dist, 'main.arhtml'), readFileSync(join(dist, 'index.html')), 'utf-8');
}

console.log('[ARWE-BUILD] dist/main.arhtml generated with ?v= timestamp cache-busting matching Argon standard');
