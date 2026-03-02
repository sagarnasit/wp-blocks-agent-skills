# wp-blocks-agent-skills

WordPress block-theme skills for AI agents, with block-specific guidance, runtime style-context mapping, and installer tooling aligned to the WordPress `agent-skills` structure.

## Project structure

- `.github/` - CI workflows
- `docs/` - usage and installation docs
- `eval/harness/` - lightweight validation harness
- `shared/scripts/` - skillpack build/install scripts
- `skills/` - skill folders (`SKILL.md` + `agents/openai.yaml`)

## Build skillpack

```bash
node shared/scripts/skillpack-build.mjs
```

## Install skillpack

Install into a project (Codex + VS Code/Copilot + Claude):

```bash
node shared/scripts/skillpack-install.mjs --dest=/path/to/project --targets=codex,vscode,claude
```

Install globally for Claude (default global target):

```bash
node shared/scripts/skillpack-install.mjs --global
```

List available skills:

```bash
node shared/scripts/skillpack-install.mjs --list
```

## npx and gh options

npx:

```bash
npx --yes -p github:sagarnasit/wp-blocks-agent-skills wp-block-skills-build
npx --yes -p github:sagarnasit/wp-blocks-agent-skills wp-block-skills-install --list
```

gh:

```bash
gh repo clone sagarnasit/wp-blocks-agent-skills /tmp/wp-blocks-agent-skills -- --depth 1
node /tmp/wp-blocks-agent-skills/shared/scripts/skillpack-build.mjs
node /tmp/wp-blocks-agent-skills/shared/scripts/skillpack-install.mjs --list
```

## Docs

- `docs/INSTALL.md`
- `docs/INSTALL-LEVELS.md`
- `docs/USAGE-CODEX.md`
- `docs/USAGE-CLAUDE.md`
- `docs/USAGE-COPILOT.md`
- `docs/ADDING-BLOCK-SKILLS.md`
- `docs/CONTEXT-RESOLUTION.md`
