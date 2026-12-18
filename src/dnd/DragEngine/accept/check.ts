import { resolveCollapse } from '../../../collapse.js';
import { nodeToLayoutItem } from '../../../layout-node-adapter.js';
import type { ContainerCap, NodeId } from '../../../node.js';
import { strategyOptions } from '../../../same-config.js';
import type { Store } from '../../../store/index.js';
import { askPolicy } from '../../../store/transaction.js';
import { runTrial } from '../../../store/trial.js';
import { trace } from '../../../trace.js';
import { acceptsConfigAdmits } from '../../acceptsConfig.js';
import { traceReject } from '../../reject-trace.js';
import { applyDrop, type DropApplyWorld, type DropChecks } from '../commit/apply.js';
import { dropStrategyAt } from '../tree.js';
import type { AcceptItem, AcceptPolicy, DropCandidate, DropWorld } from '../types.js';
import { type DropSite, siteFor } from './site.js';

type PolicyWorld = Pick<DropWorld, 'store' | 'getStrategy' | 'naturalSizeOf' | 'readCollapseDrag'> &
  Partial<Pick<DropWorld, 'rejectTraces'>>;

/** The checks a committed drop runs: `ready` before it writes, `admits` on what it wrote. */
export function acceptChecks(
  world: DropWorld,
  draggingId: NodeId,
  drop: DropCandidate,
): Required<DropChecks> {
  let site: DropSite | undefined;
  return {
    ready: () => {
      site = siteFor(world, draggingId, drop);
      return site !== undefined;
    },
    admits: () => site !== undefined && admitsOutcome(world, draggingId, drop, site),
  };
}

export function applyWorldOf(world: DropWorld): DropApplyWorld {
  return { ...world, orderControlFor: (id) => world.orderControls.get(id) };
}

/** Ask the target's policies, and the hovered ancestor's, about the tree the drop left. */
export function admitsOutcome(
  world: DropWorld,
  draggingId: NodeId,
  drop: DropCandidate,
  site: DropSite,
): boolean {
  const { store } = world;
  const { targetId, hoveredId } = site;
  const container = store.truth.getNode(targetId)?.container;
  const tear = drop.tear === true;
  const redirectedVerdict =
    hoveredId === targetId
      ? undefined
      : () => {
          const hovered = store.truth.getNode(hoveredId)?.container;
          if (!hovered) return false;
          const options = strategyOptions(hovered.config);
          let items: AcceptItem[] | undefined;
          const prospective = () => (items ??= itemsIn(world, hoveredId, draggingId, site, tear));
          if (
            !acceptsConfigAdmits({
              traced: world.rejectTraces,
              store,
              targetId: hoveredId,
              draggingId,
              accepts: options.accepts,
              withinParent: site.sourceParentId === hoveredId && !site.structural,
              prospectiveCount: () => prospective().length,
              tear,
            })
          )
            return false;
          const policy = world.dropTargets.get(hoveredId)?.acceptPolicy;
          return (
            policy &&
            policyVerdict(store, policy, hoveredId, {
              items: prospective(),
              options,
              sourceId: draggingId,
            })
          );
        };
  // A tear or cell drop names a place in the destination. An insert may
  // dissolve it, but still goes through the destination's rejection policy.
  if (!container && (tear || drop.intent?.kind === 'cell')) {
    traceReject(world.rejectTraces, targetId, 'the drop dissolves its destination');
    return false;
  }
  return admitsTarget(
    world,
    draggingId,
    targetId,
    container ?? site.originalTarget,
    site,
    container ? world.dropTargets.get(targetId)?.acceptPolicy : site.originalPolicy,
    drop,
    redirectedVerdict,
  );
}

/**
 * Whether a keyboard move of `source` to `at` in `parent` passes the
 * destination's policies, tried on the tree the move would leave.
 */
export function checkReparentPolicy(
  world: PolicyWorld,
  source: NodeId,
  parent: NodeId,
  at: number,
  acceptPolicy: AcceptPolicy | undefined,
): boolean {
  const { store } = world;
  if (!store.truth.getNode(parent)?.container) return false;
  const withinParent = store.truth.getNode(source)?.membership?.parentId === parent;
  const outcome = runTrial(store, () =>
    applyDrop(
      {
        store,
        getStrategy: world.getStrategy,
        newStackConfig: undefined,
        orderControlFor: () => undefined,
      },
      { kind: 'insert', draggingId: source, targetId: parent, index: at, clearCell: withinParent },
      reparentChecks(world, source, parent, acceptPolicy),
    ),
  );
  return outcome.ok && outcome.result;
}

/** The checks a keyboard move of `source` into `parent` commits behind. */
export function reparentChecks(
  world: PolicyWorld,
  source: NodeId,
  parent: NodeId,
  acceptPolicy: AcceptPolicy | undefined,
): DropChecks {
  const { store } = world;
  const sourceParentId = store.truth.getNode(source)?.membership?.parentId;
  const originalTarget = store.truth.getNode(parent)?.container;
  return {
    admits: () => {
      const container = store.truth.getNode(parent)?.container;
      if (!container || !originalTarget || sourceParentId === undefined) return false;
      return admitsTarget(
        world,
        source,
        parent,
        container,
        {
          targetId: parent,
          hoveredId: parent,
          sourceParentId,
          originalTarget,
          originalPolicy: acceptPolicy,
          withinParent: sourceParentId === parent,
          structural: false,
        },
        acceptPolicy,
        { targetId: parent },
      );
    },
  };
}

/** The target's visible children as the drop left them, measured where each was mounted. */
function itemsIn(
  world: PolicyWorld,
  parentId: NodeId,
  draggingId: NodeId,
  site: Pick<DropSite, 'sourceParentId' | 'promoted'>,
  tear: boolean,
): AcceptItem[] {
  const { store } = world;
  const drag = world.readCollapseDrag?.();
  const items: AcceptItem[] = [];
  for (const child of store.truth.getChildren(parentId)) {
    if (child.lifecycle.state !== 'visible') continue;
    const item = nodeToLayoutItem(child) as AcceptItem;
    const held = resolveCollapse(store.truth, {
      id: child.id,
      parentId,
      ...(drag ? { drag } : {}),
    });
    if (held) item.collapse = held;
    const arriving = child.id === draggingId;
    if (item.hints?.sizing && !(arriving && tear)) {
      const natural = world.naturalSizeOf?.(arriving ? site.sourceParentId : parentId, child.id);
      const promoted = site.promoted?.id === child.id ? site.promoted : undefined;
      const measured = natural ?? (promoted && world.naturalSizeOf?.(promoted.parent, child.id));
      if (measured) item.natural = measured;
    }
    items.push(item);
  }
  return items;
}

function admitsTarget(
  world: PolicyWorld,
  draggingId: NodeId,
  targetId: NodeId,
  container: ContainerCap,
  site: DropSite,
  acceptPolicy: AcceptPolicy | undefined,
  drop: DropCandidate,
  redirectedVerdict?: () => boolean | undefined,
): boolean {
  const { store } = world;
  const { withinParent, structural } = site;
  const options = strategyOptions(container.config);
  const tear = drop.tear === true;
  // Build the child list at most once, only when a policy needs it.
  let items: AcceptItem[] | undefined;
  const prospective = (): AcceptItem[] =>
    (items ??= itemsIn(world, targetId, draggingId, site, tear));

  if (
    !acceptsConfigAdmits({
      traced: world.rejectTraces,
      store,
      targetId,
      draggingId,
      accepts: options.accepts,
      withinParent: withinParent && !structural,
      prospectiveCount: () => prospective().length,
      tear,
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
  const strategy = dropStrategyAt(world, store.truth.getNode(targetId));
  if (
    !override &&
    (!withinParent ||
      drop.intent?.kind === 'cell' ||
      drop.intent?.kind === 'stack' ||
      drop.intent === undefined ||
      drop.intent.kind === 'insert' ||
      drop.asked !== undefined ||
      structural) &&
    strategy?.canAccept
  ) {
    const items = prospective();
    if (
      !strategy.canAccept(items, options, {
        state: store.truth.getContainerState(targetId),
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
      () => policy(copyPolicyData(context)),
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
  if (value instanceof URL) return new URL(value.href) as T;
  if (value instanceof Map) {
    const copy = new Map();
    seen.set(value, copy);
    for (const [key, entry] of value) copy.set(key, copyPolicyData(entry, seen));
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
