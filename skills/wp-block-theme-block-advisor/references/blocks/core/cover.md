# core/cover

## Attributes

- `url`: `{"type":"string"}`
- `id`: `{"type":"number"}`
- `dimRatio`: `{"type":"number","default":50}`
- `overlayColor`: `{"type":"string"}`
- `customOverlayColor`: `{"type":"string"}`
- `isDark`: `{"type":"boolean","default":true}`
- `minHeight`: `{"type":"number"}`
- `minHeightUnit`: `{"type":"string"}`
- `contentPosition`: `{"type":"string"}`

## Supports

```json
{
  "anchor": true,
  "align": [
    "left",
    "center",
    "right",
    "wide",
    "full"
  ],
  "color": {
    "text": true,
    "background": true,
    "gradients": true
  },
  "spacing": {
    "margin": true,
    "padding": true,
    "blockGap": true
  },
  "typography": {
    "fontSize": true,
    "lineHeight": true,
    "fontFamily": true
  },
  "layout": {
    "allowSwitching": true
  }
}
```

## Editor Controls Matrix

- `spacing.padding`: available=false, requires_block_support=`spacing.padding`, requires_theme_setting=`settings.spacing.padding`
- `spacing.margin`: available=false, requires_block_support=`spacing.margin`, requires_theme_setting=`settings.spacing.margin`
- `spacing.blockGap`: available=false, requires_block_support=`spacing.blockGap`, requires_theme_setting=`settings.spacing.blockGap`
- `color.text`: available=false, requires_block_support=`color.text`, requires_theme_setting=`settings.color.text`
- `color.background`: available=false, requires_block_support=`color.background`, requires_theme_setting=`settings.color.background`
- `color.link`: available=false, requires_block_support=`color.link`, requires_theme_setting=`settings.color.link`
- `typography.fontSize`: available=false, requires_block_support=`typography.fontSize`, requires_theme_setting=`settings.typography.fontSizes`
- `typography.lineHeight`: available=false, requires_block_support=`typography.lineHeight`, requires_theme_setting=`settings.typography.lineHeight`
- `typography.fontFamily`: available=false, requires_block_support=`typography.fontFamily`, requires_theme_setting=`settings.typography.fontFamilies`
- `layout.contentSize`: available=false, requires_block_support=`layout`, requires_theme_setting=`settings.layout.contentSize`
- `layout.wideSize`: available=false, requires_block_support=`layout`, requires_theme_setting=`settings.layout.wideSize`

## Runtime Override Notes

- Resolve base context first (default+blocks+theme) before block-level recommendations.
- Runtime context may include user-origin Global Styles overrides.
- Context confidence reduced because WP-CLI merged origins were not used.

## Fallback Policy

```json
{
  "allow_custom_class": {
    "allowed": false,
    "conditions": [
      "Only when required selector hooks are unavailable via block supports and theme settings.",
      "Document why block wrapper and style engine output cannot satisfy requirement."
    ]
  },
  "allow_custom_css": {
    "allowed": false,
    "conditions": [
      "Only when design cannot be expressed through block attributes/supports and theme.json tokens.",
      "Include explicit mapping attempt showing unavailable controls."
    ]
  },
  "allow_custom_js": {
    "allowed": false,
    "conditions": [
      "Only for behavior not available through block supports or native APIs.",
      "Include accessibility and performance rationale."
    ]
  }
}
```

## Examples

- Apply design tokens to core/cover without custom CSS
  - Confirm control availability in editor_controls_matrix.
  - Choose matching theme token from token_mapping.
  - Set block attributes first and evaluate fallback policy only if required.
