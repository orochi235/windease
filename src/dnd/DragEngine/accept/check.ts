import { insertionDissolvesTarget } from '../../../drop-departure.js';
import type { ContainerCap, NodeId } from '../../../node.js';
import type { Store } from '../../../store/index.js';
import { askPolicy } from '../../../store/transaction.js';
import {
  dockPlacementFor,
  dockPreferredSize,
  type FloatInput,
  floatPlacementFor,
} from '../../../tear.js';
import { trace } from '../../../trace.js';
import { acceptsConfigAdmits } from '../../acceptsConfig.js';
import { controlsDeparture } from '../../controlledOrder.js';
import { traceReject } from '../../reject-trace.js';
import { tearInputAt } from '../commit/tear.js';
import {
  dockingFromFor,
  dropBranchVisible,
  isWithin,
  splitDockingFrom,
  tearStrategyFor,
  wraps,
} from '../tree.js';
import type { AcceptItem, AcceptPolicy, DropCandidate, DropWorld } from '../types.js';
import { checkIntent } from './intent.js';
import { type PlacementProjection, prospectiveItems } from './prospective.js';

/** Whether `draggingId` may drop on `targetId` with `intent`: locks, the
 *  intent's own rules, `config.accepts`, the target's `acceptPolicy`, then
 *  `strategy.canAccept`. Runs on every hover sample. */
export function checkAccept(
  world: DropWorld,
  draggingId: NodeId | undefined,
  drop: DropCandidate,
  preparedTear?: FloatInput,
): boolean {
  const { intent, tear = false } = drop;
  const hoveredId = drop.targetId;
  let targetId = hoveredId;
  if (draggingId === undefined) return false;
  const { store, orderControls } = world;
  const source = store.getNodeTruth(draggingId);
  const parentId = source?.membership?.parentId;
  if (
    parentId === undefined ||
    !dropBranchVisible(store, draggingId) ||
    store.isLocked(draggingId, 'move') ||
    store.isLocked(parentId, 'dragOut')
  ) {
    return false;
  }
  const specialized = tear || (intent !== undefined && intent.kind !== 'insert');
  const sameParentCell = intent?.kind === 'cell' && parentId === targetId;
  if (specialized && !sameParentCell && orderControls.has(parentId)) return false;
  if (intent?.kind === 'stack' || intent?.kind === 'split') {
    const parent = store.getNodeTruth(intent.ontoId as NodeId)?.membership?.parentId;
    if (parent === undefined || (parent !== hoveredId && !isWithin(world, parent, hoveredId))) {
      traceReject(world.rejectTraces, hoveredId, 'structural drop target left the hovered branch');
      return false;
    }
    targetId = parent;
  }
  if (intent && !checkIntent(world, targetId, draggingId, intent)) return false;
  if ((tear || intent?.kind === 'cell') && insertionDissolvesTarget(store, targetId, draggingId)) {
    traceReject(world.rejectTraces, targetId, 'departure would dissolve the destination');
    return false;
  }
  if (
    orderControls.size > 0 &&
    controlsDeparture(store, draggingId, targetId, (id) => orderControls.has(id))
  ) {
    traceReject(world.rejectTraces, targetId, 'departure rewrites a controlled ancestor');
    return false;
  }
  if (tear && store.isLocked(targetId, 'arrange')) {
    traceReject(world.rejectTraces, targetId, `tear into lock.arrange`);
    return false;
  }
  if (tear && orderControls.has(targetId)) {
    traceReject(world.rejectTraces, targetId, `tear into a controlled parent`);
    return false;
  }
  const target = store.getNodeTruth(targetId);
  const container = target?.container;
  if (!container || targetId === draggingId || isWithin(world, targetId, draggingId)) {
    traceReject(world.rejectTraces, targetId, `missing container or cyclic drop`);
    return false;
  }
  if (!dropBranchVisible(store, targetId)) {
    traceReject(world.rejectTraces, targetId, 'destination is hidden or destroyed');
    return false;
  }

  if (store.isLocked(targetId, 'accept')) {
    traceReject(world.rejectTraces, targetId, `lock.accept`);
    return false;
  }
  if (tear && (container.config as { accepts?: unknown } | undefined)?.accepts === false) {
    traceReject(world.rejectTraces, targetId, 'accepts: false');
    return false;
  }
  const hoveredContainer =
    hoveredId === targetId ? undefined : store.getNodeTruth(hoveredId)?.container;
  if (
    hoveredId !== targetId &&
    (!hoveredContainer ||
      !dropBranchVisible(store, hoveredId) ||
      store.isLocked(hoveredId, 'accept'))
  ) {
    traceReject(world.rejectTraces, hoveredId, 'hovered container missing or locked');
    return false;
  }

  let projection: PlacementProjection | undefined;
  try {
    if (tear) {
      const strategy = tearStrategyFor(world, draggingId, targetId);
      const input = preparedTear ?? tearInputAt(world, draggingId, targetId, drop.cursor);
      if (!strategy || !input) return false;
      const { patch, state } = floatPlacementFor(store, strategy, draggingId, targetId, input);
      projection = { patch, state, ...(input.size ? { preferredSize: input.size } : {}) };
    } else if (intent?.kind !== 'cell') {
      const newStack = intent?.kind === 'stack' && wraps(world, intent);
      const from =
        intent?.kind === 'split'
          ? splitDockingFrom(world, draggingId, targetId)
          : dockingFromFor(world, draggingId, targetId, newStack);
      if (from) {
        if (orderControls.has(parentId)) {
          traceReject(world.rejectTraces, targetId, `dock from a controlled parent`);
          return false;
        }
        if (orderControls.has(targetId)) {
          traceReject(world.rejectTraces, targetId, `dock into a controlled parent`);
          return false;
        }
        const { patch, record } = dockPlacementFor(store, draggingId, from);
        const preferredSize = dockPreferredSize(store, draggingId, record);
        projection = { patch, ...(preferredSize !== undefined ? { preferredSize } : {}) };
      }
    }
    if (projection) store.assertPlacementPatch(draggingId, projection.patch);
  } catch (error) {
    traceReject(world.rejectTraces, targetId, `${error}`);
    return false;
  }

  const redirectedVerdict = hoveredContainer
    ? () => {
        const options = (hoveredContainer.config ?? {}) as Record<string, unknown>;
        let items: AcceptItem[] | undefined;
        const prospective = () =>
          (items ??= prospectiveItems(world, hoveredId, draggingId, drop, projection, targetId));
        if (
          !acceptsConfigAdmits({
            traced: world.rejectTraces,
            store,
            targetId: hoveredId,
            draggingId,
            accepts: options.accepts,
            withinParent: parentId === hoveredId && !(drop?.intent && wraps(world, drop.intent)),
            prospectiveCount: () => prospective().length,
            tear,
          })
        )
          return false;
        const policy = world.dropTargets.get(hoveredId)?.acceptPolicy;
        return (
          policy &&
          policyVerdict(world.store, policy, hoveredId, {
            items: prospective(),
            options,
            sourceId: draggingId,
          })
        );
      }
    : undefined;

  return checkTargetPolicy(
    world,
    draggingId,
    targetId,
    container,
    parentId === targetId,
    world.dropTargets.get(targetId)?.acceptPolicy,
    drop,
    projection,
    redirectedVerdict,
  );
}

/** Check the same destination policy for a normal cross-container keyboard move. */
export function checkReparentPolicy(
  world: Pick<DropWorld, 'store' | 'getStrategy' | 'naturalSizeOf'>,
  source: NodeId,
  parent: NodeId,
  at: number,
  acceptPolicy: AcceptPolicy | undefined,
): boolean {
  const container = world.store.getNodeTruth(parent)?.container;
  const withinParent = world.store.getNodeTruth(source)?.membership?.parentId === parent;
  return (
    container !== undefined &&
    checkTargetPolicy(world, source, parent, container, withinParent, acceptPolicy, {
      targetId: parent,
      orderIndex: at,
    })
  );
}

function checkTargetPolicy(
  world: Pick<
    DropWorld,
    'store' | 'getStrategy' | 'naturalSizeOf' | 'readWrapperId' | 'readCollapseDrag'
  > &
    Partial<Pick<DropWorld, 'rejectTraces'>>,
  draggingId: NodeId,
  targetId: NodeId,
  container: ContainerCap,
  withinParent: boolean,
  acceptPolicy: AcceptPolicy | undefined,
  drop?: DropCandidate,
  projection?: PlacementProjection,
  redirectedVerdict?: () => boolean | undefined,
): boolean {
  const { store } = world;
  const options = (container.config ?? {}) as Record<string, unknown>;
  const structural = drop?.intent && wraps(world, drop.intent);
  // Build the prospective child list at most once, only when a policy needs it.
  let items: AcceptItem[] | undefined;
  const prospective = (): AcceptItem[] => {
    items ??= prospectiveItems(world, targetId, draggingId, drop, projection);
    return items;
  };

  if (
    !acceptsConfigAdmits({
      traced: world.rejectTraces,
      store,
      targetId,
      draggingId,
      accepts: options.accepts,
      withinParent: withinParent && !structural,
      prospectiveCount: () => prospective().length,
      tear: drop?.tear === true,
    })
  ) {
    return false;
  }

  const hovered = redirectedVerdict?.();
  const verdict =
    hovered === false || !acceptPolicy
      ? undefined
      : policyVerdict(store, acceptPolicy, targetId, {
          items: prospective(),
          options,
          sourceId: draggingId,
        });
  if (hovered === false || verdict === false) {
    traceReject(world.rejectTraces, targetId, 'acceptPolicy said no');
    return false;
  }
  const override = hovered === true || verdict === true;
  const strategy =
    store.getNodeTruth(targetId)?.hints?.render === 'flow'
      ? undefined
      : world.getStrategy?.(container.strategyId);
  if (
    !override &&
    (!withinParent ||
      drop?.intent?.kind === 'cell' ||
      drop?.intent?.kind === 'stack' ||
      (drop !== undefined && (drop.intent === undefined || drop.intent.kind === 'insert')) ||
      drop?.asked !== undefined ||
      structural) &&
    strategy?.canAccept
  ) {
    const items = prospective();
    if (
      !strategy.canAccept(items, options, {
        state:
          projection?.state !== undefined ? projection.state : store.getContainerState(targetId),
        sourceId: draggingId,
        reorder: withinParent && !structural,
      })
    ) {
      traceReject(
        world.rejectTraces,
        targetId,
        `strategy ${strategy.name}.canAccept said no for ${items.length} items`,
      );
      return false;
    }
  }
  if (override && strategy?.canAccept) {
    trace('dnd', `checkAccept ${targetId}: acceptPolicy overrode ${strategy.name}.canAccept`);
  }

  return true;
}

function policyVerdict(
  store: Store,
  policy: AcceptPolicy,
  targetId: NodeId,
  context: Parameters<AcceptPolicy>[0],
): boolean | undefined {
  try {
    return askPolicy(
      store,
      () => policy({ ...context, options: copyPolicyData(context.options) }),
      () => undefined,
    );
  } catch (err) {
    trace('dnd', `checkAccept ${targetId}: acceptPolicy threw, deferring: ${err}`);
    return undefined;
  }
}

/** Copy configuration data without stripping callbacks or changing opaque objects. */
function copyPolicyData<T>(value: T, seen = new WeakMap<object, unknown>()): T {
  if (value === null || typeof value !== 'object') return value;
  const prior = seen.get(value);
  if (prior !== undefined) return prior as T;
  if (value instanceof Date) return new Date(value.getTime()) as T;
  if (value instanceof RegExp) return new RegExp(value) as T;
  if (value instanceof Map) {
    const copy = new Map();
    seen.set(value, copy);
    for (const [key, entry] of value)
      copy.set(copyPolicyData(key, seen), copyPolicyData(entry, seen));
    return copy as T;
  }
  if (value instanceof Set) {
    const copy = new Set();
    seen.set(value, copy);
    for (const entry of value) copy.add(copyPolicyData(entry, seen));
    return copy as T;
  }
  const prototype: object | null = Object.getPrototypeOf(value);
  const copy = Array.isArray(value)
    ? new Array(value.length)
    : prototype === Object.prototype || prototype === null
      ? Object.create(prototype)
      : undefined;
  if (copy === undefined) return value;
  seen.set(value, copy);
  for (const key of Reflect.ownKeys(value)) {
    if (!Object.prototype.propertyIsEnumerable.call(value, key)) continue;
    Object.defineProperty(copy, key, {
      value: copyPolicyData(Reflect.get(value, key), seen),
      enumerable: true,
      configurable: true,
      writable: true,
    });
  }
  return copy as T;
}
