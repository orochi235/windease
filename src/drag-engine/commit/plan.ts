import type { WrapConfig } from '../../container-config.js';
import { WRAPPED_INSERT_EDGE } from '../../dnd/dropIntent.js';
import { insertDropWrap, splitDropWrap } from '../../dnd/structuralDrop.js';
import type { LayoutCell, LayoutStrategy } from '../../layout-types.js';
import { asNodeId, type NodeId } from '../../node.js';
import type { Store } from '../../store/index.js';
import type { DragFloatInput } from '../../tear/types.js';
import { trace } from '../../trace.js';
import {
  dockingFromFor,
  orderIndexFor,
  splitDockingFrom,
  tearStrategyFor,
  wraps,
} from '../tree.js';
import type { DropCandidate, DropWorld } from '../types.js';
import { tearInputAt } from './tear.js';

type Strategy = LayoutStrategy<unknown, string, unknown>;

/** Ids `${prefix}-N` counting up, skipping held IDs and the other wrapper in this plan. */
export function createIdMaker(store: Store, prefix: string): (reserved?: NodeId) => NodeId {
  let seq = 0;
  return (reserved) => {
    let candidate: NodeId;
    do {
      seq += 1;
      candidate = `${prefix}-${seq}` as NodeId;
    } while (candidate === reserved || store.truth.getNode(candidate) !== undefined);
    return candidate;
  };
}

/** How a drop that creates a stack or split names and configures it. */
export interface GroupMakers {
  makeStackId: (reserved?: NodeId) => NodeId;
  makeSplitId: (reserved?: NodeId) => NodeId;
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
      /** A main-axis edge can create a container for the incoming pane. */
      readonly wrap?: { id: NodeId; config: WrapConfig };
      /** Select the pane in the stack it lands in, whatever the stack's `show` says. */
      readonly select?: boolean | undefined;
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
      readonly strategy: Strategy;
      readonly input: DragFloatInput;
    };

/** Decide what releasing `hover` would do. `undefined` when it does nothing. */
export function planDrop(
  world: DropWorld,
  draggingId: NodeId,
  hover: DropCandidate,
  {
    makers,
    tear: preparedTear,
  }: {
    /** Name new groups. Without them a drop takes the world's reserved ids, or provisional ones. */
    makers?: Pick<GroupMakers, 'makeStackId' | 'makeSplitId'>;
    /** Tear geometry already read for this hover. */
    tear?: DragFloatInput;
  } = {},
): DropPlan | undefined {
  const { store } = world;
  const { intent, targetId } = hover;
  const nameFor = (kind: 'stack' | 'split', reserved?: NodeId) => {
    const proposed =
      world.readWrapperId?.(kind, reserved) ??
      (kind === 'stack' ? makers?.makeStackId : makers?.makeSplitId)?.(reserved);
    return proposed === undefined || (kind === 'split' && proposed === reserved)
      ? createIdMaker(store, kind)(reserved)
      : proposed;
  };
  if (hover.tear) {
    const strategy = tearStrategyFor(world, draggingId, targetId);
    const input = preparedTear ?? tearInputAt(world, draggingId, targetId, hover.cursor);
    if (!strategy || !input) {
      trace('dnd', `drop: tear into ${targetId} has no strategy or bounds`);
      return undefined;
    }
    return { kind: 'tear', draggingId, targetId, strategy, input };
  }
  if (intent?.kind === 'stack' || intent?.kind === 'split') {
    const ontoId = intent.ontoId as NodeId;
    const parentId = store.truth.getNode(ontoId)?.membership?.parentId;
    if (parentId === undefined) return undefined;
    if (intent.kind === 'stack') {
      if (!wraps(world, intent)) return { kind: 'stack', draggingId, ontoId, parentId };
      const wrapperId = nameFor('stack');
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
    let wrapperId = nameFor('split');
    const wrap = splitDropWrap(
      store.truth.getNode(parentId)?.container?.config,
      store.truth.getNode(draggingId)?.container?.strategyId,
    );
    const sourceWrapperId = wrap ? nameFor('stack', wrapperId) : undefined;
    if (sourceWrapperId === wrapperId) wrapperId = nameFor('split', sourceWrapperId);
    const config = world.newSplitConfig;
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
  let index: number | undefined;
  if (intent?.kind === 'cell') {
    const { cell } = intent;
    if (cell.flowBefore === undefined) return { kind: 'cell', draggingId, targetId, cell };
    const order = store.truth.getNode(targetId)?.container?.childOrder;
    const target = order?.indexOf(asNodeId(cell.flowBefore)) ?? -1;
    if (target < 0) return undefined;
    const from = order?.indexOf(draggingId) ?? -1;
    index = from >= 0 && from < target ? target - 1 : target;
  } else index = orderIndexFor(world, draggingId, targetId, hover.asked);
  const source = store.truth.getNode(draggingId)?.membership?.parentId;
  const controlled = Boolean(
    world.orderControls.get(targetId) || (source !== undefined && world.orderControls.get(source)),
  );
  if (intent?.kind === 'insert' && intent[WRAPPED_INSERT_EDGE] && source !== targetId) {
    const config = insertDropWrap(
      store.truth.getNode(targetId)?.container?.config,
      store.truth.getNode(draggingId)?.container?.strategyId,
    );
    if (config) {
      if (controlled) return undefined;
      const dock = splitDockingFrom(world, draggingId, targetId);
      return {
        kind: 'insert',
        draggingId,
        targetId,
        index,
        clearCell: true,
        wrap: { id: nameFor('stack'), config },
        ...(dock ? { dock } : {}),
      };
    }
  }
  return insertPlan(world, draggingId, targetId, index, controlled, { clearCell: true });
}

/** Build the insert shared by pointer and keyboard moves into an existing container. */
export function insertPlan(
  world: Pick<DropWorld, 'store' | 'getStrategy' | 'newStackConfig'>,
  draggingId: NodeId,
  targetId: NodeId,
  index: number | undefined,
  controlled: boolean,
  options: Pick<Extract<DropPlan, { kind: 'insert' }>, 'clearCell' | 'select'>,
): DropPlan | undefined {
  const dock = dockingFromFor(world, draggingId, targetId);
  if (controlled && dock) return undefined;
  return {
    kind: 'insert',
    draggingId,
    targetId,
    index,
    ...options,
    ...(dock ? { dock } : {}),
  };
}
