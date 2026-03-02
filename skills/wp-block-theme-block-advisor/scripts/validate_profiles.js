#!/usr/bin/env node

const path = require('node:path');

const { BLOCK_NAME_RE, listJsonFiles, loadJsonFile, loadRegistry, skillRoot } = require('./common');

const REQUIRED_PROFILE_KEYS = [
  'block_name',
  'attributes',
  'supports',
  'editor_controls_matrix',
  'theme_gating_matrix',
  'layout_interactions',
  'token_mapping',
  'runtime_override_notes',
  'fallback_policy',
  'examples',
];

const REQUIRED_CONTEXT_KEYS = [
  'source_mode',
  'origins_included',
  'active_stylesheet',
  'parent_template',
  'permissions_ok',
  'confidence',
  'warnings',
  'settings',
  'styles',
];

function parseArgs(argv) {
  const args = {
    registry: path.join(skillRoot(), 'references', 'blocks', 'registry.yaml'),
    referencesRoot: path.join(skillRoot(), 'references'),
  };

  for (let i = 2; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--registry') args.registry = argv[++i];
    else if (arg === '--references-root') args.referencesRoot = argv[++i];
  }

  return args;
}

function validateRegistry(registry) {
  const errors = [];
  if (!Array.isArray(registry.blocks)) {
    return ["Registry 'blocks' must be an array"];
  }

  const seen = new Set();
  registry.blocks.forEach((entry, index) => {
    const pointer = `registry.blocks[${index}]`;
    if (!entry || typeof entry !== 'object') {
      errors.push(`${pointer}: entry must be object`);
      return;
    }

    if (!entry.block_name || !BLOCK_NAME_RE.test(entry.block_name)) {
      errors.push(`${pointer}: invalid block_name '${entry.block_name}'`);
    } else if (seen.has(entry.block_name)) {
      errors.push(`${pointer}: duplicate block_name '${entry.block_name}'`);
    } else {
      seen.add(entry.block_name);
    }

    for (const key of ['kind', 'source_type', 'source_ref', 'block_json_path', 'status']) {
      if (!(key in entry)) {
        errors.push(`${pointer}: missing key '${key}'`);
      }
    }
  });

  return errors;
}

function validateContext(filePath) {
  const errors = [];
  const payload = loadJsonFile(filePath, null);
  if (!payload || typeof payload !== 'object') {
    return [`${filePath}: invalid JSON context payload`];
  }

  for (const key of REQUIRED_CONTEXT_KEYS) {
    if (!(key in payload)) {
      errors.push(`${filePath}: missing key '${key}'`);
    }
  }

  if (!Array.isArray(payload.origins_included)) errors.push(`${filePath}: origins_included must be array`);
  if (!Array.isArray(payload.warnings)) errors.push(`${filePath}: warnings must be array`);
  if (!payload.settings || typeof payload.settings !== 'object') errors.push(`${filePath}: settings must be object`);
  if (!payload.styles || typeof payload.styles !== 'object') errors.push(`${filePath}: styles must be object`);

  return errors;
}

function validateProfile(filePath) {
  const errors = [];
  const payload = loadJsonFile(filePath, null);
  if (!payload || typeof payload !== 'object') {
    return [`${filePath}: invalid JSON profile payload`];
  }

  for (const key of REQUIRED_PROFILE_KEYS) {
    if (!(key in payload)) {
      errors.push(`${filePath}: missing key '${key}'`);
    }
  }

  if (!payload.block_name || !BLOCK_NAME_RE.test(payload.block_name)) {
    errors.push(`${filePath}: invalid block_name '${payload.block_name}'`);
  }

  if (!payload.attributes || typeof payload.attributes !== 'object' || Array.isArray(payload.attributes)) {
    errors.push(`${filePath}: attributes must be object`);
  }

  if (!payload.supports || typeof payload.supports !== 'object' || Array.isArray(payload.supports)) {
    errors.push(`${filePath}: supports must be object`);
  }

  for (const key of [
    'editor_controls_matrix',
    'theme_gating_matrix',
    'layout_interactions',
    'token_mapping',
    'runtime_override_notes',
    'examples',
  ]) {
    if (!Array.isArray(payload[key])) {
      errors.push(`${filePath}: ${key} must be array`);
    }
  }

  if (!payload.fallback_policy || typeof payload.fallback_policy !== 'object') {
    errors.push(`${filePath}: fallback_policy must be object`);
  }

  if (Array.isArray(payload.editor_controls_matrix)) {
    payload.editor_controls_matrix.forEach((item, index) => {
      if (!item || typeof item !== 'object') {
        errors.push(`${filePath}: editor_controls_matrix[${index}] must be object`);
        return;
      }
      for (const key of ['control', 'requires_block_support', 'requires_theme_setting']) {
        if (!(key in item)) {
          errors.push(`${filePath}: editor_controls_matrix[${index}] missing '${key}'`);
        }
      }
    });
  }

  return errors;
}

function main() {
  const args = parseArgs(process.argv);
  const registry = loadRegistry(path.resolve(args.registry));

  const errors = [];
  errors.push(...validateRegistry(registry));

  const refs = path.resolve(args.referencesRoot);
  errors.push(...validateContext(path.join(refs, 'theme', 'base_theme_context.json')));
  errors.push(...validateContext(path.join(refs, 'theme', 'runtime_theme_context.json')));

  for (const profileRoot of [path.join(refs, 'blocks', 'core'), path.join(refs, 'blocks', 'custom')]) {
    for (const filePath of listJsonFiles(profileRoot)) {
      if (filePath.includes(`${path.sep}sources${path.sep}`)) continue;
      errors.push(...validateProfile(filePath));
    }
  }

  if (errors.length) {
    console.error('[ERROR] Validation failed:');
    for (const error of errors) {
      console.error(`- ${error}`);
    }
    process.exit(1);
  }

  console.log('[OK] Validation passed');
}

main();
