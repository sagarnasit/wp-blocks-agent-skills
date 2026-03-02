#!/usr/bin/env node

const fs = require('node:fs');
const path = require('node:path');

const { ensureBlockName, loadJsonFile, loadRegistry, parseSourceRef, saveRegistry, skillRoot } = require('./common');

function parseArgs(argv) {
  const args = {
    block: '',
    kind: '',
    status: 'active',
    owner: 'team',
    notes: '',
    localPath: '',
    gitRepo: '',
    gitRef: '',
    blockJsonPath: 'block.json',
    sourceRef: '',
  };

  for (let i = 2; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--block') args.block = argv[++i];
    else if (arg === '--kind') args.kind = argv[++i];
    else if (arg === '--status') args.status = argv[++i];
    else if (arg === '--owner') args.owner = argv[++i];
    else if (arg === '--notes') args.notes = argv[++i];
    else if (arg === '--local-path') args.localPath = argv[++i];
    else if (arg === '--git-repo') args.gitRepo = argv[++i];
    else if (arg === '--git-ref') args.gitRef = argv[++i];
    else if (arg === '--block-json-path') args.blockJsonPath = argv[++i];
    else if (arg === '--source-ref') args.sourceRef = argv[++i];
  }

  if (!args.block) throw new Error('Missing --block');
  if (!args.kind || !['core', 'custom'].includes(args.kind)) {
    throw new Error('Missing/invalid --kind (core|custom)');
  }

  return args;
}

function inferSource(args, blockName) {
  if (args.kind === 'core') {
    const indexPath = path.join(skillRoot(), 'references', 'blocks', 'sources', 'core', 'index.json');
    const index = loadJsonFile(indexPath, { blocks: {}, latest_version: 'wp-latest-stable' });
    const blockPath = index.blocks?.[blockName];
    if (!blockPath) {
      throw new Error(`Core block '${blockName}' not found in core index. Run sync_core_blocks.js first.`);
    }
    return {
      source_type: 'wp-core',
      source_ref: args.sourceRef || index.latest_version || 'wp-latest-stable',
      block_json_path: blockPath,
    };
  }

  if (args.localPath) {
    const localRoot = path.resolve(args.localPath);
    const blockJson = path.join(localRoot, args.blockJsonPath);
    if (!fs.existsSync(blockJson)) {
      throw new Error(`Custom local block.json not found: ${blockJson}`);
    }
    return {
      source_type: 'local-path',
      source_ref: localRoot,
      block_json_path: blockJson,
    };
  }

  if (args.gitRepo) {
    if (!args.gitRef) throw new Error('--git-ref is required with --git-repo');
    const sourceRef = args.sourceRef || `${args.gitRepo}@${args.gitRef}`;
    parseSourceRef(sourceRef);
    return {
      source_type: 'git-repo',
      source_ref: sourceRef,
      block_json_path: args.blockJsonPath,
    };
  }

  throw new Error('Custom blocks require --local-path or --git-repo with --git-ref');
}

function profilePaths(blockName, kind) {
  const refs = path.join(skillRoot(), 'references', 'blocks');
  const [namespace, slug] = blockName.split('/');

  if (kind === 'core') {
    return {
      json: path.join(refs, 'core', `${slug}.json`),
      md: path.join(refs, 'core', `${slug}.md`),
    };
  }

  return {
    json: path.join(refs, 'custom', namespace, `${slug}.json`),
    md: path.join(refs, 'custom', namespace, `${slug}.md`),
  };
}

function scaffoldJsonStub(filePath, blockName) {
  if (fs.existsSync(filePath)) return;
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  const payload = {
    block_name: blockName,
    attributes: {},
    supports: {},
    editor_controls_matrix: [],
    theme_gating_matrix: [],
    layout_interactions: [],
    token_mapping: [],
    runtime_override_notes: ['Generated stub. Run build_block_profiles.js to populate this profile.'],
    fallback_policy: {
      allow_custom_class: {
        allowed: false,
        conditions: ['Only when required selector hooks are missing from block supports.'],
      },
      allow_custom_css: {
        allowed: false,
        conditions: ['Only when design cannot be expressed through block supports and theme tokens.'],
      },
      allow_custom_js: {
        allowed: false,
        conditions: ['Only for behavior unavailable via core block supports and interactivity APIs.'],
      },
    },
    examples: [],
  };
  fs.writeFileSync(filePath, `${JSON.stringify(payload, null, 2)}\n`, 'utf8');
}

function scaffoldMdStub(filePath, blockName) {
  if (fs.existsSync(filePath)) return;
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(
    filePath,
    `# ${blockName}\n\nGenerated stub. Run \`scripts/build_block_profiles.js\` to populate this profile.\n`,
    'utf8'
  );
}

function main() {
  const args = parseArgs(process.argv);
  const blockName = ensureBlockName(args.block);
  const source = inferSource(args, blockName);

  const registry = loadRegistry();
  let created = true;
  const existing = registry.blocks.find((entry) => entry.block_name === blockName);
  if (existing) {
    Object.assign(existing, {
      kind: args.kind,
      status: args.status,
      owner: args.owner,
      notes: args.notes,
      ...source,
    });
    created = false;
  } else {
    registry.blocks.push({
      block_name: blockName,
      kind: args.kind,
      status: args.status,
      owner: args.owner,
      notes: args.notes,
      ...source,
    });
  }

  saveRegistry(registry);

  const paths = profilePaths(blockName, args.kind);
  scaffoldJsonStub(paths.json, blockName);
  scaffoldMdStub(paths.md, blockName);

  console.log(`[OK] ${created ? 'Added' : 'Updated'} registry entry for ${blockName}`);
  console.log(`[OK] Scaffolded profile stubs: ${paths.json} and ${paths.md}`);
}

try {
  main();
} catch (err) {
  console.error(`[ERROR] ${err.message}`);
  process.exit(1);
}
