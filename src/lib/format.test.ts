import test from 'node:test';
import assert from 'node:assert/strict';
import {
  formatAmount,
  formatCurrency,
  fromSatang,
  parsePositiveDecimal,
  parseSignedDecimal,
  toSatang,
} from './format';

test('satang math eliminates classic floating-point drift (0.1 + 0.2)', () => {
  const result = fromSatang(toSatang('0.1') + toSatang('0.2'));
  assert.equal(result, 0.3);
});

test('formatCurrency formats positive, negative, and compact values cleanly', () => {
  assert.equal(formatCurrency(1234.5), '฿1,234.50');
  assert.equal(formatCurrency(-500), '-฿500.00');
  assert.equal(formatCurrency(1000, { compact: true }), '฿1,000');
  assert.equal(formatCurrency(1000.25, { compact: true }), '฿1,000.25');
  assert.equal(formatCurrency(250, { compact: true, showSign: true }), '+฿250');
});

test('parsePositiveDecimal validates strictly positive decimal inputs', () => {
  assert.equal(parsePositiveDecimal('1,250.5'), 1250.5);
  assert.equal(parsePositiveDecimal('0.5'), 0.5);
  assert.equal(parsePositiveDecimal('0'), null);
  assert.equal(parsePositiveDecimal('-5'), null);
  assert.equal(parsePositiveDecimal('12.345'), null);
  assert.equal(parsePositiveDecimal('abc'), null);
});

test('parseSignedDecimal supports zero and negative wallet initial balances', () => {
  assert.equal(parseSignedDecimal(''), 0);
  assert.equal(parseSignedDecimal('-1,500.75'), -1500.75);
  assert.equal(parseSignedDecimal('5000'), 5000);
});

test('formatAmount removes unnecessary trailing zeros', () => {
  assert.equal(formatAmount('1.00'), '1');
  assert.equal(formatAmount('0.50'), '0.5');
  assert.equal(formatAmount('2.25'), '2.25');
});
