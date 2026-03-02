#!/usr/bin/env node

import fs from 'node:fs';
import path from 'node:path';

const repoRoot = process.cwd();
const skillsRoot = path.join(repoRoot, 'skills');
const outRoot = path.join(repoRoot, '.skillpack', 'dist');
const outSkillsRoot = path.join(outRoot, 'skills');

function parseArgs(argv) {
  const args = {
    clean: true,
    out: outRoot,
  };

  for (let i = 2; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--no-clean') args.clean = false;
    else if (arg === '--clean') args.clean = true;
    else if (arg.startsWith('--out=')) args.out = path.resolve(arg.split('=')[1]);
    else if (arg === '--out') args.out = path.resolve(argv[++i]);
  }

  return args;
}

function listSkills() {
  if (!fs.existsSync(skillsRoot)) return [];
  const entries = fs.readdirSync(skillsRoot, { withFileTypes: true });
  return entries
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
    .filter((name) => fs.existsSync(path.join(skillsRoot, name, 'SKILL.md')))
    .sort();
}

function buildManifest(skills, outputPath) {
  const manifest = {
    version: 1,
    built_at: new Date().toISOString(),
    source: {
      repo: 'sagarnasit/wp-blocks-agent-skills',
    },
    skills: skills.map((name) => ({
      name,
      path: `skills/${name}`,
    })),
  };
  fs.writeFileSync(outputPath, `${JSON.stringify(manifest, null, 2)}\n`, 'utf8');
}

function main() {
  const args = parseArgs(process.argv);
  const resolvedOutRoot = args.out;
  const resolvedOutSkillsRoot = path.join(resolvedOutRoot, 'skills');

  if (args.clean && fs.existsSync(resolvedOutRoot)) {
    fs.rmSync(resolvedOutRoot, { recursive: true, force: true });
  }

  fs.mkdirSync(resolvedOutSkillsRoot, { recursive: true });

  const skills = listSkills();
  if (!skills.length) {
    throw new Error('No skill folders with SKILL.md were found under ./skills');
  }

  for (const name of skills) {
    const src = path.join(skillsRoot, name);
    const dest = path.join(resolvedOutSkillsRoot, name);
    fs.cpSync(src, dest, { recursive: true });
  }

  const manifestPath = path.join(resolvedOutRoot, 'manifest.json');
  buildManifest(skills, manifestPath);

  console.log(`[OK] Built ${skills.length} skills to ${resolvedOutSkillsRoot}`);
  console.log(`[OK] Manifest: ${manifestPath}`);
  for (const name of skills) {
    console.log(`- ${name}`);
  }
}

try {
  main();
} catch (error) {
  console.error(`[ERROR] ${error.message}`);
  process.exit(1);
}
