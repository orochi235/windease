import { readDropConfig } from '../container-config.js';
import { usesStackStrategy } from '../focus/strategy-visibility.js';
import type { LayoutStrategy } from '../layout-types.js';
import type { NodeHints, NodeId } from '../node.js';
import type { Store } from '../store/index.js';
import { APPLY_DOCK_METADATA } from '../store/options.js';
import { SPLIT_SOURCE_WRAPPER } from '../store/wrap.js';
import { dockedWrapperHints, prepareDock } from '../tear.js';
import { trace } from '../trace.js';

/** Container keys a split drop's new group takes from the container it splits. */
export const SPLIT_INHERITS = ['reorder', 'touchScroll', 'drop'] as const;

type Strategy = LayoutStrategy<unknown, string, unknown>;

function admitted(admit: (() => boolean) | undefined): boolean {
  if (!admit || admit()) return true;
  trace('dnd', 'drop refused at commit');
  return false;
}

/** Keep a structural drop bound to the pane and container it was aimed at. */
function destinationGuard(store: Store, targetId: NodeId, ontoId: NodeId, kind: 'split' | 'stack') {
  const parent = store.getNodeTruth(targetId);
  const onto = store.getNodeTruth(ontoId);
  return () => {
    const live = store.getNodeTruth(targetId);
    const target = store.getNodeTruth(ontoId);
    if (
      !live?.container ||
      live.lifecycle !== parent?.lifecycle ||
      live.container.strategyId !== parent.container?.strategyId ||
      !target ||
      target.lifecycle !== onto?.lifecycle ||
      target.membership?.parentId !== targetId
    ) {
      throw new Error(`${kind} target ${ontoId} left destination ${targetId}`);
    }
    return live.container;
  };
}

/** Commit a stack drop: `draggingId` and `ontoId` become tabs of one container. */
export function dropStack(
  store: Store,
  draggingId: NodeId,
  ontoId: NodeId,
  id: NodeId,
  stackConfig: Record<string, unknown> | undefined,
  from?: Strategy | (() => Strategy | undefined),
  admit?: () => boolean,
): void {
  try {
    const parentId = store.getParentTruth(ontoId)?.id;
    if (parentId === undefined) return;
    const assertDestination = destinationGuard(store, parentId, ontoId, 'stack');
    assertDestination();
    const parent = store.getNodeTruth(parentId);
    const destination = parent && usesStackStrategy(store, parent) ? parentId : id;
    const options = { id, ...(stackConfig ? { config: stackConfig } : {}) };
    const source = store.getNodeTruth(draggingId);
    const sourceParent = source?.membership?.parentId;
    const readFrom = () => (typeof from === 'function' ? from() : from);
    const initialFrom = readFrom();
    if (initialFrom) prepareDock(store, draggingId, destination, initialFrom);
    store.transact(
      () => {
        if (!admitted(admit)) return;
        assertDestination();
        const live = store.getNodeTruth(draggingId);
        if (
          !live ||
          live.lifecycle !== source?.lifecycle ||
          live.membership?.parentId !== sourceParent
        )
          return;
        const currentFrom = readFrom();
        const dock = currentFrom && prepareDock(store, draggingId, destination, currentFrom);
        dock?.recheck();
        store.stackNodes(draggingId, ontoId, {
          ...options,
          ...(dock ? { [APPLY_DOCK_METADATA]: dock.applyMetadata } : {}),
        });
        dock?.release();
        trace('dnd', `drop: stack ${draggingId} onto ${ontoId} as ${id}`);
      },
      initialFrom ? 'dockStack' : 'stackDrop',
    );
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
  from?: Strategy | (() => Strategy | undefined);
  admit?: () => boolean;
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
  try {
    const assertDestination = destinationGuard(store, d.targetId, d.ontoId, 'split');
    assertDestination();
    const source = store.getNodeTruth(d.draggingId);
    const sourceParent = source?.membership?.parentId;
    const sourceParentStrategy =
      sourceParent === undefined
        ? undefined
        : store.getNodeTruth(sourceParent)?.container?.strategyId;
    store.transact(() => {
      if (!admitted(d.admit)) return;
      const parent = assertDestination();
      const live = store.getNodeTruth(d.draggingId);
      if (
        !source ||
        live?.lifecycle !== source.lifecycle ||
        live?.membership?.parentId !== sourceParent
      ) {
        throw new Error(`split source ${d.draggingId} changed parents`);
      }
      // Apply the destination's current settings after begin listeners run.
      const inherited = (parent.config ?? {}) as Record<string, unknown>;
      const config = {
        ...Object.fromEntries(
          SPLIT_INHERITS.filter((key) => inherited[key] !== undefined).map((key) => [
            key,
            inherited[key],
          ]),
        ),
        ...d.splitConfig,
      };
      let wrap = splitDropWrap(parent.config, live.container?.strategyId);
      let wrapper = wrap ? d.wrapId() : undefined;
      if (wrapper !== undefined) {
        if (!admitted(d.admit)) return;
        if (assertDestination().config !== parent.config) {
          throw new Error(`split destination ${d.targetId} changed its configuration`);
        }
        const current = store.getNodeTruth(d.draggingId);
        if (
          current?.lifecycle !== live?.lifecycle ||
          current?.membership?.parentId !== sourceParent
        ) {
          throw new Error(`split source ${d.draggingId} changed parents`);
        }
        wrap = splitDropWrap(parent.config, current.container?.strategyId);
        if (!wrap) wrapper = undefined;
        else if (wrapper === d.id || store.getNodeTruth(wrapper)) {
          throw new Error(`split wrapper ${wrapper} is already in use`);
        }
      }
      const from = typeof d.from === 'function' ? d.from() : d.from;
      if (
        typeof d.from !== 'function' &&
        from &&
        sourceParent !== undefined &&
        store.getNodeTruth(sourceParent)?.container?.strategyId !== sourceParentStrategy
      ) {
        throw new Error(`split source ${d.draggingId} changed floating strategy`);
      }
      const dock =
        wrapper !== undefined && from ? prepareDock(store, d.draggingId, wrapper, from) : undefined;
      store.splitInto(d.draggingId, d.ontoId, {
        id: d.id,
        axis: d.axis,
        edge: d.edge,
        ...(Object.keys(config).length > 0 ? { config } : {}),
        ...(wrapper !== undefined && wrap
          ? {
              [SPLIT_SOURCE_WRAPPER]: {
                ...wrap,
                id: wrapper,
                hints: splitWrapperHints(dockedWrapperHints(store, d.draggingId, from)),
                applyMetadata: dock?.applyMetadata,
              },
            }
          : {}),
      });
      dock?.release();
      trace(
        'dnd',
        `drop: split ${d.draggingId} onto ${d.ontoId} ${d.axis}/${d.edge} as ${d.id}${wrap ? `, wrapped in ${wrap.strategyId}` : ''}`,
      );
    }, 'splitDrop');
  } catch (err) {
    trace('dnd', `drop failed: ${(err as Error).message}`);
  }
}
