import { readDropConfig } from '../container-config.js';
import { stackIncludes } from '../focus/strategy-visibility.js';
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

/** Commit a stack drop: `draggingId` and `ontoId` become tabs of one container. */
export function dropStack(
  store: Store,
  draggingId: NodeId,
  ontoId: NodeId,
  id: NodeId,
  stackConfig: Record<string, unknown> | undefined,
  from?: Strategy,
): void {
  try {
    const parent = store.getParentTruth(ontoId);
    const onto = store.getNodeTruth(ontoId);
    if (!parent || !onto) return;
    const destination = stackIncludes(store, parent, onto) ? parent.id : id;
    const dock = from && prepareDock(store, draggingId, destination, from);
    store.transact(
      () => {
        store.stackNodes(draggingId, ontoId, {
          id,
          ...(stackConfig ? { config: stackConfig } : {}),
          ...(dock ? { [APPLY_DOCK_METADATA]: dock.applyMetadata } : {}),
        });
        dock?.release();
      },
      dock ? 'dockStack' : 'stackDrop',
    );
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
  /** Id for the container `drop.wrap` puts the source in, made when the drop was planned. */
  wrapperId?: NodeId;
  splitConfig: Record<string, unknown> | undefined;
  dockingFrom?: () => Strategy | undefined;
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
    const wrapFor = () =>
      splitDropWrap(
        store.getNodeTruth(d.targetId)?.container?.config,
        store.getNodeTruth(d.draggingId)?.container?.strategyId,
      );
    const wrapper = d.wrapperId;
    if (!admitted(d.admit)) return;
    // The host named the wrapper when the drop was planned, so check what its callback may have changed.
    const wrap = wrapper === undefined ? undefined : wrapFor();
    if (store.getNodeTruth(d.ontoId)?.membership?.parentId !== d.targetId)
      throw new Error(`split target ${d.ontoId} left destination ${d.targetId}`);
    const inherited = (store.getNodeTruth(d.targetId)?.container?.config ?? {}) as Record<
      string,
      unknown
    >;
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
    }, 'splitDrop');
    trace(
      'dnd',
      `drop: split ${d.draggingId} onto ${d.ontoId} ${d.axis}/${d.edge} as ${d.id}${wrap ? `, wrapped in ${wrap.strategyId}` : ''}`,
    );
  } catch (err) {
    trace('dnd', `drop failed: ${(err as Error).message}`);
  }
}
