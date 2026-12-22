import {
  type FloatSizeRecord,
  readFloatSizeRecord,
  sameSize,
} from '../layout/float-size-record.js';
import type { FloatHook, LayoutItem, Size } from '../layout-types.js';
import type { NodeHints, NodeId } from '../node.js';
import type { Store } from '../store/index.js';
import type { AnyStrategy } from './types.js';

/** Which of a float hook's `keys` hold what floating wrote. A sized tear cleared the former
 *  placement size, so a size beside its record was written later and is the pane's own. */
export function floatWrittenKeys(
  keys: readonly string[],
  placement: Readonly<Record<string, unknown>>,
  recorded: boolean,
): string[] {
  return keys.filter(
    (key) =>
      Object.hasOwn(placement, key) &&
      !(key === 'size' && recorded && placement.size !== undefined),
  );
}

/** The same placement and preferred-size cleanup used by dockNode. */
export function dockPlacementFor(
  store: Store,
  id: NodeId,
  from?: AnyStrategy,
): { patch: Record<string, unknown>; record: FloatSizeRecord | undefined } {
  const hook = from?.float;
  const placement = store.truth.getNode(id)?.membership?.placement ?? {};
  const patch: Record<string, unknown> = {};
  const saved = hook ? readFloatSizeRecord(placement) : undefined;
  for (const key of floatWrittenKeys(hook?.keys ?? [], placement, saved !== undefined)) {
    patch[key] = undefined;
  }
  if (saved) {
    patch[saved.key] = undefined;
    if (placement.size === undefined && saved.record.priorPlacementSize !== undefined) {
      patch.size = saved.record.priorPlacementSize;
    }
  }
  return { patch, record: saved?.record };
}

export function carriesFloat(
  keys: readonly string[],
  placement: Readonly<Record<string, unknown>>,
) {
  return (
    readFloatSizeRecord(placement) !== undefined ||
    keys.some((key) => key !== 'page' && Object.hasOwn(placement, key))
  );
}

/** Whether floating holds anything for a child. A strategy that also tiles may never have
 *  placed this one, and then has nothing of it to release. */
export function holdsFloat(
  hook: FloatHook,
  placement: Readonly<Record<string, unknown>>,
  item: () => LayoutItem,
  options: Record<string, unknown>,
): boolean {
  return carriesFloat(hook.keys, placement) || hook.floats?.(item(), options) !== false;
}

/** Preferred size a dock actually gives back, if it still owns that size. */
export function dockPreferredSize(
  store: Store,
  id: NodeId,
  record: FloatSizeRecord | undefined,
): Size | null | undefined {
  return record && sameSize(store.truth.getNode(id)?.hints?.preferredSize, record.wrote)
    ? record.prior
    : undefined;
}

/** The source hints a wrapper should inherit when the source docks inside it. */
export function dockedWrapperHints(
  store: Store,
  id: NodeId,
  from?: AnyStrategy,
): NodeHints | undefined {
  const hints = store.truth.getNode(id)?.hints;
  if (!from?.float) return hints;
  const { record } = dockPlacementFor(store, id, from);
  const restored = dockPreferredSize(store, id, record);
  if (restored === undefined) return hints;
  const { preferredSize: _floated, ...rest } = hints ?? {};
  return restored === null ? rest : { ...rest, preferredSize: restored };
}
