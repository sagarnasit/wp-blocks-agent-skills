# WordPress Block Theme Block Advisor

When implementing WordPress block-theme design requirements:

1. Normalize the selected block name to canonical format (`namespace/slug`).
2. Load only the corresponding block profile from this skill pack.
3. Resolve theme context in this order:
- WP-CLI merged data
- REST global styles
- static theme.json fallback
4. Use block attributes/supports first.
5. Check `editor_controls_matrix` and `theme_gating_matrix` before recommending controls.
6. Apply theme and runtime tokens before custom classes/CSS/JS.
7. Allow custom classes/CSS/JS only when fallback policy conditions are explicitly satisfied.

Prefer template and template-part block markup patterns over ad hoc wrappers.
