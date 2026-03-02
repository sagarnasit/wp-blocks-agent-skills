# Codex Skill Invocation Pack

Use this skill for WordPress block-theme implementation tasks where a specific block is selected.

## Required input

- `block_name` (for example: `core/group`, `core/paragraph`)
- design requirement

## Execution order

1. Normalize block name.
2. Load matching block profile only.
3. Resolve base and runtime theme context.
4. Recommend block-first settings/attributes/supports.
5. Apply fallback policy before suggesting custom class/CSS/JS.

## Example prompt

Use `$wp-block-theme-block-advisor` for `core/group`.
Map the design to block settings and runtime theme tokens first.
Only suggest custom CSS if fallback policy conditions are satisfied.
