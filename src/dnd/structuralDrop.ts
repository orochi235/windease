import { readDropConfig } from '../container-config.js';
import { stackIncludes } from '../focus/arrangement.js';
import type { LayoutStrategy } from '../layout-types.js';
import type { NodeHints, NodeId } from '../node.js';
import type { Store } from '../store/index.js';
import { APPLY_DOCK_METADATA, DEPARTED } from '../store/options.js';
import { SPLIT_ALLOWS_PINNING, SPLIT_SOURCE_WRAPPER } from '../store/wrap.js';
import { dockedWrapperHints, prepareDock } from '../tear.js';
import { trace } from '../trace.js';

/** Container keys a split drop's new group takes from the container it splits. */
export const SPLIT_INHERITS = ['reorder', 'touchScroll', 'drop'] as const;

type Strategy = LayoutStrategy<unknown, string, unknown>;

/** Commit a stack drop: `draggingId` and `ontoId` become tabs of one container. Throws what the store refuses. */
export function dropStack(
  store: Store,
  draggingId: NodeId,
  ontoId: NodeId,
  id: NodeId,
  stackConfig: Record<string, unknown> | undefined,
  from?: Strategy,
): void {
  const parent = store.truth.getParent(ontoId);
  const onto = store.truth.getNode(ontoId);
  if (!parent || !onto) throw new Error(`stack target ${ontoId} has no parent`);
  const destination = stackIncludes(store.truth, parent, onto) ? parent.id : id;
  const dock = from && prepareDock(store, draggingId, destination, from);
  store.transact(
    () => {
      store.stackNodes(draggingId, ontoId, {
        id,
        ...(stackConfig ? { config: stackConfig } : {}),
        ...(dock ? { [APPLY_DOCK_METADATA]: dock.applyMetadata, [DEPARTED]: dock.departed } : {}),
      });
      dock?.release();
    },
    dock ? 'dockStack' : 'stackDrop',
  );
  trace('dnd', `drop: stack ${draggingId} onto ${ontoId} as ${id}`);
}

export interface SplitDrop {
  draggingId: NodeId;
  /** The container whose child is split, which the hover resolved against. */
  targetId: NodeId;
  ontoId: NodeId;
  axis: 'x' | 'y';
  edge: 'start' | 'end';
  /** Id for the new strip. */
  id: NodeId;
  /** Id for the container `drop.wrap` puts the source in, made when the drop was planned. */
  wrapperId?: NodeId;
  splitConfig: Record<string, unknown> | undefined;
  dockingFrom?: () => Strategy | undefined;
}

/** The geometry a split-drop wrapper carries from the pane inside it. The pane's limits reach the
 *  wrapper's layout without a copy. */
export function splitWrapperHints(hints: NodeHints | undefined): NodeHints {
  const { preferredSize, aspect, sizing } = hints ?? {};
  return {
    ...(preferredSize ? { preferredSize } : {}),
    ...(sizing ? { sizing } : {}),
    ...(aspect !== undefined ? { aspect } : {}),
  };
}

export function splitDropWrap(config: unknown, sourceStrategyId: string | undefined) {
  const wrap = readDropConfig(config).wrap;
  return wrap?.strategyId === sourceStrategyId ? undefined : wrap;
}

/** The same wrapper is available on an insert edge only with explicit opt-in. */
export function insertDropWrap(config: unknown, sourceStrategyId: string | undefined) {
  return readDropConfig(config).wrapInsert ? splitDropWrap(config, sourceStrategyId) : undefined;
}

/**
 * Commit a split drop: `draggingId` and `ontoId` share a new strip in
 * `ontoId`'s slot. Under the target's `drop.wrap`, the source then sits in a
 * new container of that shape in the strip, unless it already is one. Throws
 * what the store refuses.
 */
export function dropSplit(store: Store, d: SplitDrop): void {
  const wrapFor = () =>
    splitDropWrap(
      store.truth.getNode(d.targetId)?.container?.config,
      store.truth.getNode(d.draggingId)?.container?.strategyId,
    );
  const wrapper = d.wrapperId;
  // The host named the wrapper when the drop was planned, so check what its callback may have changed.
  const wrap = wrapper === undefined ? undefined : wrapFor();
  if (store.truth.getNode(d.ontoId)?.membership?.parentId !== d.targetId)
    throw new Error(`split target ${d.ontoId} left destination ${d.targetId}`);
  const target = store.truth.getNode(d.targetId)?.container;
  const inherited = (target?.config ?? {}) as Record<string, unknown>;
  const config = {
    ...Object.fromEntries(
      SPLIT_INHERITS.filter((key) => inherited[key] !== undefined).map((key) => [
        key,
        inherited[key],
      ]),
    ),
    ...d.splitConfig,
  };
  const from = wrap ? d.dockingFrom?.() : undefined;
  const dock =
    wrapper !== undefined && from ? prepareDock(store, d.draggingId, wrapper, from) : undefined;
  store.transact(() => {
    store.splitInto(d.draggingId, d.ontoId, {
      id: d.id,
      axis: d.axis,
      edge: d.edge,
      [SPLIT_ALLOWS_PINNING]: target?.allowsPinning !== false,
      ...(Object.keys(config).length > 0 ? { config } : {}),
      ...(wrapper !== undefined && wrap
        ? {
            [SPLIT_SOURCE_WRAPPER]: {
              ...wrap,
              id: wrapper,
              hints: splitWrapperHints(dockedWrapperHints(store, d.draggingId, from)),
              applyMetadata: dock?.applyMetadata,
              departed: dock?.departed,
            },
          }
        : {}),
    });
    dock?.release();
  }, 'splitDrop');
  trace(
    'dnd',
    `drop: split ${d.draggingId} onto ${d.ontoId} ${d.axis}/${d.edge} as ${d.id}${wrap ? `, wrapped in ${wrap.strategyId}` : ''}`,
  );
}
