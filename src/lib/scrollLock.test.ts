import test from 'node:test';
import assert from 'node:assert/strict';
import { createBodyScrollLocker } from './scrollLock';

test('single lock and unlock toggles body overflow cleanly', () => {
  const target = { style: { overflow: '' } };
  const locker = createBodyScrollLocker(() => target);

  locker.lock();
  assert.equal(locker.getLockCount(), 1);
  assert.equal(target.style.overflow, 'hidden');

  locker.unlock();
  assert.equal(locker.getLockCount(), 0);
  assert.equal(target.style.overflow, '');
});

test('nested sheets keep overflow hidden until all sheets close', () => {
  const target = { style: { overflow: '' } };
  const locker = createBodyScrollLocker(() => target);

  // Open Subject Detail sheet
  locker.lock();
  assert.equal(target.style.overflow, 'hidden');
  assert.equal(locker.getLockCount(), 1);

  // Open Edit Subject sheet on top
  locker.lock();
  assert.equal(target.style.overflow, 'hidden');
  assert.equal(locker.getLockCount(), 2);

  // Close Subject Detail first (out-of-order close)
  locker.unlock();
  assert.equal(target.style.overflow, 'hidden');
  assert.equal(locker.getLockCount(), 1);

  // Close Edit Subject sheet — page must become scrollable again
  locker.unlock();
  assert.equal(target.style.overflow, '');
  assert.equal(locker.getLockCount(), 0);
});

test('extra unlock calls clamp at zero and do not break subsequent locks', () => {
  const target = { style: { overflow: '' } };
  const locker = createBodyScrollLocker(() => target);

  locker.unlock();
  locker.unlock();
  assert.equal(locker.getLockCount(), 0);
  assert.equal(target.style.overflow, '');

  locker.lock();
  assert.equal(locker.getLockCount(), 1);
  assert.equal(target.style.overflow, 'hidden');

  locker.unlock();
  assert.equal(locker.getLockCount(), 0);
  assert.equal(target.style.overflow, '');
});
