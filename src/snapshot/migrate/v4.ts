import type { LockSet } from '../../lock.js';
import type { SerializedNode } from '../types.js';

/** Back-compat: fold a v3 `placement.locked: true` into the three lock axes
 *  it implied, deleting the raw key. Mutates `placement` — caller must clone
 *  first. Returns the axes to fold in, or `undefined` if `placement` wasn't
 *  legacy-locked. */
export function foldLegacyPlacementLock(
  placement: (Record<string, unknown> & { locked?: boolean }) | undefined,
): Pick<LockSet, 'move' | 'resize' | 'destroy'> | undefined {
  if (!placement) return undefined;
  const locked = placement.locked === true;
  delete placement.locked;
  return locked ? { move: true, resize: true, destroy: true } : undefined;
}

/** Back-compat: fold v3's `allowsDrop`/`allowsDragOut`/`placement.locked`
 *  into `lock` and drop the old keys. Mutates `sn` — caller must clone first. */
function migrateLockFields(sn: SerializedNode): void {
  const container = sn.container as
    | (NonNullable<SerializedNode['container']> & { allowsDrop?: boolean; allowsDragOut?: boolean })
    | undefined;
  const lock: LockSet = { ...(sn.lock ?? {}) };
  let changed = false;
  if (container?.allowsDrop === false) {
    lock.accept = true;
    changed = true;
  }
  if (container?.allowsDragOut === false) {
    lock.dragOut = true;
    changed = true;
  }
  if (container) {
    delete container.allowsDrop;
    delete container.allowsDragOut;
  }
  const placementLock = foldLegacyPlacementLock(sn.membership?.placement);
  if (placementLock) {
    Object.assign(lock, placementLock);
    changed = true;
  }
  if (changed) sn.lock = lock;
}

export function migrateToV4(nodes: SerializedNode[]): void {
  for (const sn of nodes) migrateLockFields(sn);
}
