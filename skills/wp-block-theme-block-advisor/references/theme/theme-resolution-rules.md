# Theme Context Resolution Rules

Use these rules in order.

1. WP-CLI mode (highest confidence)
- Resolve active stylesheet and parent template from options.
- Resolve base context from `WP_Theme_JSON_Resolver::get_merged_data('theme')`.
- Resolve runtime context from `WP_Theme_JSON_Resolver::get_merged_data('custom')`.

2. REST mode (medium confidence)
- Resolve active theme from `wp/v2/themes?context=edit` when permissions allow.
- Resolve base context from `wp/v2/global-styles/themes/<stylesheet>?context=edit`.
- Attempt runtime/global-style override capture from `wp/v2/global-styles?context=edit`.

3. Static mode (lower confidence)
- Read child `theme.json` and parent `theme.json` if available.
- Merge parent as base and child as override.
- Runtime context mirrors base in static mode because DB user overrides are unavailable.

4. Empty fallback (lowest confidence)
- Emit empty contexts with warnings if all methods fail.

Confidence levels:
- `wp-cli`: 0.95
- `rest`: 0.75
- `static`: 0.45
- `none`: 0.10
