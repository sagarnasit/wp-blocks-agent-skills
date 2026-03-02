#!/usr/bin/env node

const { ensureBlockName, loadRegistry } = require('./common');

function parseArgs(argv) {
  if (argv.length < 3) {
    throw new Error('Usage: normalize_block_name.js <block-name>');
  }
  return { block: argv[2] };
}

function buildSlugMap(names) {
  const map = new Map();
  for (const name of names) {
    const slug = name.split('/')[1];
    if (!map.has(slug)) map.set(slug, []);
    map.get(slug).push(name);
  }
  return map;
}

function normalizeCandidate(value) {
  return String(value || '')
    .trim()
    .toLowerCase()
    .replace(/[_\s]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');
}

function normalizeBlockName(raw, knownBlocks) {
  const input = normalizeCandidate(raw);

  if (input.includes('/')) {
    const canonical = ensureBlockName(input);
    if (knownBlocks.includes(canonical)) return { canonical, candidates: [] };
  }

  if (input.startsWith('core-')) {
    const candidate = ensureBlockName(`core/${input.slice('core-'.length)}`);
    if (knownBlocks.includes(candidate)) return { canonical: candidate, candidates: [] };
  }

  const slug = input.startsWith('core-') ? input.slice('core-'.length) : input;
  const map = buildSlugMap(knownBlocks);
  const matches = map.get(slug) || [];
  if (matches.length === 1) return { canonical: matches[0], candidates: [] };
  if (matches.length > 1) return { canonical: '', candidates: [...matches].sort() };

  return { canonical: '', candidates: [] };
}

function main() {
  const args = parseArgs(process.argv);
  const registry = loadRegistry();
  const activeBlocks = registry.blocks
    .filter((entry) => entry.status === 'active' && entry.block_name)
    .map((entry) => entry.block_name)
    .sort();

  if (!activeBlocks.length) {
    throw new Error('Registry has no active blocks');
  }

  const result = normalizeBlockName(args.block, activeBlocks);
  if (result.canonical) {
    console.log(result.canonical);
    return;
  }

  if (result.candidates.length) {
    console.error('[ERROR] Ambiguous block name. Candidates:');
    for (const candidate of result.candidates) {
      console.error(`- ${candidate}`);
    }
    process.exit(1);
  }

  throw new Error(`Block not found: ${args.block}`);
}

try {
  main();
} catch (err) {
  console.error(`[ERROR] ${err.message}`);
  process.exit(1);
}
