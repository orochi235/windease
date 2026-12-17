import type { LayoutCell, LayoutStrategy } from '../../../layout-types.js';
import type { NodeId } from '../../../node.js';
import type { FloatInput } from '../../../tear.js';
import { trace } from '../../../trace.js';
import { splitDropWrap } from '../../structuralDrop.js';
import { dockingFromFor, orderIndexFor, tearStrategyFor, wraps } from '../tree.js';
import type { DropCandidate, DropWorld, Point } from '../types.js';
import { tearInputAt } from './tear.js';

type Strategy = LayoutStrategy<unknown, string, unknown>;

/** How a drop that creates a stack or split names and configures it. */
export interface GroupMakers {
  makeStackId: () => NodeId;
  makeSplitId: () => NodeId;
  splitConfig: Record<string, unknown> | undefined;
}

/**
 * A drop, decided: the operation and every argument the commit used to work out
 * while it ran. Plain data, so the same plan can be applied or tried.
 */
export type DropPlan =
  | {
      readonly kind: 'insert';
      readonly draggingId: NodeId;
      readonly targetId: NodeId;
      /** The `childOrder` index; `undefined` appends. */
      readonly index: number | undefined;
      /** Release a fixed grid cell the source holds. */
      readonly clearCell: boolean;
      /** Dock into a tear-enabled stack, releasing the source's float record. */
      readonly dock?: Strategy;
    }
  | {
      readonly kind: 'cell';
      readonly draggingId: NodeId;
      readonly targetId: NodeId;
      readonly cell: LayoutCell;
    }
  | {
      readonly kind: 'stack';
      readonly draggingId: NodeId;
      readonly ontoId: NodeId;
      /** `ontoId`'s parent: the stack joined, or the container the new stack goes in. */
      readonly parentId: NodeId;
      /** The new stack's id. Absent when the source joins `parentId`. */
      readonly wrapperId?: NodeId;
      readonly config?: Record<string, unknown>;
    }
  | {
      readonly kind: 'split';
      readonly draggingId: NodeId;
      readonly ontoId: NodeId;
      readonly parentId: NodeId;
      readonly axis: 'x' | 'y';
      readonly edge: 'start' | 'end';
      readonly wrapperId: NodeId;
      /** The container `drop.wrap` puts the source in, when the target wraps. */
      readonly sourceWrapperId?: NodeId;
      readonly config?: Record<string, unknown>;
    }
  | {
      readonly kind: 'tear';
      readonly draggingId: NodeId;
      readonly targetId: NodeId;
      readonly cursor: Point;
      readonly strategy: Strategy;
      readonly input: FloatInput;
    };

/** Decide what releasing `hover` would do. `undefined` when it does nothing. */
export function planDrop(
  world: DropWorld,
  makers: GroupMakers,
  draggingId: NodeId,
  hover: DropCandidate,
): DropPlan | undefined {
  const { store } = world;
  const { intent, targetId } = hover;
  if (hover.tear) {
    const { cursor } = hover;
    if (!cursor || world.dropTargets.get(targetId)?.getDropIntent?.(cursor)?.kind === 'reject') {
      return undefined;
    }
    const strategy = tearStrategyFor(world, draggingId, targetId);
    const input = tearInputAt(world, draggingId, targetId, cursor);
    if (!strategy || !input) {
      trace('dnd', `drop failed: tear into ${targetId} lost its strategy or bounds`);
      return undefined;
    }
    return { kind: 'tear', draggingId, targetId, cursor, strategy, input };
  }
  if (intent?.kind === 'stack' || intent?.kind === 'split') {
    const ontoId = intent.ontoId as NodeId;
    const parentId = store.getNodeTruth(ontoId)?.membership?.parentId;
    if (parentId === undefined) return undefined;
    if (intent.kind === 'stack') {
      if (!wraps(world, intent)) return { kind: 'stack', draggingId, ontoId, parentId };
      const wrapperId = world.readWrapperId?.('stack') ?? makers.makeStackId();
      const config = world.newStackConfig;
      return {
        kind: 'stack',
        draggingId,
        ontoId,
        parentId,
        wrapperId,
        ...(config ? { config } : {}),
      };
    }
    const wrapperId = world.readWrapperId?.('split') ?? makers.makeSplitId();
    const wrap = splitDropWrap(
      store.getNodeTruth(parentId)?.container?.config,
      store.getNodeTruth(draggingId)?.container?.strategyId,
    );
    const sourceWrapperId = wrap ? makers.makeStackId() : undefined;
    const config = makers.splitConfig;
    return {
      kind: 'split',
      draggingId,
      ontoId,
      parentId,
      axis: intent.axis,
      edge: intent.edge,
      wrapperId,
      ...(sourceWrapperId !== undefined ? { sourceWrapperId } : {}),
      ...(config ? { config } : {}),
    };
  }
  if (intent?.kind === 'cell') return { kind: 'cell', draggingId, targetId, cell: intent.cell };
  const source = store.getNodeTruth(draggingId)?.membership?.parentId;
  const controlled = Boolean(
    world.orderControls.get(targetId) || (source !== undefined && world.orderControls.get(source)),
  );
  const dock = dockingFromFor(world, draggingId, targetId);
  // A controlled parent's host commits by re-rendering, and cannot dock.
  if (controlled && dock) return undefined;
  return {
    kind: 'insert',
    draggingId,
    targetId,
    index: orderIndexFor(world, draggingId, targetId, hover.asked),
    clearCell: true,
    ...(dock ? { dock } : {}),
  };
}
