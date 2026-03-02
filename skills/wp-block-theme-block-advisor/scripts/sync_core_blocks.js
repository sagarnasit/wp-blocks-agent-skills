#!/usr/bin/env node

const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const { spawnSync } = require('node:child_process');

const { ensureBlockName, loadRegistry, saveRegistry, saveJsonFile, skillRoot } = require('./common');

function parseArgs(argv) {
  const args = {
    wpSource: '',
    wpVersion: 'wp-latest-stable',
    seedRegistry: false,
    status: 'active',
    keepTemp: false,
  };

  for (let i = 2; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--wp-source') args.wpSource = argv[++i];
    else if (arg === '--wp-version') args.wpVersion = argv[++i];
    else if (arg === '--seed-registry') args.seedRegistry = true;
    else if (arg === '--status') args.status = argv[++i];
    else if (arg === '--keep-temp') args.keepTemp = true;
  }

  return args;
}

function runCommand(command, args, errorMessage) {
  const proc = spawnSync(command, args, { stdio: 'inherit' });
  if (proc.status !== 0) {
    throw new Error(errorMessage);
  }
}

function downloadLatestWordPress() {
  const tempRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'wp-latest-source-'));
  const zipPath = path.join(tempRoot, 'latest.zip');

  runCommand(
    'curl',
    ['-sSL', 'https://wordpress.org/latest.zip', '-o', zipPath],
    'Failed to download latest WordPress archive from https://wordpress.org/latest.zip'
  );
  runCommand('unzip', ['-q', zipPath, '-d', tempRoot], 'Failed to extract latest WordPress archive');

  const sourcePath = path.join(tempRoot, 'wordpress');
  if (!fs.existsSync(sourcePath)) {
    throw new Error(`Downloaded archive did not contain expected source directory: ${sourcePath}`);
  }

  return { sourcePath, tempRoot };
}

function discoverCoreBlockJsonFiles(wpSource) {
  const roots = [
    path.join(wpSource, 'wp-includes', 'blocks'),
    path.join(wpSource, 'src', 'wp-includes', 'blocks'),
  ];

  const files = [];
  for (const root of roots) {
    if (!fs.existsSync(root)) continue;
    for (const entry of fs.readdirSync(root, { withFileTypes: true })) {
      if (!entry.isDirectory()) continue;
      const file = path.join(root, entry.name, 'block.json');
      if (fs.existsSync(file)) files.push(file);
    }
  }

  return [...new Set(files)].sort();
}

function syncBlocks(files, wpVersion) {
  const outBase = path.join(skillRoot(), 'references', 'blocks', 'sources', 'core', wpVersion);
  const index = {};

  for (const file of files) {
    const payload = JSON.parse(fs.readFileSync(file, 'utf8'));
    if (!payload.name || !String(payload.name).startsWith('core/')) continue;

    const blockName = ensureBlockName(payload.name);
    const slug = blockName.split('/')[1];
    const dest = path.join(outBase, slug, 'block.json');
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    fs.writeFileSync(dest, `${JSON.stringify(payload, null, 2)}\n`, 'utf8');

    index[blockName] = path.relative(skillRoot(), dest).split(path.sep).join('/');
  }

  return index;
}

function saveIndex(index, wpVersion) {
  const indexPath = path.join(skillRoot(), 'references', 'blocks', 'sources', 'core', 'index.json');
  saveJsonFile(indexPath, {
    latest_version: wpVersion,
    block_count: Object.keys(index).length,
    blocks: Object.fromEntries(Object.entries(index).sort((a, b) => a[0].localeCompare(b[0]))),
  });
}

function seedRegistry(index, wpVersion, status) {
  const registry = loadRegistry();
  const known = new Set(registry.blocks.map((item) => item.block_name));
  let added = 0;

  for (const [blockName, blockJsonPath] of Object.entries(index)) {
    if (known.has(blockName)) continue;
    registry.blocks.push({
      block_name: blockName,
      kind: 'core',
      source_type: 'wp-core',
      source_ref: wpVersion,
      block_json_path: blockJsonPath,
      status,
      owner: 'core',
      notes: 'Seeded from sync_core_blocks.js',
    });
    added += 1;
  }

  saveRegistry(registry);
  return added;
}

function main() {
  const args = parseArgs(process.argv);
  let wpSource = '';
  let cleanupTempRoot = '';

  if (args.wpSource) {
    wpSource = path.resolve(args.wpSource);
    if (!fs.existsSync(wpSource)) {
      throw new Error(`--wp-source not found: ${wpSource}`);
    }
  } else {
    const downloaded = downloadLatestWordPress();
    wpSource = downloaded.sourcePath;
    cleanupTempRoot = downloaded.tempRoot;
    console.log(`[OK] Downloaded latest WordPress source to ${wpSource}`);
  }

  const files = discoverCoreBlockJsonFiles(wpSource);
  if (!files.length) {
    throw new Error('No core block.json files found in wp source');
  }

  const version = args.wpVersion.replace(/[^a-zA-Z0-9._-]+/g, '-');
  const index = syncBlocks(files, version);
  saveIndex(index, version);
  console.log(`[OK] Synced ${Object.keys(index).length} core block.json files for ${version}`);

  if (args.seedRegistry) {
    const added = seedRegistry(index, version, args.status);
    console.log(`[OK] Registry seeded with ${added} new core block entries`);
  }

  if (cleanupTempRoot && !args.keepTemp) {
    fs.rmSync(cleanupTempRoot, { recursive: true, force: true });
  } else if (cleanupTempRoot) {
    console.log(`[INFO] Kept downloaded source at ${cleanupTempRoot}`);
  }
}

try {
  main();
} catch (err) {
  console.error(`[ERROR] ${err.message}`);
  process.exit(1);
}
