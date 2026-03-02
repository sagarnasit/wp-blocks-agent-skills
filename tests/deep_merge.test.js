const test = require('node:test');
const assert = require('node:assert/strict');

const { deepMerge } = require('../skills/wp-block-theme-block-advisor/scripts/common');

test('deepMerge merges nested object keys', () => {
  const merged = deepMerge(
    { settings: { spacing: { padding: true, margin: true } } },
    { settings: { spacing: { margin: false, blockGap: true } } }
  );

  assert.equal(merged.settings.spacing.padding, true);
  assert.equal(merged.settings.spacing.margin, false);
  assert.equal(merged.settings.spacing.blockGap, true);
});
