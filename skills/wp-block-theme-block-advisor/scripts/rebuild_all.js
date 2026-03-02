#!/usr/bin/env node

const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const { listJsonFiles, skillRoot, stableHash } = require('./common');

function parseArgs(argv) {
  const args = {
    node: process.execPath,
    wpSource: '',
    wpVersion: 'wp-latest-stable',
    seedRegistry: false,
    wpPath: '',
    wpUrl: '',
    restUsername: '',
    restAppPassword: '',
    restBearerToken: '',
    themesDir: '',
    activeStylesheet: '',
    parentTemplate: '',
    allowNetwork: false,
    skipSync: false,
  };

  for (let i = 2; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--node') args.node = argv[++i];
    else if (arg === '--wp-source') args.wpSource = argv[++i];
    else if (arg === '--wp-version') args.wpVersion = argv[++i];
    else if (arg === '--seed-registry') args.seedRegistry = true;
    else if (arg === '--wp-path') args.wpPath = argv[++i];
    else if (arg === '--wp-url') args.wpUrl = argv[++i];
    else if (arg === '--rest-username') args.restUsername = argv[++i];
    else if (arg === '--rest-app-password') args.restAppPassword = argv[++i];
    else if (arg === '--rest-bearer-token') args.restBearerToken = argv[++i];
    else if (arg === '--themes-dir') args.themesDir = argv[++i];
    else if (arg === '--active-stylesheet') args.activeStylesheet = argv[++i];
    else if (arg === '--parent-template') args.parentTemplate = argv[++i];
    else if (arg === '--allow-network') args.allowNetwork = true;
    else if (arg === '--skip-sync') args.skipSync = true;
  }

  return args;
}

function snapshot() {
  const refsRoot = path.join(skillRoot(), 'references');
  const files = listJsonFiles(refsRoot);

  const blockMdRoot = path.join(skillRoot(), 'references', 'blocks');
  if (fs.existsSync(blockMdRoot)) {
    const stack = [blockMdRoot];
    while (stack.length) {
      const current = stack.pop();
      for (const entry of fs.readdirSync(current, { withFileTypes: true })) {
        const fullPath = path.join(current, entry.name);
        if (entry.isDirectory()) stack.push(fullPath);
        else if (entry.isFile() && entry.name.endsWith('.md')) files.push(fullPath);
      }
    }
  }

  const map = new Map();
  for (const filePath of files.sort()) {
    map.set(filePath, stableHash(filePath));
  }
  return map;
}

function runStep(cmd, args) {
  const proc = spawnSync(cmd, args, { stdio: 'inherit' });
  if (proc.status !== 0) {
    throw new Error(`Step failed (${proc.status}): ${cmd} ${args.join(' ')}`);
  }
}

function diff(before, after) {
  const added = [];
  const removed = [];
  const changed = [];

  for (const key of after.keys()) {
    if (!before.has(key)) added.push(key);
    else if (before.get(key) !== after.get(key)) changed.push(key);
  }

  for (const key of before.keys()) {
    if (!after.has(key)) removed.push(key);
  }

  return {
    added: added.sort(),
    removed: removed.sort(),
    changed: changed.sort(),
  };
}

function main() {
  const args = parseArgs(process.argv);
  const scriptsDir = path.join(skillRoot(), 'scripts');

  const before = snapshot();

  if (!args.skipSync) {
    const syncArgs = [
      path.join(scriptsDir, 'sync_core_blocks.js'),
      '--wp-version',
      args.wpVersion,
    ];
    if (args.wpSource) {
      syncArgs.push('--wp-source', args.wpSource);
    }
    if (args.seedRegistry) syncArgs.push('--seed-registry');
    runStep(args.node, syncArgs);
  }

  const resolveArgs = [path.join(scriptsDir, 'resolve_context.js')];
  if (args.wpPath) resolveArgs.push('--wp-path', args.wpPath);
  if (args.wpUrl) resolveArgs.push('--wp-url', args.wpUrl);
  if (args.restUsername) resolveArgs.push('--rest-username', args.restUsername);
  if (args.restAppPassword) resolveArgs.push('--rest-app-password', args.restAppPassword);
  if (args.restBearerToken) resolveArgs.push('--rest-bearer-token', args.restBearerToken);
  if (args.themesDir) resolveArgs.push('--themes-dir', args.themesDir);
  if (args.activeStylesheet) resolveArgs.push('--active-stylesheet', args.activeStylesheet);
  if (args.parentTemplate) resolveArgs.push('--parent-template', args.parentTemplate);
  runStep(args.node, resolveArgs);

  const buildArgs = [path.join(scriptsDir, 'build_block_profiles.js')];
  if (args.allowNetwork) buildArgs.push('--allow-network');
  runStep(args.node, buildArgs);

  runStep(args.node, [path.join(scriptsDir, 'validate_profiles.js')]);

  const after = snapshot();
  const result = diff(before, after);

  console.log('[OK] Rebuild complete');
  console.log(`[OK] Added files: ${result.added.length}`);
  console.log(`[OK] Removed files: ${result.removed.length}`);
  console.log(`[OK] Changed files: ${result.changed.length}`);

  if (result.added.length) {
    console.log('[DETAIL] Added:');
    for (const filePath of result.added) console.log(`- ${filePath}`);
  }
  if (result.removed.length) {
    console.log('[DETAIL] Removed:');
    for (const filePath of result.removed) console.log(`- ${filePath}`);
  }
  if (result.changed.length) {
    console.log('[DETAIL] Changed:');
    for (const filePath of result.changed) console.log(`- ${filePath}`);
  }
}

try {
  main();
} catch (err) {
  console.error(`[ERROR] ${err.message}`);
  process.exit(1);
}
