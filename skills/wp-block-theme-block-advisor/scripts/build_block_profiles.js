#!/usr/bin/env node

const fs = require('node:fs');
const path = require('node:path');

const {
  ensureBlockName,
  getByPath,
  hasTruthyPath,
  loadJsonFile,
  loadRegistry,
  parseSourceRef,
  saveJsonFile,
  skillRoot,
} = require('./common');

const CONTROL_CATALOG = [
  { control: 'spacing.padding', support_path: 'spacing.padding', theme_path: 'settings.spacing.padding' },
  { control: 'spacing.margin', support_path: 'spacing.margin', theme_path: 'settings.spacing.margin' },
  { control: 'spacing.blockGap', support_path: 'spacing.blockGap', theme_path: 'settings.spacing.blockGap' },
  { control: 'color.text', support_path: 'color.text', theme_path: 'settings.color.text' },
  { control: 'color.background', support_path: 'color.background', theme_path: 'settings.color.background' },
  { control: 'color.link', support_path: 'color.link', theme_path: 'settings.color.link' },
  { control: 'typography.fontSize', support_path: 'typography.fontSize', theme_path: 'settings.typography.fontSizes' },
  { control: 'typography.lineHeight', support_path: 'typography.lineHeight', theme_path: 'settings.typography.lineHeight' },
  { control: 'typography.fontFamily', support_path: 'typography.fontFamily', theme_path: 'settings.typography.fontFamilies' },
  { control: 'layout.contentSize', support_path: 'layout', theme_path: 'settings.layout.contentSize' },
  { control: 'layout.wideSize', support_path: 'layout', theme_path: 'settings.layout.wideSize' },
];

const TOKEN_RULES = [
  { design_token: 'color.palette', theme_json_path: 'settings.color.palette', block_support_path: 'color' },
  { design_token: 'color.gradients', theme_json_path: 'settings.color.gradients', block_support_path: 'color.gradients' },
  { design_token: 'spacing.scale', theme_json_path: 'settings.spacing.spacingScale', block_support_path: 'spacing' },
  { design_token: 'typography.fontSizes', theme_json_path: 'settings.typography.fontSizes', block_support_path: 'typography.fontSize' },
  { design_token: 'typography.fontFamilies', theme_json_path: 'settings.typography.fontFamilies', block_support_path: 'typography.fontFamily' },
  { design_token: 'layout.contentSize', theme_json_path: 'settings.layout.contentSize', block_support_path: 'layout' },
  { design_token: 'layout.wideSize', theme_json_path: 'settings.layout.wideSize', block_support_path: 'layout' },
];

function parseArgs(argv) {
  const args = {
    registry: path.join(skillRoot(), 'references', 'blocks', 'registry.yaml'),
    baseContext: path.join(skillRoot(), 'references', 'theme', 'base_theme_context.json'),
    runtimeContext: path.join(skillRoot(), 'references', 'theme', 'runtime_theme_context.json'),
    allowNetwork: false,
  };

  for (let i = 2; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--registry') args.registry = argv[++i];
    else if (arg === '--base-context') args.baseContext = argv[++i];
    else if (arg === '--runtime-context') args.runtimeContext = argv[++i];
    else if (arg === '--allow-network') args.allowNetwork = true;
  }

  return args;
}

async function fetchJson(url) {
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`HTTP ${response.status} while fetching ${url}`);
  }
  return response.json();
}

async function loadBlockJson(entry, allowNetwork) {
  const sourceType = entry.source_type;
  const blockJsonPath = entry.block_json_path;
  if (!blockJsonPath) throw new Error(`Missing block_json_path for ${entry.block_name}`);

  if (sourceType === 'wp-core' || sourceType === 'local-path') {
    const sourcePath = path.isAbsolute(blockJsonPath)
      ? blockJsonPath
      : path.join(skillRoot(), blockJsonPath);
    if (!fs.existsSync(sourcePath)) {
      throw new Error(`Block source not found: ${sourcePath}`);
    }
    return JSON.parse(fs.readFileSync(sourcePath, 'utf8'));
  }

  if (sourceType === 'git-repo') {
    const { owner, repo, ref } = parseSourceRef(entry.source_ref || '');
    const cachePath = path.join(
      skillRoot(),
      'references',
      'blocks',
      'sources',
      'custom',
      `${owner}__${repo}__${ref}`,
      blockJsonPath
    );

    if (fs.existsSync(cachePath)) {
      return JSON.parse(fs.readFileSync(cachePath, 'utf8'));
    }

    if (!allowNetwork) {
      throw new Error(`No cached git block source found at ${cachePath}; run with --allow-network`);
    }

    const url = `https://raw.githubusercontent.com/${owner}/${repo}/${ref}/${blockJsonPath}`;
    const payload = await fetchJson(url);
    fs.mkdirSync(path.dirname(cachePath), { recursive: true });
    fs.writeFileSync(cachePath, `${JSON.stringify(payload, null, 2)}\n`, 'utf8');
    return payload;
  }

  throw new Error(`Unsupported source_type '${sourceType}'`);
}

function controlMatrix(supports, contextSettings) {
  return CONTROL_CATALOG.map((spec) => {
    const blockSupportEnabled = hasTruthyPath(supports, spec.support_path) || hasTruthyPath({ root: supports }, `root.${spec.support_path}`);
    const themeSettingEnabled = hasTruthyPath(contextSettings, spec.theme_path);
    return {
      control: spec.control,
      requires_block_support: spec.support_path,
      requires_theme_setting: spec.theme_path,
      block_support_enabled: blockSupportEnabled,
      theme_setting_enabled: themeSettingEnabled,
      available: Boolean(blockSupportEnabled && themeSettingEnabled),
    };
  });
}

function themeGatingMatrix(matrix) {
  return matrix.map((item) => ({
    control: item.control,
    blocked_by: [
      ...(item.block_support_enabled ? [] : ['block_support']),
      ...(item.theme_setting_enabled ? [] : ['theme_setting']),
    ],
    available: item.available,
  }));
}

function layoutInteractions(blockName, supports, contextSettings) {
  const out = [];
  if (hasTruthyPath(supports, 'layout')) {
    out.push({
      interaction: 'layout.width_constraints',
      description: 'Block can participate in content/wide width layout constraints.',
      content_size: getByPath(contextSettings, 'settings.layout.contentSize'),
      wide_size: getByPath(contextSettings, 'settings.layout.wideSize'),
    });
  }
  if (hasTruthyPath(supports, 'spacing.blockGap')) {
    out.push({
      interaction: 'spacing.blockGap',
      description: 'Block gap follows theme spacing settings and layout context.',
      block_gap_tokens: getByPath(contextSettings, 'settings.spacing.spacingScale'),
    });
  }
  if (!out.length) {
    out.push({
      interaction: 'none',
      description: `No special layout interactions detected for ${blockName}.`,
    });
  }
  return out;
}

function tokenMapping(supports, contextSettings) {
  return TOKEN_RULES.map((rule) => ({
    design_token: rule.design_token,
    theme_json_path: rule.theme_json_path,
    block_support_path: rule.block_support_path,
    theme_value_present: getByPath(contextSettings, rule.theme_json_path) !== undefined,
    block_support_enabled:
      hasTruthyPath(supports, rule.block_support_path) || hasTruthyPath({ root: supports }, `root.${rule.block_support_path}`),
    notes: 'Use when block support and theme token are both available.',
  }));
}

function runtimeNotes(baseContext, runtimeContext) {
  const notes = [
    'Resolve base context first (default+blocks+theme) before block-level recommendations.',
    'Runtime context may include user-origin Global Styles overrides.',
  ];
  if (JSON.stringify(baseContext.settings || {}) !== JSON.stringify(runtimeContext.settings || {})) {
    notes.push('Runtime settings differ from base settings; prefer runtime values for final implementation advice.');
  }
  if (JSON.stringify(baseContext.styles || {}) !== JSON.stringify(runtimeContext.styles || {})) {
    notes.push('Runtime styles differ from base styles; user overrides are present or partially applied.');
  }
  if (baseContext.source_mode !== 'wp-cli') {
    notes.push('Context confidence reduced because WP-CLI merged origins were not used.');
  }
  return notes;
}

function strictFallbackPolicy() {
  return {
    allow_custom_class: {
      allowed: false,
      conditions: [
        'Only when required selector hooks are unavailable via block supports and theme settings.',
        'Document why block wrapper and style engine output cannot satisfy requirement.',
      ],
    },
    allow_custom_css: {
      allowed: false,
      conditions: [
        'Only when design cannot be expressed through block attributes/supports and theme.json tokens.',
        'Include explicit mapping attempt showing unavailable controls.',
      ],
    },
    allow_custom_js: {
      allowed: false,
      conditions: [
        'Only for behavior not available through block supports or native APIs.',
        'Include accessibility and performance rationale.',
      ],
    },
  };
}

function profilePaths(blockName, kind) {
  const [namespace, slug] = blockName.split('/');
  if (kind === 'core') {
    return {
      jsonPath: path.join(skillRoot(), 'references', 'blocks', 'core', `${slug}.json`),
      mdPath: path.join(skillRoot(), 'references', 'blocks', 'core', `${slug}.md`),
    };
  }

  return {
    jsonPath: path.join(skillRoot(), 'references', 'blocks', 'custom', namespace, `${slug}.json`),
    mdPath: path.join(skillRoot(), 'references', 'blocks', 'custom', namespace, `${slug}.md`),
  };
}

function toMarkdown(profile) {
  const lines = [];
  lines.push(`# ${profile.block_name}`);
  lines.push('');
  lines.push('## Attributes');
  lines.push('');

  const attrs = profile.attributes || {};
  const attrKeys = Object.keys(attrs);
  if (!attrKeys.length) {
    lines.push('- None');
  } else {
    for (const key of attrKeys) {
      lines.push(`- \`${key}\`: \`${JSON.stringify(attrs[key])}\``);
    }
  }

  lines.push('');
  lines.push('## Supports');
  lines.push('');
  lines.push('```json');
  lines.push(JSON.stringify(profile.supports || {}, null, 2));
  lines.push('```');

  lines.push('');
  lines.push('## Editor Controls Matrix');
  lines.push('');
  for (const item of profile.editor_controls_matrix || []) {
    lines.push(
      `- \`${item.control}\`: available=${item.available}, requires_block_support=\`${item.requires_block_support}\`, requires_theme_setting=\`${item.requires_theme_setting}\``
    );
  }

  lines.push('');
  lines.push('## Runtime Override Notes');
  lines.push('');
  for (const note of profile.runtime_override_notes || []) {
    lines.push(`- ${note}`);
  }

  lines.push('');
  lines.push('## Fallback Policy');
  lines.push('');
  lines.push('```json');
  lines.push(JSON.stringify(profile.fallback_policy || {}, null, 2));
  lines.push('```');

  lines.push('');
  lines.push('## Examples');
  lines.push('');
  for (const ex of profile.examples || []) {
    lines.push(`- ${ex.scenario}`);
    for (const step of ex.steps || []) {
      lines.push(`  - ${step}`);
    }
  }

  return `${lines.join('\n')}\n`;
}

function displayName(blockName, title) {
  if (title) return title;
  const slug = blockName.split('/')[1];
  return slug
    .split('-')
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ');
}

async function main() {
  const args = parseArgs(process.argv);
  const registry = loadRegistry(path.resolve(args.registry));
  const baseContext = loadJsonFile(path.resolve(args.baseContext), { settings: {}, styles: {}, source_mode: 'none' });
  const runtimeContext = loadJsonFile(path.resolve(args.runtimeContext), { settings: {}, styles: {}, source_mode: 'none' });

  const contextSettings = { settings: baseContext.settings || {} };

  let generated = 0;
  let skipped = 0;

  for (const entry of registry.blocks) {
    if (entry.status !== 'active') {
      skipped += 1;
      continue;
    }

    const blockName = ensureBlockName(entry.block_name);

    let blockJson;
    try {
      blockJson = await loadBlockJson(entry, args.allowNetwork);
    } catch (err) {
      console.warn(`[WARN] Skipping ${blockName}: ${err.message}`);
      skipped += 1;
      continue;
    }

    const supports = typeof blockJson.supports === 'object' && blockJson.supports ? blockJson.supports : {};
    const attributes = typeof blockJson.attributes === 'object' && blockJson.attributes ? blockJson.attributes : {};

    const editorMatrix = controlMatrix(supports, contextSettings);
    const profile = {
      block_name: blockName,
      title: displayName(blockName, blockJson.title),
      description: blockJson.description || '',
      attributes,
      supports,
      editor_controls_matrix: editorMatrix,
      theme_gating_matrix: themeGatingMatrix(editorMatrix),
      layout_interactions: layoutInteractions(blockName, supports, contextSettings),
      token_mapping: tokenMapping(supports, contextSettings),
      runtime_override_notes: runtimeNotes(baseContext, runtimeContext),
      fallback_policy: strictFallbackPolicy(),
      examples: [
        {
          scenario: `Apply design tokens to ${blockName} without custom CSS`,
          steps: [
            'Confirm control availability in editor_controls_matrix.',
            'Choose matching theme token from token_mapping.',
            'Set block attributes first and evaluate fallback policy only if required.',
          ],
        },
      ],
    };

    const { jsonPath, mdPath } = profilePaths(blockName, entry.kind || 'custom');
    saveJsonFile(jsonPath, profile);
    fs.mkdirSync(path.dirname(mdPath), { recursive: true });
    fs.writeFileSync(mdPath, toMarkdown(profile), 'utf8');
    generated += 1;
  }

  console.log(`[OK] Generated ${generated} block profile(s)`);
  console.log(`[OK] Skipped ${skipped} entry/entries`);
}

main().catch((err) => {
  console.error(`[ERROR] ${err.message}`);
  process.exit(1);
});
