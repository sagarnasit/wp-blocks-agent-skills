---
name: wp-core-group-block
description: Specialize in WordPress `core/group` block implementation for block themes. Use when the selected block is Group and guidance must map design requirements to `core/group` attributes/supports, theme.json settings, and runtime global styles before custom CSS/JS fallback.
---

# WordPress Core Group Block

Use this skill only for `core/group` tasks.

## Workflow

1. Resolve theme context first.
- Run `node ../wp-block-theme-block-advisor/scripts/resolve_context.js` from repository root when context files are stale.
- Read:
  - `../wp-block-theme-block-advisor/references/theme/base_theme_context.json`
  - `../wp-block-theme-block-advisor/references/theme/runtime_theme_context.json`

2. Load the `core/group` block profile.
- Primary source: `../wp-block-theme-block-advisor/references/blocks/core/group.json`
- Human-readable reference: `../wp-block-theme-block-advisor/references/blocks/core/group.md`

3. Make block-first decisions.
- Prefer `core/group` attributes (`tagName`, `templateLock`, `allowedBlocks`) and supports (`align`, `anchor`, `spacing`, `color`, `typography`, `layout`).
- Check `editor_controls_matrix` and `theme_gating_matrix` before recommending editor controls.
- Map design requirements to available theme/runtime tokens first.

4. Respect fallback policy.
- Allow custom class/CSS/JS only if profile `fallback_policy` conditions are explicitly met.
- State why block supports/settings and theme/global styles cannot satisfy the requirement when fallback is used.

5. Preserve block-theme structure.
- Keep serialized block attributes in templates/content.
- Prefer native block semantics over ad hoc wrappers.

## Output checklist

Return the following:
- Canonical block: `core/group`
- Available controls for current context
- Attribute/support plan
- Theme/runtime token mapping
- Fallback decision with rationale (only if required)
