# Claude Usage

Use Claude's default `CLAUDE.md`/skills behavior with skillpack install targets.

## Install

Build skills:

```bash
node shared/scripts/skillpack-build.mjs
```

Install into a project:

```bash
node shared/scripts/skillpack-install.mjs --dest=/path/to/project --targets=claude
```

Install globally for your user account:

```bash
node shared/scripts/skillpack-install.mjs --global --targets=claude-global
```

npx option:

```bash
npx --yes -p github:sagarnasit/wp-blocks-agent-skills wp-block-skills-install --global --targets=claude-global
```

See installation scopes in `docs/INSTALL-LEVELS.md`.
