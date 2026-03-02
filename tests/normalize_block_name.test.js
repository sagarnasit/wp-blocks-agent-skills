const test = require('node:test');
const assert = require('node:assert/strict');

const { ensureBlockName } = require('../skills/wp-block-theme-block-advisor/scripts/common');

test('ensureBlockName normalizes core aliases', () => {
  assert.equal(ensureBlockName('group'), 'core/group');
  assert.equal(ensureBlockName('core-group'), 'core/group');
  assert.equal(ensureBlockName('core/group'), 'core/group');
});

test('ensureBlockName rejects invalid names', () => {
  assert.throws(() => ensureBlockName('bad block ??'));
});
