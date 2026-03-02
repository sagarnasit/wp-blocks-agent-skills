#!/usr/bin/env node

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const repoRoot = process.cwd();
const builtSkillsRoot = path.join(repoRoot, '.skillpack', 'dist', 'skills');
const sourceSkillsRoot = path.join(repoRoot, 'skills');

const targetResolvers = {
  codex: ({ dest }) => path.join(dest, '.codex', 'skills'),
  vscode: ({ dest }) => path.join(dest, '.github', 'skills'),
  claude: ({ dest }) => path.join(dest, '.claude', 'skills'),
  copilot: ({ dest }) => path.join(dest, '.github', 'skills'),

  'codex-global': () => path.join(os.homedir(), '.codex', 'skills'),
  'vscode-global': () => path.join(os.homedir(), '.copilot', 'skills'),
  'claude-global': () => path.join(os.homedir(), '.claude', 'skills'),
  'copilot-global': () => path.join(os.homedir(), '.copilot', 'skills'),
};

const targetAliases = {
  cursor: 'vscode',
  'cursor-global': 'vscode-global',
};

function parseArgs(argv) {
  const args = {
    global: false,
    dest: '',
    targets: '',
    skills: '',
    list: false,
    dryRun: false,
    force: false,
    from: '',
  };

  for (let i = 2; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--global') args.global = true;
    else if (arg === '--list') args.list = true;
    else if (arg === '--dry-run') args.dryRun = true;
    else if (arg === '--force') args.force = true;
    else if (arg.startsWith('--dest=')) args.dest = arg.split('=')[1];
    else if (arg === '--dest') args.dest = argv[++i];
    else if (arg.startsWith('--targets=')) args.targets = arg.split('=')[1];
    else if (arg === '--targets') args.targets = argv[++i];
    else if (arg.startsWith('--skills=')) args.skills = arg.split('=')[1];
    else if (arg === '--skills') args.skills = argv[++i];
    else if (arg.startsWith('--from=')) args.from = arg.split('=')[1];
    else if (arg === '--from') args.from = argv[++i];
  }

  return args;
}

function normalizeTarget(name) {
  const trimmed = String(name || '').trim().toLowerCase();
  return targetAliases[trimmed] || trimmed;
}

function availableSkills(root) {
  if (!fs.existsSync(root)) return [];
  return fs
    .readdirSync(root, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
    .filter((name) => fs.existsSync(path.join(root, name, 'SKILL.md')))
    .sort();
}

function parseCsv(csv) {
  if (!csv) return [];
  return csv
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean);
}

function resolveTargets(args) {
  let targets = parseCsv(args.targets).map(normalizeTarget);

  if (!targets.length) {
    if (args.global) {
      targets = ['claude-global'];
    } else {
      targets = ['codex', 'vscode', 'claude'];
    }
  }

  if (args.global) {
    targets = targets.map((target) => {
      if (target.endsWith('-global')) return target;
      const mapped = `${target}-global`;
      return targetResolvers[mapped] ? mapped : target;
    });
  }

  for (const target of targets) {
    if (!targetResolvers[target]) {
      throw new Error(`Unknown target: ${target}`);
    }
  }

  return [...new Set(targets)];
}

function resolveSkillRoot(args) {
  if (args.from) {
    const explicit = path.resolve(args.from);
    if (!fs.existsSync(explicit)) throw new Error(`--from path not found: ${explicit}`);
    return explicit;
  }

  if (fs.existsSync(builtSkillsRoot)) return builtSkillsRoot;
  return sourceSkillsRoot;
}

function ensureDir(dirPath, dryRun) {
  if (dryRun) return;
  fs.mkdirSync(dirPath, { recursive: true });
}

function installSkill({ src, dest, force, dryRun }) {
  if (fs.existsSync(dest)) {
    if (!force) return 'exists';
    if (!dryRun) fs.rmSync(dest, { recursive: true, force: true });
  }
  if (!dryRun) fs.cpSync(src, dest, { recursive: true });
  return 'installed';
}

function main() {
  const args = parseArgs(process.argv);
  const skillRoot = resolveSkillRoot(args);
  const skills = availableSkills(skillRoot);

  if (!skills.length) {
    throw new Error(`No skills available in ${skillRoot}`);
  }

  if (args.list) {
    console.log('[OK] Available skills:');
    for (const name of skills) console.log(`- ${name}`);
    return;
  }

  const selectedSkills = parseCsv(args.skills);
  const installSkills = selectedSkills.length
    ? selectedSkills.filter((name) => skills.includes(name))
    : skills;

  if (selectedSkills.length && !installSkills.length) {
    throw new Error(`None of the requested skills exist in ${skillRoot}`);
  }

  const targets = resolveTargets(args);
  const resolvedDest = args.dest ? path.resolve(args.dest) : process.cwd();

  for (const target of targets) {
    const targetPath = targetResolvers[target]({ dest: resolvedDest });
    ensureDir(targetPath, args.dryRun);
    console.log(`[OK] Target ${target}: ${targetPath}`);

    for (const skill of installSkills) {
      const src = path.join(skillRoot, skill);
      const dest = path.join(targetPath, skill);
      const result = installSkill({ src, dest, force: args.force, dryRun: args.dryRun });
      if (result === 'exists') {
        console.log(`- skipped (exists): ${skill}`);
      } else {
        console.log(`- installed: ${skill}`);
      }
    }
  }

  if (args.dryRun) {
    console.log('[OK] Dry run complete (no files were written).');
  }
}

try {
  main();
} catch (error) {
  console.error(`[ERROR] ${error.message}`);
  process.exit(1);
}
