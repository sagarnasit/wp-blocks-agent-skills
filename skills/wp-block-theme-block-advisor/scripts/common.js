#!/usr/bin/env node

const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');

const BLOCK_NAME_RE = /^[a-z0-9][a-z0-9-]*\/[a-z0-9][a-z0-9-]*$/;

function repoRoot() {
  return path.resolve(__dirname, '../../..');
}

function skillRoot() {
  return path.resolve(__dirname, '..');
}

function registryPath() {
  return path.join(skillRoot(), 'references', 'blocks', 'registry.yaml');
}

function ensureDir(dirPath) {
  fs.mkdirSync(dirPath, { recursive: true });
}

function loadJsonFile(filePath, fallback = null) {
  try {
    const content = fs.readFileSync(filePath, 'utf8');
    return JSON.parse(content);
  } catch (_err) {
    return fallback;
  }
}

function saveJsonFile(filePath, data) {
  ensureDir(path.dirname(filePath));
  fs.writeFileSync(filePath, `${JSON.stringify(data, null, 2)}\n`, 'utf8');
}

function loadRegistry(filePath = registryPath()) {
  if (!fs.existsSync(filePath)) {
    return { version: 1, blocks: [] };
  }
  const raw = fs.readFileSync(filePath, 'utf8').trim();
  if (!raw) {
    return { version: 1, blocks: [] };
  }
  const parsed = JSON.parse(raw);
  if (!parsed.version) parsed.version = 1;
  if (!Array.isArray(parsed.blocks)) parsed.blocks = [];
  return parsed;
}

function saveRegistry(registry, filePath = registryPath()) {
  registry.blocks.sort((a, b) => {
    const keyA = `${a.block_name || ''}:${a.kind || ''}`;
    const keyB = `${b.block_name || ''}:${b.kind || ''}`;
    return keyA.localeCompare(keyB);
  });
  saveJsonFile(filePath, registry);
}

function ensureBlockName(input) {
  let value = String(input || '').trim().toLowerCase();
  value = value.replace(/[_\s]+/g, '-');
  value = value.replace(/-+/g, '-');

  if (!value.includes('/')) {
    if (value.startsWith('core-')) {
      value = `core/${value.slice('core-'.length)}`;
    } else {
      value = `core/${value}`;
    }
  }

  const [ns, slug] = value.split('/');
  const normalized = `${(ns || '').trim()}/${(slug || '').trim()}`;
  if (!BLOCK_NAME_RE.test(normalized)) {
    throw new Error(`Invalid block name: ${input}`);
  }
  return normalized;
}

function parseSourceRef(sourceRef) {
  const str = String(sourceRef || '');
  if (!str.includes('@')) {
    throw new Error('source_ref must use owner/repo@ref format');
  }
  const [repo, ref] = str.split('@');
  if (!repo.includes('/')) {
    throw new Error('source_ref repo must be owner/repo');
  }
  const [owner, name] = repo.split('/');
  if (!owner || !name || !ref) {
    throw new Error('source_ref must include owner, repo, and ref');
  }
  return { owner, repo: name, ref };
}

function getByPath(obj, dottedPath) {
  if (!dottedPath) return undefined;
  const keys = dottedPath.split('.');
  let node = obj;
  for (const key of keys) {
    if (!node || typeof node !== 'object' || !(key in node)) {
      return undefined;
    }
    node = node[key];
  }
  return node;
}

function hasTruthyPath(obj, dottedPath) {
  const value = getByPath(obj, dottedPath);
  if (value === undefined || value === null) return false;
  if (typeof value === 'boolean') return value;
  if (Array.isArray(value)) return value.length > 0;
  if (typeof value === 'object') return Object.keys(value).length > 0;
  if (typeof value === 'string') return value.length > 0;
  return true;
}

function deepMerge(base, override) {
  const out = { ...(base || {}) };
  for (const [key, value] of Object.entries(override || {})) {
    if (
      value &&
      typeof value === 'object' &&
      !Array.isArray(value) &&
      out[key] &&
      typeof out[key] === 'object' &&
      !Array.isArray(out[key])
    ) {
      out[key] = deepMerge(out[key], value);
    } else {
      out[key] = value;
    }
  }
  return out;
}

function stableHash(filePath) {
  const data = fs.readFileSync(filePath);
  return crypto.createHash('sha256').update(data).digest('hex');
}

function listJsonFiles(rootDir) {
  const out = [];
  if (!fs.existsSync(rootDir)) return out;

  function walk(current) {
    for (const entry of fs.readdirSync(current, { withFileTypes: true })) {
      const fullPath = path.join(current, entry.name);
      if (entry.isDirectory()) {
        walk(fullPath);
      } else if (entry.isFile() && entry.name.endsWith('.json')) {
        out.push(fullPath);
      }
    }
  }

  walk(rootDir);
  out.sort();
  return out;
}

module.exports = {
  BLOCK_NAME_RE,
  repoRoot,
  skillRoot,
  registryPath,
  ensureDir,
  loadJsonFile,
  saveJsonFile,
  loadRegistry,
  saveRegistry,
  ensureBlockName,
  parseSourceRef,
  getByPath,
  hasTruthyPath,
  deepMerge,
  stableHash,
  listJsonFiles,
};
