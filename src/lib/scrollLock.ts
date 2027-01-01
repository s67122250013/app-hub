interface OverflowStyleTarget {
  style: {
    overflow: string;
  };
}

/**
 * Creates a reference-counted body scroll locker.
 * Sets overflow to 'hidden' on the first lock (0 -> 1) and resets it to ''
 * only when every active lock has been released (1 -> 0).
 */
export function createBodyScrollLocker(getTarget: () => OverflowStyleTarget | null) {
  let lockCount = 0;

  return {
    lock(): void {
      lockCount += 1;
      if (lockCount === 1) {
        const target = getTarget();
        if (target) {
          target.style.overflow = 'hidden';
        }
      }
    },
    unlock(): void {
      if (lockCount === 0) return;
      lockCount = Math.max(0, lockCount - 1);
      if (lockCount === 0) {
        const target = getTarget();
        if (target) {
          target.style.overflow = '';
        }
      }
    },
    getLockCount(): number {
      return lockCount;
    },
  };
}

const bodyScrollLocker = createBodyScrollLocker(() =>
  typeof document !== 'undefined' ? document.body : null,
);

export function lockBodyScroll(): void {
  bodyScrollLocker.lock();
}

export function unlockBodyScroll(): void {
  bodyScrollLocker.unlock();
}
