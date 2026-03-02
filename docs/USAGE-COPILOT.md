# Copilot Usage

Use the VS Code/Copilot target in the skillpack installer.

## Install

Build skills:

```bash
node shared/scripts/skillpack-build.mjs
```

Install into a repository:

```bash
node shared/scripts/skillpack-install.mjs --dest=/path/to/project --targets=vscode
```

Install globally for your user account:

```bash
node shared/scripts/skillpack-install.mjs --global --targets=copilot-global
```

npx option:

```bash
npx --yes -p github:sagarnasit/wp-blocks-agent-skills wp-block-skills-install --dest=/path/to/project --targets=vscode
```

See installation scopes in `docs/INSTALL-LEVELS.md`.
