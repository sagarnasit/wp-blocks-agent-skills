#!/usr/bin/env node

const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const { ensureBlockName, loadJsonFile, skillRoot } = require('./common');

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
    skillName: '',
    overwrite: false,
    skipCodexPrompt: false,
    skipOnlineSync: false,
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
    else if (arg === '--skill-name') args.skillName = argv[++i];
    else if (arg === '--overwrite') args.overwrite = true;
    else if (arg === '--skip-codex-prompt') args.skipCodexPrompt = true;
    else if (arg === '--skip-online-sync') args.skipOnlineSync = true;
  }

  if (!args.block) throw new Error('Missing --block');
  if (!args.kind || !['core', 'custom'].includes(args.kind)) {
    throw new Error('Missing/invalid --kind (core|custom)');
  }
  if (args.kind === 'custom' && !args.localPath && !args.gitRepo) {
    throw new Error('Custom blocks require --local-path or --git-repo/--git-ref');
  }
  if (args.gitRepo && !args.gitRef && !args.sourceRef) {
    throw new Error('--git-ref required when --git-repo is used (unless --source-ref is provided)');
  }

  return args;
}

function titleCase(input) {
  return String(input || '')
    .split('-')
    .filter(Boolean)
    .map((part) => part[0].toUpperCase() + part.slice(1))
    .join(' ');
}

function defaultSkillName(blockName) {
  const [namespace, slug] = blockName.split('/');
  return `wp-${namespace}-${slug}-block`;
}

function profilePaths(blockName, kind) {
  const [namespace, slug] = blockName.split('/');
  const refsRoot = path.join(skillRoot(), 'references', 'blocks');

  if (kind === 'core') {
    return {
      jsonPath: path.join(refsRoot, 'core', `${slug}.json`),
      mdPath: path.join(refsRoot, 'core', `${slug}.md`),
    };
  }

  return {
    jsonPath: path.join(refsRoot, 'custom', namespace, `${slug}.json`),
    mdPath: path.join(refsRoot, 'custom', namespace, `${slug}.md`),
  };
}

function resolveProfileSignals(profileJsonPath) {
  const profile = loadJsonFile(profileJsonPath, {});
  const attrKeys = Object.keys(profile.attributes || {});
  const supportKeys = Object.keys(profile.supports || {});

  return {
    attrSummary: attrKeys.length ? attrKeys.map((k) => `\`${k}\``).join(', ') : 'block attributes from profile',
    supportSummary: supportKeys.length ? supportKeys.map((k) => `\`${k}\``).join(', ') : 'block supports from profile',
  };
}

function ensureShortDescription(description) {
  if (description.length >= 25 && description.length <= 64) return description;
  if (description.length < 25) {
    return `${description} guidance`.slice(0, 64);
  }
  return description.slice(0, 64).trim();
}

function writeSkillFiles({ skillName, blockName, kind, overwrite }) {
  const [namespace, slug] = blockName.split('/');
  const skillsRoot = path.resolve(skillRoot(), '..');
  const repoRoot = path.resolve(skillsRoot, '..');

  const skillDir = path.join(skillsRoot, skillName);
  const agentsDir = path.join(skillDir, 'agents');
  const codexPromptPath = path.join(repoRoot, 'dist', 'codex', `${skillName}.prompt.md`);

  if (fs.existsSync(skillDir) && !overwrite) {
    throw new Error(`Skill directory already exists: ${skillDir}. Use --overwrite to update.`);
  }

  fs.mkdirSync(agentsDir, { recursive: true });

  const { jsonPath, mdPath } = profilePaths(blockName, kind);
  const relJson = path
    .relative(skillDir, jsonPath)
    .split(path.sep)
    .join('/');
  const relMd = path
    .relative(skillDir, mdPath)
    .split(path.sep)
    .join('/');

  const relBaseContext = path
    .relative(skillDir, path.join(skillRoot(), 'references', 'theme', 'base_theme_context.json'))
    .split(path.sep)
    .join('/');
  const relRuntimeContext = path
    .relative(skillDir, path.join(skillRoot(), 'references', 'theme', 'runtime_theme_context.json'))
    .split(path.sep)
    .join('/');
  const relResolverScript = path
    .relative(skillDir, path.join(skillRoot(), 'scripts', 'resolve_context.js'))
    .split(path.sep)
    .join('/');

  const signals = resolveProfileSignals(jsonPath);

  const skillTitle = `WordPress ${titleCase(namespace)} ${titleCase(slug)} Block`;
  const descLabel = `${namespace}/${slug}`;

  const skillMd = `---
name: ${skillName}
description: Specialize in WordPress \`${descLabel}\` block implementation for block themes. Use when the selected block is ${titleCase(slug)} and guidance must map design requirements to \`${descLabel}\` attributes/supports, theme.json settings, and runtime global styles before custom CSS/JS fallback.
---

# ${skillTitle}

Use this skill only for \`${descLabel}\` tasks.

## Workflow

1. Resolve theme context first.
- Run \`node ${relResolverScript}\` from repository root when context files are stale.
- Read:
  - \`${relBaseContext}\`
  - \`${relRuntimeContext}\`

2. Load the \`${descLabel}\` block profile.
- Primary source: \`${relJson}\`
- Human-readable reference: \`${relMd}\`

3. Make block-first decisions.
- Prefer \`${descLabel}\` attributes (${signals.attrSummary}) and supports (${signals.supportSummary}).
- Check \`editor_controls_matrix\` and \`theme_gating_matrix\` before recommending editor controls.
- Map design requirements to available theme/runtime tokens first.

4. Respect fallback policy.
- Allow custom class/CSS/JS only if profile \`fallback_policy\` conditions are explicitly met.
- State why block supports/settings and theme/global styles cannot satisfy the requirement when fallback is used.

5. Preserve block-theme structure.
- Keep serialized block attributes in templates/content.
- Prefer native block semantics over ad hoc wrappers.

## Output checklist

Return the following:
- Canonical block: \`${descLabel}\`
- Available controls for current context
- Attribute/support plan
- Theme/runtime token mapping
- Fallback decision with rationale (only if required)
`;

  const displayName = `WP ${titleCase(slug)} Block`;
  const shortDescription = ensureShortDescription(`Implement WordPress ${descLabel} block correctly`);
  const openaiYaml = `interface:
  display_name: "${displayName}"
  short_description: "${shortDescription}"
  default_prompt: "Use $${skillName} to implement this section with ${descLabel} settings and theme/runtime token mapping first."
`;

  fs.writeFileSync(path.join(skillDir, 'SKILL.md'), skillMd, 'utf8');
  fs.writeFileSync(path.join(agentsDir, 'openai.yaml'), openaiYaml, 'utf8');

  return { skillDir, codexPromptPath, descLabel };
}

function writeCodexPrompt(codexPromptPath, skillName, blockName, overwrite) {
  if (fs.existsSync(codexPromptPath) && !overwrite) {
    throw new Error(`Codex prompt already exists: ${codexPromptPath}. Use --overwrite to update.`);
  }
  fs.mkdirSync(path.dirname(codexPromptPath), { recursive: true });
  const prompt = `Use \`$${skillName}\` for this request.

Selected block: \`${blockName}\`
Design requirement:
{design_requirement}

Return:
1. Available block controls in current context
2. Attribute/support implementation plan
3. Theme/runtime token mapping
4. Fallback decision only if required
`;
  fs.writeFileSync(codexPromptPath, prompt, 'utf8');
}

function runAddBlockSkill(args) {
  const addScript = path.join(__dirname, 'add_block_skill.js');
  const addArgs = [addScript, '--block', args.block, '--kind', args.kind, '--status', args.status, '--owner', args.owner];

  if (args.notes) addArgs.push('--notes', args.notes);
  if (args.localPath) addArgs.push('--local-path', args.localPath);
  if (args.gitRepo) addArgs.push('--git-repo', args.gitRepo);
  if (args.gitRef) addArgs.push('--git-ref', args.gitRef);
  if (args.blockJsonPath) addArgs.push('--block-json-path', args.blockJsonPath);
  if (args.sourceRef) addArgs.push('--source-ref', args.sourceRef);

  const proc = spawnSync(process.execPath, addArgs, { stdio: 'inherit' });
  if (proc.status !== 0) {
    throw new Error('Failed while creating/updating block registry and profile stubs');
  }
}

function runOnlineCoreSync(wpVersion) {
  const syncScript = path.join(__dirname, 'sync_core_blocks.js');
  const syncArgs = [syncScript, '--wp-version', wpVersion || 'wp-latest-stable'];
  const proc = spawnSync(process.execPath, syncArgs, { stdio: 'inherit' });
  if (proc.status !== 0) {
    throw new Error('Failed while syncing latest core block metadata from WordPress.org');
  }
}

function main() {
  const args = parseArgs(process.argv);
  const blockName = ensureBlockName(args.block);
  const skillName = args.skillName || defaultSkillName(blockName);

  if (args.kind === 'core' && !args.skipOnlineSync) {
    runOnlineCoreSync(args.sourceRef || 'wp-latest-stable');
  }

  runAddBlockSkill({ ...args, block: blockName });

  const created = writeSkillFiles({
    skillName,
    blockName,
    kind: args.kind,
    overwrite: args.overwrite,
  });

  if (!args.skipCodexPrompt) {
    writeCodexPrompt(created.codexPromptPath, skillName, created.descLabel, args.overwrite);
  }

  console.log(`[OK] Generated dedicated block skill: ${created.skillDir}`);
  if (!args.skipCodexPrompt) {
    console.log(`[OK] Generated Codex prompt template: ${created.codexPromptPath}`);
  }
}

try {
  main();
} catch (err) {
  console.error(`[ERROR] ${err.message}`);
  process.exit(1);
}
