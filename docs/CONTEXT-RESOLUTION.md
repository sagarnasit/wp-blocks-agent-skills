# Context Resolution

`resolve_context.js` generates two files:

- `base_theme_context.json`: merged `default -> blocks -> theme`
- `runtime_theme_context.json`: merged `default -> blocks -> theme -> user` when available

## Priority order

1. WP-CLI mode
- Use `WP_Theme_JSON_Resolver` merged data.
- Highest confidence.

2. REST mode
- Use global styles/theme endpoints.
- Requires appropriate permissions.

3. Static file mode
- Parse child and parent `theme.json`.
- Cannot resolve DB user overrides.

4. Empty fallback
- If all methods fail, contexts are emitted with warnings and low confidence.

## Required metadata fields

Every context output includes:

- `source_mode`
- `origins_included`
- `active_stylesheet`
- `parent_template`
- `permissions_ok`
- `confidence`
- `warnings`

## CLI examples

WP-CLI mode:

```bash
node skills/wp-block-theme-block-advisor/scripts/resolve_context.js \
  --wp-path /var/www/html
```

REST mode:

```bash
node skills/wp-block-theme-block-advisor/scripts/resolve_context.js \
  --wp-url https://example.com \
  --rest-username admin \
  --rest-app-password "xxxx xxxx xxxx xxxx xxxx xxxx"
```

Static mode:

```bash
node skills/wp-block-theme-block-advisor/scripts/resolve_context.js \
  --themes-dir /var/www/html/wp-content/themes \
  --active-stylesheet twentytwentyfive \
  --parent-template twentytwentyfour
```
