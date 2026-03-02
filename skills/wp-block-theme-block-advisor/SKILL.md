---
name: wp-block-theme-block-advisor
description: Advise on WordPress block-theme implementation using block-specific capabilities and runtime style resolution. Use when building or modifying templates/content in block themes, choosing block attributes/supports, mapping design requirements to theme.json/global styles, or deciding when custom CSS/JS is truly required.
---

# WordPress Block Theme Block Advisor

Follow this workflow for each request:

1. Resolve block intent first.
- Normalize the requested block name to canonical form (for example, `core/group`).
- Load only that block's profile from `references/blocks/core/` or `references/blocks/custom/`.

2. Resolve style context before implementation.
- Use `scripts/resolve_context.js` to generate:
  - `references/theme/base_theme_context.json` (core+blocks+theme)
  - `references/theme/runtime_theme_context.json` (includes user overrides when available)
- Prefer WP-CLI mode, then REST mode, then static `theme.json` mode.

3. Make block-first recommendations.
- Prefer native block attributes/supports and editor controls.
- Check `editor_controls_matrix` and `theme_gating_matrix` to avoid suggesting unavailable controls.
- Use `theme_json_mapping` and token data from resolved context for spacing, typography, colors, gradients, and layout decisions.

4. Enforce fallback policy.
- Allow custom classes/CSS/JS only when the profile's `fallback_policy` conditions are satisfied.
- If a fallback is required, explain why block supports/settings are insufficient in this context.

5. Respect content/template layer.
- For block themes, account for `/templates/*.html` and `/parts/*.html` structure.
- Prefer serialized block attributes over manual wrapper markup when possible.

## Core Scripts

- `scripts/sync_core_blocks.js`: Sync core block `block.json` snapshots.
- `scripts/add_block_skill.js`: Add/update registry entries for core/custom blocks.
- `scripts/resolve_context.js`: Build base/runtime theme context outputs.
- `scripts/build_block_profiles.js`: Generate block profiles from registry and sources.
- `scripts/validate_profiles.js`: Validate registry, contexts, and profiles.
- `scripts/rebuild_all.js`: Orchestrate full rebuild and report changes.

## Registry Rules

- Registry source of truth: `references/blocks/registry.yaml`
- Keep entries deterministic and pinned:
  - `source_type=wp-core` for core blocks
  - `source_type=local-path` for project-local custom blocks
  - `source_type=git-repo` for remote custom blocks (pin ref)

## Output Contract

Every profile must contain:

- `block_name`
- `attributes`
- `supports`
- `editor_controls_matrix`
- `theme_gating_matrix`
- `layout_interactions`
- `token_mapping`
- `runtime_override_notes`
- `fallback_policy`
- `examples`
