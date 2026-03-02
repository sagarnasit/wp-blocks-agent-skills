# Installation Levels: Claude, Codex, Copilot

This project follows the WordPress `agent-skills` pattern:
- build: `shared/scripts/skillpack-build.mjs`
- install: `shared/scripts/skillpack-install.mjs`

## 1) Build first

```bash
node shared/scripts/skillpack-build.mjs
```

npx option:

```bash
npx --yes -p github:sagarnasit/wp-blocks-agent-skills wp-block-skills-build
```

gh option:

```bash
gh repo clone sagarnasit/wp-blocks-agent-skills /tmp/wp-blocks-agent-skills -- --depth 1
node /tmp/wp-blocks-agent-skills/shared/scripts/skillpack-build.mjs
```

## 2) Install options by level and agent

### A) Local project install (Codex + Copilot/VS Code + Claude)

```bash
node shared/scripts/skillpack-install.mjs --dest=/path/to/project --targets=codex,vscode,claude
```

Equivalent npx:

```bash
npx --yes -p github:sagarnasit/wp-blocks-agent-skills wp-block-skills-install \
  --dest=/path/to/project --targets=codex,vscode,claude
```

Equivalent gh:

```bash
node /tmp/wp-blocks-agent-skills/shared/scripts/skillpack-install.mjs \
  --dest=/path/to/project --targets=codex,vscode,claude
```

### B) User/global install: Claude default

```bash
node shared/scripts/skillpack-install.mjs --global
```

This maps to `~/.claude/skills`.

### C) User/global install: Codex

```bash
node shared/scripts/skillpack-install.mjs --global --targets=codex-global
```

This maps to `~/.codex/skills`.

### D) User/global install: Copilot

```bash
node shared/scripts/skillpack-install.mjs --global --targets=copilot-global
```

This maps to `~/.copilot/skills`.

## 3) Useful install flags

- `--list` list available skills
- `--skills=wp-core-group-block,wp-core-paragraph-block` install only selected skills
- `--dry-run` preview actions without writing
- `--force` overwrite existing installed skill folders

Examples:

```bash
node shared/scripts/skillpack-install.mjs --list
node shared/scripts/skillpack-install.mjs --dest=/path/to/project --targets=codex --skills=wp-core-group-block
node shared/scripts/skillpack-install.mjs --dest=/path/to/project --targets=vscode,claude --dry-run
```
