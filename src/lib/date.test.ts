import test from 'node:test';
import assert from 'node:assert/strict';
import {
  formatThaiDate,
  formatThaiMonth,
  getBangkokToday,
  getDueDateLabel,
  getDueDateStatus,
  shiftMonth,
} from './date';

test('getBangkokToday shifts UTC late night to next Bangkok calendar day', () => {
  // 2026-12-31 18:00:00 UTC === 2027-01-01 01:00:00 Asia/Bangkok (UTC+7)
  const date = new Date('2026-12-31T18:00:00.000Z');
  assert.equal(getBangkokToday(date), '2027-01-01');
});

test('getBangkokToday keeps same day before midnight Bangkok time', () => {
  // 2026-12-31 16:59:59 UTC === 2026-12-31 23:59:59 Asia/Bangkok
  const date = new Date('2026-12-31T16:59:59.000Z');
  assert.equal(getBangkokToday(date), '2026-12-31');
});

test('formatThaiDate and formatThaiMonth render Buddhist Era (B.E.) correctly', () => {
  assert.equal(formatThaiDate('2027-01-05'), '5 ม.ค. 2570');
  assert.equal(formatThaiMonth('2027-01'), 'ม.ค. 2570');
  assert.equal(formatThaiMonth('2027-01', true), 'มกราคม 2570');
});

test('shiftMonth handles year rollovers forwards and backwards', () => {
  assert.equal(shiftMonth('2027-01', -1), '2026-12');
  assert.equal(shiftMonth('2026-12', 1), '2027-01');
  assert.equal(shiftMonth('2027-03', -4), '2026-11');
});

test('getDueDateStatus and label classify overdue, today, upcoming, and none', () => {
  const today = '2027-01-10';
  assert.equal(getDueDateStatus('2027-01-09', today), 'overdue');
  assert.equal(getDueDateStatus('2027-01-10', today), 'today');
  assert.equal(getDueDateStatus('2027-01-15', today), 'upcoming');
  assert.equal(getDueDateStatus(null, today), 'none');
  assert.equal(getDueDateLabel('2027-01-10', today), 'วันนี้');
  assert.match(getDueDateLabel('2027-01-09', today), /^เลยกำหนด/);
});
