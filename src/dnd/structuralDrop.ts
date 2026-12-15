import { createNode } from '../constructors.js';
import { readDropConfig, type WrapConfig } from '../container-config.js';
import type { LayoutStrategy } from '../layout-types.js';
import type { NodeHints, NodeId } from '../node.js';
import { STACK_STRATEGY_ID, type Store } from '../store/index.js';
import {
  APPLY_DOCK_METADATA,
  FILL_NEW_WRAPPER,
  type WrapperMoveOptions,
} from '../store/options.js';
import { dockedWrapperHints, prepareDock } from '../tear.js';
import { trace } from '../trace.js';

/** Container keys a split drop's new group takes from the container it splits. */
export const SPLIT_INHERITS = ['reorder', 'touchScroll', 'drop'] as const;

/** Commit a stack drop: `draggingId` and `ontoId` become tabs of one container. */
export function dropStack(
  store: Store,
  draggingId: NodeId,
  ontoId: NodeId,
  id: NodeId,
  stackConfig: Record<string, unknown> | undefined,
  from?: LayoutStrategy<unknown, string, unknown>,
): void {
  try {
    const options = { id, ...(stackConfig ? { config: stackConfig } : {}) };
    if (from) {
      const destination = () => {
        const parent = store.getParentTruth(ontoId);
        return parent?.container?.strategyId === STACK_STRATEGY_ID ? parent.id : id;
      };
      const dock = prepareDock(store, draggingId, destination(), from);
      store.transact(() => {
        dock.recheck(destination());
        const move = { ...options, [APPLY_DOCK_METADATA]: dock.applyMetadata };
        store.stackNodes(draggingId, ontoId, move);
        dock.release();
      }, 'dockStack');
    } else {
      store.stackNodes(draggingId, ontoId, options);
    }
    trace('dnd', `drop: stack ${draggingId} onto ${ontoId} as ${id}`);
  } catch (err) {
    trace('dnd', `drop failed: ${(err as Error).message}`);
  }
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
  /** Id for the container `drop.wrap` puts the source in. */
  wrapId: () => NodeId;
  splitConfig: Record<string, unknown> | undefined;
  from?: LayoutStrategy<unknown, string, unknown>;
}

/** The geometry a split-drop wrapper carries from the pane inside it. */
export function splitWrapperHints(hints: NodeHints | undefined): NodeHints {
  const { minSize, maxSize, preferredSize, aspect } = hints ?? {};
  return {
    ...(minSize ? { minSize } : {}),
    ...(maxSize ? { maxSize } : {}),
    ...(preferredSize ? { preferredSize } : {}),
    ...(aspect !== undefined ? { aspect } : {}),
  };
}

export function splitDropWrap(config: unknown, sourceStrategyId: string | undefined) {
  const wrap = readDropConfig(config).wrap;
  return wrap?.strategyId === sourceStrategyId ? undefined : wrap;
}

/**
 * Commit a split drop: `draggingId` and `ontoId` share a new strip in
 * `ontoId`'s slot. Under the target's `drop.wrap`, the source then sits in a
 * new container of that shape in the strip, unless it already is one.
 */
export function dropSplit(store: Store, d: SplitDrop): void {
  // The group takes a slot of the container that split, so its children
  // drag and split the way that container's did.
  const parent = store.getNodeTruth(d.targetId);
  const onto = store.getNodeTruth(d.ontoId);
  const from = (parent?.container?.config ?? {}) as Record<string, unknown>;
  const inherited = Object.fromEntries(
    SPLIT_INHERITS.filter((k) => from[k] !== undefined).map((k) => [k, from[k]]),
  );
  const config = { ...inherited, ...d.splitConfig };
  const wrap = splitDropWrap(from, store.getNodeTruth(d.draggingId)?.container?.strategyId);
  try {
    const assertDestination = () => {
      const live = store.getNodeTruth(d.targetId);
      const target = store.getNodeTruth(d.ontoId);
      if (
        !live?.container ||
        live.lifecycle !== parent?.lifecycle ||
        live.container.strategyId !== parent.container?.strategyId ||
        !target ||
        target.lifecycle !== onto?.lifecycle ||
        target.membership?.parentId !== d.targetId
      ) {
        throw new Error(`split target ${d.ontoId} left destination ${d.targetId}`);
      }
    };
    assertDestination();
    const wrapper = wrap ? d.wrapId() : undefined;
    const assertWrapperAvailable = () => {
      if (wrapper !== undefined && (wrapper === d.id || store.getNodeTruth(wrapper))) {
        throw new Error(`split wrapper ${wrapper} is already in use`);
      }
    };
    assertWrapperAvailable();
    const dock =
      wrapper !== undefined && d.from
        ? prepareDock(store, d.draggingId, wrapper, d.from)
        : undefined;
    store.transact(() => {
      assertDestination();
      assertWrapperAvailable();
      dock?.recheck();
      store.splitInto(d.draggingId, d.ontoId, {
        id: d.id,
        axis: d.axis,
        edge: d.edge,
        ...(Object.keys(config).length > 0 ? { config } : {}),
      });
      // After the split, whose checks have all run: `transact` does not roll back.
      if (wrapper !== undefined && wrap) {
        wrapInPlace(store, d.draggingId, wrapper, wrap, dock?.applyMetadata, d.from);
        dock?.release();
      }
    }, 'splitDrop');
    trace(
      'dnd',
      `drop: split ${d.draggingId} onto ${d.ontoId} ${d.axis}/${d.edge} as ${d.id}${wrap ? `, wrapped in ${wrap.strategyId}` : ''}`,
    );
  } catch (err) {
    trace('dnd', `drop failed: ${(err as Error).message}`);
  }
}

/** Put `nodeId` alone in a new `wrap`-shaped container at its own index. */
function wrapInPlace(
  store: Store,
  nodeId: NodeId,
  id: NodeId,
  wrap: WrapConfig,
  applyMetadata?: (id: NodeId) => void,
  from?: LayoutStrategy<unknown, string, unknown>,
): void {
  const node = store.getNodeTruth(nodeId);
  if (!node?.membership) return;
  const { parentId } = node.membership;
  const at = store.getNodeTruth(parentId)?.container?.childOrder.indexOf(nodeId) ?? -1;
  store.registerNode(
    createNode({
      id,
      kind: wrap.kind ?? 'group',
      parentId,
      hints: splitWrapperHints(dockedWrapperHints(store, nodeId, from)),
      container: {
        strategyId: wrap.strategyId,
        config: {
          ...wrap.config,
          // A stack shows the pane just dropped, as `stackNodes` does.
          ...(wrap.strategyId === STACK_STRATEGY_ID ? { activeId: nodeId } : {}),
        },
        ...(wrap.allowsPinning !== undefined ? { allowsPinning: wrap.allowsPinning } : {}),
        ...(wrap.autoPrune ? { autoPrune: true } : {}),
      },
    }),
  );
  store.showNode(id);
  if (at >= 0) store.reorderInParent(id, at, { force: true });
  const fill: WrapperMoveOptions = {
    force: true,
    [FILL_NEW_WRAPPER]: id,
    [APPLY_DOCK_METADATA]: applyMetadata,
  };
  store.moveNode(nodeId, id, undefined, fill);
  trace('dnd', `drop: wrapped ${nodeId} in ${wrap.strategyId} ${id}`);
}
