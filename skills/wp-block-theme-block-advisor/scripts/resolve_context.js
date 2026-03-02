#!/usr/bin/env node

const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const { spawnSync } = require('node:child_process');

const { deepMerge, saveJsonFile, skillRoot } = require('./common');

function parseArgs(argv) {
  const args = {
    wpPath: '',
    wpCli: 'wp',
    wpUrl: '',
    restUsername: '',
    restAppPassword: '',
    restBearerToken: '',
    themesDir: '',
    activeStylesheet: '',
    parentTemplate: '',
    outputDir: path.join(skillRoot(), 'references', 'theme'),
  };

  for (let i = 2; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--wp-path') args.wpPath = argv[++i];
    else if (arg === '--wp-cli') args.wpCli = argv[++i];
    else if (arg === '--wp-url') args.wpUrl = argv[++i];
    else if (arg === '--rest-username') args.restUsername = argv[++i];
    else if (arg === '--rest-app-password') args.restAppPassword = argv[++i];
    else if (arg === '--rest-bearer-token') args.restBearerToken = argv[++i];
    else if (arg === '--themes-dir') args.themesDir = argv[++i];
    else if (arg === '--active-stylesheet') args.activeStylesheet = argv[++i];
    else if (arg === '--parent-template') args.parentTemplate = argv[++i];
    else if (arg === '--output-dir') args.outputDir = argv[++i];
  }

  return args;
}

function runWpCliContext(wpCli, wpPath) {
  const php = `<?php
$stylesheet = function_exists('get_option') ? get_option('stylesheet') : null;
$template = function_exists('get_option') ? get_option('template') : null;
$base_settings = array();
$base_styles = array();
$runtime_settings = array();
$runtime_styles = array();
if ( class_exists( 'WP_Theme_JSON_Resolver' ) ) {
  $base_obj = WP_Theme_JSON_Resolver::get_merged_data( 'theme' );
  if ( $base_obj ) {
    if ( method_exists( $base_obj, 'get_settings' ) ) $base_settings = $base_obj->get_settings();
    if ( method_exists( $base_obj, 'get_styles' ) ) $base_styles = $base_obj->get_styles();
  }
  $runtime_obj = WP_Theme_JSON_Resolver::get_merged_data( 'custom' );
  if ( $runtime_obj ) {
    if ( method_exists( $runtime_obj, 'get_settings' ) ) $runtime_settings = $runtime_obj->get_settings();
    if ( method_exists( $runtime_obj, 'get_styles' ) ) $runtime_styles = $runtime_obj->get_styles();
  }
}
if ( empty($base_settings) && function_exists('wp_get_global_settings') ) $base_settings = wp_get_global_settings();
if ( empty($runtime_settings) && function_exists('wp_get_global_settings') ) $runtime_settings = wp_get_global_settings();
if ( empty($base_styles) && function_exists('wp_get_global_styles') ) $base_styles = wp_get_global_styles();
if ( empty($runtime_styles) && function_exists('wp_get_global_styles') ) $runtime_styles = wp_get_global_styles();
echo wp_json_encode(array(
  'active_stylesheet' => $stylesheet,
  'parent_template' => $template,
  'base' => array('settings' => $base_settings, 'styles' => $base_styles),
  'runtime' => array('settings' => $runtime_settings, 'styles' => $runtime_styles)
));
`;

  const tmp = path.join(os.tmpdir(), `resolve-context-${Date.now()}.php`);
  fs.writeFileSync(tmp, php, 'utf8');

  const proc = spawnSync(wpCli, [`--path=${wpPath}`, 'eval-file', tmp], {
    encoding: 'utf8',
  });

  fs.rmSync(tmp, { force: true });

  if (proc.status !== 0) return null;
  const stdout = String(proc.stdout || '').trim();
  if (!stdout) return null;

  try {
    return JSON.parse(stdout);
  } catch (_err) {
    return null;
  }
}

function authHeaders(args) {
  const headers = { Accept: 'application/json' };
  if (args.restBearerToken) {
    headers.Authorization = `Bearer ${args.restBearerToken}`;
    return headers;
  }
  if (args.restUsername && args.restAppPassword) {
    const token = Buffer.from(`${args.restUsername}:${args.restAppPassword}`, 'utf8').toString('base64');
    headers.Authorization = `Basic ${token}`;
  }
  return headers;
}

async function fetchJson(url, headers) {
  try {
    const response = await fetch(url, { headers });
    const text = await response.text();
    const payload = text ? JSON.parse(text) : null;
    return { payload, status: response.status, error: null };
  } catch (error) {
    return { payload: null, status: null, error: error.message };
  }
}

async function resolveRestContext(args) {
  if (!args.wpUrl) return null;

  const headers = authHeaders(args);
  const warnings = [];
  let permissionsOk = true;
  let stylesheet = args.activeStylesheet || '';
  let parentTemplate = args.parentTemplate || '';

  const themesRes = await fetchJson(`${args.wpUrl.replace(/\/$/, '')}/wp-json/wp/v2/themes?context=edit`, headers);
  if ([401, 403].includes(themesRes.status)) permissionsOk = false;
  if (Array.isArray(themesRes.payload)) {
    const active = themesRes.payload.find((item) => item && item.status === 'active');
    if (active) {
      stylesheet = String(active.stylesheet || stylesheet || '');
      parentTemplate = String(active.template || parentTemplate || '');
    }
  } else {
    warnings.push('Unable to detect active theme via REST themes endpoint.');
  }

  if (!stylesheet) return null;

  const baseRes = await fetchJson(
    `${args.wpUrl.replace(/\/$/, '')}/wp-json/wp/v2/global-styles/themes/${encodeURIComponent(stylesheet)}?context=edit`,
    headers
  );
  if ([401, 403].includes(baseRes.status)) permissionsOk = false;
  if (!baseRes.payload || typeof baseRes.payload !== 'object') {
    warnings.push('Failed to resolve base context from REST global styles theme endpoint.');
    return null;
  }

  const baseSettings = baseRes.payload.settings || {};
  const baseStyles = baseRes.payload.styles || {};

  let runtimeSettings = baseSettings;
  let runtimeStyles = baseStyles;

  const runtimeRes = await fetchJson(`${args.wpUrl.replace(/\/$/, '')}/wp-json/wp/v2/global-styles?context=edit`, headers);
  if ([401, 403].includes(runtimeRes.status)) permissionsOk = false;
  if (Array.isArray(runtimeRes.payload) && runtimeRes.payload.length) {
    const match = runtimeRes.payload[0];
    runtimeSettings = match.settings || runtimeSettings;
    runtimeStyles = match.styles || runtimeStyles;
    warnings.push('Runtime context from REST may exclude user-origin overrides depending on permissions.');
  } else {
    warnings.push('Runtime overrides unavailable via REST; runtime mirrors base context.');
  }

  return {
    active_stylesheet: stylesheet,
    parent_template: parentTemplate || null,
    base: { settings: baseSettings, styles: baseStyles },
    runtime: { settings: runtimeSettings, styles: runtimeStyles },
    permissions_ok: permissionsOk,
    warnings,
  };
}

function parseParentTemplateFromStyleCss(themeDir) {
  const stylePath = path.join(themeDir, 'style.css');
  if (!fs.existsSync(stylePath)) return null;
  const lines = fs.readFileSync(stylePath, 'utf8').split('\n');
  for (const line of lines) {
    const match = line.match(/^\s*Template\s*:\s*(.+?)\s*$/i);
    if (match) return match[1].trim();
  }
  return null;
}

function readThemeJson(themeDir) {
  const filePath = path.join(themeDir, 'theme.json');
  if (!fs.existsSync(filePath)) return {};
  try {
    return JSON.parse(fs.readFileSync(filePath, 'utf8'));
  } catch (_err) {
    return {};
  }
}

function resolveStaticContext(args) {
  if (!args.themesDir) return null;

  const themesDir = path.resolve(args.themesDir);
  if (!fs.existsSync(themesDir)) return null;

  const warnings = [];
  let stylesheet = args.activeStylesheet || '';
  let parentTemplate = args.parentTemplate || '';

  if (!stylesheet) {
    const dirs = fs
      .readdirSync(themesDir, { withFileTypes: true })
      .filter((d) => d.isDirectory())
      .map((d) => d.name)
      .sort();

    for (const dir of dirs) {
      if (fs.existsSync(path.join(themesDir, dir, 'theme.json'))) {
        stylesheet = dir;
        warnings.push(`No active stylesheet provided. Using static fallback '${dir}'.`);
        break;
      }
    }
  }

  if (!stylesheet) return null;

  const childDir = path.join(themesDir, stylesheet);
  if (!fs.existsSync(childDir)) return null;

  if (!parentTemplate) {
    parentTemplate = parseParentTemplateFromStyleCss(childDir) || '';
  }

  const childTheme = readThemeJson(childDir);
  let parentTheme = {};

  if (parentTemplate && parentTemplate !== stylesheet) {
    parentTheme = readThemeJson(path.join(themesDir, parentTemplate));
    if (!Object.keys(parentTheme).length) {
      warnings.push(`Parent template '${parentTemplate}' declared but parent theme.json not found.`);
    }
  }

  const merged = deepMerge(parentTheme, childTheme);
  const settings = merged.settings || {};
  const styles = merged.styles || {};

  warnings.push('Static mode cannot read user-origin global style overrides; runtime mirrors base context.');

  return {
    active_stylesheet: stylesheet,
    parent_template: parentTemplate || null,
    base: { settings, styles },
    runtime: { settings, styles },
    permissions_ok: true,
    warnings,
  };
}

function payload({ sourceMode, origins, activeStylesheet, parentTemplate, permissionsOk, confidence, warnings, settings, styles }) {
  return {
    source_mode: sourceMode,
    origins_included: origins,
    active_stylesheet: activeStylesheet || null,
    parent_template: parentTemplate || null,
    permissions_ok: Boolean(permissionsOk),
    confidence,
    warnings: warnings || [],
    settings: settings || {},
    styles: styles || {},
  };
}

async function main() {
  const args = parseArgs(process.argv);
  fs.mkdirSync(path.resolve(args.outputDir), { recursive: true });

  let resolved = null;
  let sourceMode = 'none';

  if (args.wpPath) {
    const cli = runWpCliContext(args.wpCli, path.resolve(args.wpPath));
    if (cli) {
      resolved = {
        active_stylesheet: cli.active_stylesheet,
        parent_template: cli.parent_template,
        base: cli.base || { settings: {}, styles: {} },
        runtime: cli.runtime || { settings: {}, styles: {} },
        permissions_ok: true,
        warnings: [],
      };
      sourceMode = 'wp-cli';
    }
  }

  if (!resolved) {
    const rest = await resolveRestContext(args);
    if (rest) {
      resolved = rest;
      sourceMode = 'rest';
    }
  }

  if (!resolved) {
    const statik = resolveStaticContext(args);
    if (statik) {
      resolved = statik;
      sourceMode = 'static';
    }
  }

  if (!resolved) {
    resolved = {
      active_stylesheet: args.activeStylesheet || null,
      parent_template: args.parentTemplate || null,
      base: { settings: {}, styles: {} },
      runtime: { settings: {}, styles: {} },
      permissions_ok: false,
      warnings: ['Unable to resolve WP-CLI, REST, or static theme context. Generated empty contexts.'],
    };
    sourceMode = 'none';
  }

  const confidenceMap = {
    'wp-cli': 0.95,
    rest: 0.75,
    static: 0.45,
    none: 0.1,
  };

  const baseSettings = resolved.base?.settings || {};
  const baseStyles = resolved.base?.styles || {};
  const runtimeSettings = resolved.runtime?.settings || {};
  const runtimeStyles = resolved.runtime?.styles || {};

  const runtimeOrigins = ['default', 'blocks', 'theme'];
  if (JSON.stringify(baseSettings) !== JSON.stringify(runtimeSettings) || JSON.stringify(baseStyles) !== JSON.stringify(runtimeStyles)) {
    runtimeOrigins.push('user');
  }

  const base = payload({
    sourceMode,
    origins: ['default', 'blocks', 'theme'],
    activeStylesheet: resolved.active_stylesheet,
    parentTemplate: resolved.parent_template,
    permissionsOk: resolved.permissions_ok,
    confidence: confidenceMap[sourceMode],
    warnings: resolved.warnings,
    settings: baseSettings,
    styles: baseStyles,
  });

  const runtime = payload({
    sourceMode,
    origins: runtimeOrigins,
    activeStylesheet: resolved.active_stylesheet,
    parentTemplate: resolved.parent_template,
    permissionsOk: resolved.permissions_ok,
    confidence: confidenceMap[sourceMode],
    warnings: resolved.warnings,
    settings: runtimeSettings,
    styles: runtimeStyles,
  });

  const basePath = path.join(path.resolve(args.outputDir), 'base_theme_context.json');
  const runtimePath = path.join(path.resolve(args.outputDir), 'runtime_theme_context.json');
  saveJsonFile(basePath, base);
  saveJsonFile(runtimePath, runtime);

  console.log(`[OK] Wrote base context: ${basePath}`);
  console.log(`[OK] Wrote runtime context: ${runtimePath}`);
  console.log(`[OK] source_mode=${sourceMode}, confidence=${confidenceMap[sourceMode]}`);
}

main().catch((err) => {
  console.error(`[ERROR] ${err.message}`);
  process.exit(1);
});
