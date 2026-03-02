# Copilot Instructions: WordPress Block Theme Block Advisor

For block-theme tasks:

- Require a selected block name (`core/group`, `core/paragraph`, etc.).
- Resolve block profile first, then theme context (`base` + `runtime`).
- Suggest native block settings/attributes/supports before custom CSS/JS.
- Validate recommendations against `editor_controls_matrix` and `theme_gating_matrix`.
- If fallback is required, state why block/theme capabilities are insufficient.

Output should include:

1. Selected canonical block
2. Available controls (with gating)
3. Theme/runtime token mapping
4. Implementation steps in block editor/site editor
5. Explicit fallback section only if required
