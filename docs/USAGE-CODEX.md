# Codex Usage

## Install (WordPress skillpack pattern)

Build skills:

```bash
node shared/scripts/skillpack-build.mjs
```

Install into a project workspace:

```bash
node shared/scripts/skillpack-install.mjs --dest=/path/to/project --targets=codex
```

Install for user/global codex profile:

```bash
node shared/scripts/skillpack-install.mjs --global --targets=codex-global
```

npx option:

```bash
npx --yes -p github:sagarnasit/wp-blocks-agent-skills wp-block-skills-install --global --targets=codex-global
```

## Prompt pattern

- `Use $wp-block-theme-block-advisor for core/group. Implement this hero layout with theme tokens and no custom CSS.`
- `Use $wp-core-group-block to map this container design to core/group controls before fallback.`
- `Use $wp-core-paragraph-block to map typography and spacing to runtime tokens.`

See installation scopes in `docs/INSTALL-LEVELS.md`.
