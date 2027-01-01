import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DISPLAY_NAME_MAX_LENGTH,
  getDisplayName,
  validateDisplayName,
} from './profile';

test('getDisplayName trims whitespace and safely ignores missing or invalid metadata', () => {
  assert.equal(getDisplayName(null), '');
  assert.equal(getDisplayName(undefined), '');
  assert.equal(getDisplayName({ user_metadata: {} }), '');
  assert.equal(getDisplayName({ user_metadata: { display_name: '   ' } }), '');
  assert.equal(getDisplayName({ user_metadata: { display_name: 123 } }), '');
  assert.equal(getDisplayName({ user_metadata: { display_name: '  มิว  ' } }), 'มิว');
});

test('validateDisplayName trims input, rejects empty, and enforces max length', () => {
  assert.deepEqual(validateDisplayName(''), {
    value: '',
    error: 'กรุณากรอกชื่อที่แสดง',
  });
  assert.deepEqual(validateDisplayName('    '), {
    value: '',
    error: 'กรุณากรอกชื่อที่แสดง',
  });
  assert.deepEqual(validateDisplayName('  ต้น  '), {
    value: 'ต้น',
    error: null,
  });

  const exactMax = 'ก'.repeat(DISPLAY_NAME_MAX_LENGTH);
  assert.equal(validateDisplayName(exactMax).error, null);

  const overMax = 'ก'.repeat(DISPLAY_NAME_MAX_LENGTH + 1);
  assert.equal(
    validateDisplayName(overMax).error,
    `ชื่อที่แสดงต้องไม่เกิน ${DISPLAY_NAME_MAX_LENGTH} ตัวอักษร`,
  );
});
