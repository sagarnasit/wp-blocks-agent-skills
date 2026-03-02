# Install

## Requirements

- Node.js 20+
- Optional: WP-CLI for high-confidence context resolution
- Optional: WordPress site URL + credentials for REST fallback mode

## Clone and bootstrap

```bash
git clone git@github.com:sagarnasit/wp-blocks-agent-skills.git
cd wp-blocks-agent-skills
```

## Build artifacts

```bash
npm run rebuild
```

This command requires outbound internet to download latest WordPress source.

## Sync latest core blocks from wordpress.org (default)

```bash
node skills/wp-block-theme-block-advisor/scripts/sync_core_blocks.js --wp-version wp-latest-stable
```

Optional local override:

```bash
node skills/wp-block-theme-block-advisor/scripts/sync_core_blocks.js \
  --wp-source /absolute/path/to/wordpress \
  --wp-version wp-latest-stable
```

Fast rebuild without re-sync:

```bash
npm run rebuild:fast
```
