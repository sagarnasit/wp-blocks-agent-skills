#!/usr/bin/env node

import { spawnSync } from 'node:child_process';
import path from 'node:path';

const repoRoot = process.cwd();

function run(cmd, args) {
  const proc = spawnSync(cmd, args, { stdio: 'inherit', cwd: repoRoot });
  if (proc.status !== 0) {
    throw new Error(`Command failed: ${cmd} ${args.join(' ')}`);
  }
}

function main() {
  run('npm', ['test']);
  run('node', ['skills/wp-block-theme-block-advisor/scripts/validate_profiles.js']);
  run('node', ['shared/scripts/skillpack-build.mjs']);
  run('node', ['shared/scripts/skillpack-install.mjs', '--list']);
}

try {
  main();
  console.log('[OK] eval harness checks passed');
} catch (error) {
  console.error(`[ERROR] ${error.message}`);
  process.exit(1);
}
