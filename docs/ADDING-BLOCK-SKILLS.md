# Adding New Block Skills

This project is registry-driven. Never hardcode block lists in scripts.

## One-command skill scaffolding (recommended)

Create registry entry/profile stubs + dedicated skill folder + agent metadata + Codex prompt template.
For `--kind core`, this command syncs latest WordPress source from wordpress.org automatically before scaffolding:

```bash
npm run create:block-skill -- \
  --block core/quote \
  --kind core \
  --owner core
```

For custom local block:

```bash
npm run create:block-skill -- \
  --block myplugin/hero \
  --kind custom \
  --local-path /absolute/path/to/myplugin/blocks/hero \
  --block-json-path block.json \
  --owner myplugin
```

For custom git block:

```bash
npm run create:block-skill -- \
  --block myplugin/hero \
  --kind custom \
  --git-repo owner/repo \
  --git-ref v1.4.2 \
  --block-json-path blocks/hero/block.json \
  --owner myplugin
```

Notes:
- Use `--overwrite` to refresh an existing dedicated skill.
- Use `--skill-name <custom-name>` to override generated skill folder/name.
- Use `--skip-codex-prompt` to skip creating `dist/codex/<skill-name>.prompt.md`.
- Use `--skip-online-sync` if you explicitly want to skip auto-sync for core blocks.
- Auto-sync requires internet access to `wordpress.org`.

## 1) Add a new core block (manual flow)

Prerequisite: sync core block sources.

```bash
node skills/wp-block-theme-block-advisor/scripts/sync_core_blocks.js --wp-version wp-latest-stable
```

Add block entry:

```bash
node skills/wp-block-theme-block-advisor/scripts/add_block_skill.js \
  --block core/query \
  --kind core \
  --status active \
  --owner core
```

Rebuild and validate:

```bash
node skills/wp-block-theme-block-advisor/scripts/rebuild_all.js --skip-sync
```

## 2) Add a custom block from local path

```bash
node skills/wp-block-theme-block-advisor/scripts/add_block_skill.js \
  --block myplugin/hero \
  --kind custom \
  --local-path /absolute/path/to/myplugin/blocks/hero \
  --block-json-path block.json \
  --status experimental \
  --owner myplugin
```

Then rebuild:

```bash
node skills/wp-block-theme-block-advisor/scripts/rebuild_all.js --skip-sync
```

## 3) Add a custom block from GitHub

```bash
node skills/wp-block-theme-block-advisor/scripts/add_block_skill.js \
  --block myplugin/hero \
  --kind custom \
  --git-repo owner/repo \
  --git-ref v1.4.2 \
  --block-json-path blocks/hero/block.json \
  --status active \
  --owner myplugin
```

Build with network fetch enabled if cache is empty:

```bash
node skills/wp-block-theme-block-advisor/scripts/build_block_profiles.js --allow-network
```

## 4) Deprecate a block

Edit `skills/wp-block-theme-block-advisor/references/blocks/registry.yaml` and set:

- `status: deprecated`

Then rebuild to keep generated profiles aligned with active set.
