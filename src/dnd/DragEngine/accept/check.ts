import { resolveLiveCollapse } from '../../../collapse.js';
import { nodeToLayoutItem } from '../../../layout-node-adapter.js';
import type { PreviewOutcome } from '../../../layout-types.js';
import type { ContainerCap, NodeId } from '../../../node.js';
import { strategyOptions } from '../../../same-config.js';
import type { Store } from '../../../store/index.js';
import { askPolicy } from '../../../store/transaction.js';
import { runTrial, type TrialOutcome } from '../../../store/trial.js';
import type { FloatInput } from '../../../tear.js';
import { trace } from '../../../trace.js';
import { acceptsConfigAdmits } from '../../acceptsConfig.js';
import { controlsDeparture } from '../../controlledOrder.js';
import { traceReject } from '../../reject-trace.js';
import { applyDrop, type DropApplyWorld, type DropChecks } from '../commit/apply.js';
import { planDrop } from '../commit/plan.js';
import { dockingFromFor, dropBranchVisible, isWithin, splitDockingFrom, wraps } from '../tree.js';
import type { AcceptItem, AcceptPolicy, DropCandidate, DropWorld } from '../types.js';
import { checkIntent } from './intent.js';

type PolicyWorld = Pick<DropWorld, 'store' | 'getStrategy' | 'naturalSizeOf' | 'readCollapseDrag'> &
  Partial<Pick<DropWorld, 'rejectTraces'>>;

/** Where a drop lands, read from the tree before it. */
interface DropSite {
  /** The container the source joins, or whose child it wraps. */
  readonly targetId: NodeId;
  /** The container the pointer is over: `targetId` or an ancestor of it. */
  readonly hoveredId: NodeId;
  /** The source's parent before the drop, where its natural size is measured. */
  readonly sourceParentId: NodeId;
  /** The source already sits in the target. */
  readonly withinParent: boolean;
  /** The drop wraps the onto-child in a new group. */
  readonly structural: boolean;
}

/**
 * Whether `draggingId` may drop on `drop.targetId`: the source and target
 * checks on the tree as it is, then a trial of the drop, asking the target's
 * `config.accepts`, `acceptPolicy` and `strategy.canAccept` about the tree the
 * drop leaves. Runs on every hover sample.
 */
export function checkAccept(
  world: DropWorld,
  draggingId: NodeId | undefined,
  drop: DropCandidate,
  preparedTear?: FloatInput,
): boolean {
  if (draggingId === undefined) return false;
  const tried = trialFor(world, draggingId, drop, preparedTear);
  if (!tried) return false;
  const { site, outcome } = tried;
  if (!outcome.ok) {
    traceReject(world.rejectTraces, site.targetId, String(outcome.refusal));
    return false;
  }
  return outcome.result;
}

/**
 * @internal The tree an accepted drop of `draggingId` leaves, from the trial
 * `checkAccept` cached, for the hosts on the destination side to lay out.
 * Undefined for a tear, whose float point moves every sample, and for a drop
 * the checks refuse.
 */
export function dropOutcomeFor(
  world: DropWorld,
  draggingId: NodeId,
  drop: DropCandidate,
): PreviewOutcome | undefined {
  if (drop.tear) return undefined;
  const tried = trialFor(world, draggingId, drop);
  if (!tried?.outcome.ok || !tried.outcome.result) return undefined;
  const { outcome, site } = tried;
  return {
    reader: outcome.reader,
    touched: outcome.touched,
    targetId: site.targetId,
    hoveredId: site.hoveredId,
  };
}

/** Where `drop` lands and its trial, reused from `world.trials` while its plan holds. */
function trialFor(
  world: DropWorld,
  draggingId: NodeId,
  drop: DropCandidate,
  preparedTear?: FloatInput,
): { site: DropSite; outcome: TrialOutcome<boolean> } | undefined {
  const site = siteFor(world, draggingId, drop);
  if (!site) return undefined;
  const plan = planDrop(world, draggingId, drop, preparedTear ? { tear: preparedTear } : {});
  if (!plan) return undefined;
  // A host's policy or strategy that throws is a fault to report, not a refusal.
  let hostError: { readonly error: unknown } | undefined;
  const run = () =>
    runTrial(world.store, () =>
      applyDrop(applyWorldOf(world), plan, {
        admits: () => {
          try {
            return admitsOutcome(world, draggingId, drop, site);
          } catch (error) {
            hostError = { error };
            throw error;
          }
        },
      }),
    );
  const outcome = (
    world.trials?.reuseOrRun(
      plan,
      `${drop.targetId}|${drop.asked}`,
      run,
      () => hostError === undefined,
    ) ?? { outcome: run() }
  ).outcome;
  if (hostError) throw hostError.error;
  return { site, outcome };
}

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

function applyWorldOf(world: DropWorld): DropApplyWorld {
  return { ...world, orderControlFor: (id) => world.orderControls.get(id) };
}

/** The checks that read the tree before the drop. `undefined` refuses it. */
function siteFor(world: DropWorld, draggingId: NodeId, drop: DropCandidate): DropSite | undefined {
  const { intent, tear = false } = drop;
  const hoveredId = drop.targetId;
  let targetId = hoveredId;
  const { store, orderControls } = world;
  const source = store.getNodeTruth(draggingId);
  const parentId = source?.membership?.parentId;
  if (
    parentId === undefined ||
    !dropBranchVisible(store, draggingId) ||
    store.isLocked(draggingId, 'move') ||
    store.isLocked(parentId, 'dragOut')
  ) {
    return undefined;
  }
  const specialized = tear || (intent !== undefined && intent.kind !== 'insert');
  if (specialized && intent?.kind !== 'cell' && orderControls.has(parentId)) return undefined;
  if (intent?.kind === 'stack' || intent?.kind === 'split') {
    const parent = store.getNodeTruth(intent.ontoId as NodeId)?.membership?.parentId;
    if (parent === undefined || (parent !== hoveredId && !isWithin(world, parent, hoveredId))) {
      traceReject(world.rejectTraces, hoveredId, 'structural drop target left the hovered branch');
      return undefined;
    }
    targetId = parent;
  }
  if (intent && !checkIntent(world, targetId, draggingId, intent)) return undefined;
  if (
    orderControls.size > 0 &&
    controlsDeparture(store, draggingId, targetId, (id) => orderControls.has(id))
  ) {
    traceReject(world.rejectTraces, targetId, 'departure rewrites a controlled ancestor');
    return undefined;
  }
  if (tear && store.isLocked(targetId, 'arrange')) {
    traceReject(world.rejectTraces, targetId, `tear into lock.arrange`);
    return undefined;
  }
  if (tear && orderControls.has(targetId)) {
    traceReject(world.rejectTraces, targetId, `tear into a controlled parent`);
    return undefined;
  }
  const container = store.getNodeTruth(targetId)?.container;
  if (!container || targetId === draggingId || isWithin(world, targetId, draggingId)) {
    traceReject(world.rejectTraces, targetId, `missing container or cyclic drop`);
    return undefined;
  }
  if (!dropBranchVisible(store, targetId)) {
    traceReject(world.rejectTraces, targetId, 'destination is hidden or destroyed');
    return undefined;
  }
  if (store.isLocked(targetId, 'accept')) {
    traceReject(world.rejectTraces, targetId, `lock.accept`);
    return undefined;
  }
  if (tear && strategyOptions(container.config).accepts === false) {
    traceReject(world.rejectTraces, targetId, 'accepts: false');
    return undefined;
  }
  if (
    hoveredId !== targetId &&
    (!store.getNodeTruth(hoveredId)?.container ||
      !dropBranchVisible(store, hoveredId) ||
      store.isLocked(hoveredId, 'accept'))
  ) {
    traceReject(world.rejectTraces, hoveredId, 'hovered container missing or locked');
    return undefined;
  }
  if (!tear && intent?.kind !== 'cell') {
    const newStack = intent?.kind === 'stack' && wraps(world, intent);
    const from =
      intent?.kind === 'split'
        ? splitDockingFrom(world, draggingId, targetId)
        : dockingFromFor(world, draggingId, targetId, newStack);
    if (from && orderControls.has(parentId)) {
      traceReject(world.rejectTraces, targetId, `dock from a controlled parent`);
      return undefined;
    }
    if (from && orderControls.has(targetId)) {
      traceReject(world.rejectTraces, targetId, `dock into a controlled parent`);
      return undefined;
    }
  }
  return {
    targetId,
    hoveredId,
    sourceParentId: parentId,
    withinParent: parentId === targetId,
    structural: intent !== undefined && wraps(world, intent),
  };
}

/** Ask the target's policies, and the hovered ancestor's, about the tree the drop left. */
function admitsOutcome(
  world: DropWorld,
  draggingId: NodeId,
  drop: DropCandidate,
  site: DropSite,
): boolean {
  const { store } = world;
  const { targetId, hoveredId } = site;
  const container = store.getNodeTruth(targetId)?.container;
  const tear = drop.tear === true;
  const redirectedVerdict =
    hoveredId === targetId
      ? undefined
      : () => {
          const hovered = store.getNodeTruth(hoveredId)?.container;
          if (!hovered) return false;
          const options = strategyOptions(hovered.config);
          let items: AcceptItem[] | undefined;
          const prospective = () =>
            (items ??= itemsIn(world, hoveredId, draggingId, site.sourceParentId, tear));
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
  if (!container) {
    // A tear or a cell drop names a place in the destination; an insert's survivor joins the parent it unsplit into.
    if (tear || drop.intent?.kind === 'cell' || redirectedVerdict?.() === false) {
      traceReject(world.rejectTraces, targetId, 'the drop dissolves its destination');
      return false;
    }
    trace('dnd', `checkAccept ${targetId}: the drop dissolves its destination`);
    return true;
  }
  return admitsTarget(
    world,
    draggingId,
    targetId,
    container,
    site,
    world.dropTargets.get(targetId)?.acceptPolicy,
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
  if (!store.getNodeTruth(parent)?.container) return false;
  const withinParent = store.getNodeTruth(source)?.membership?.parentId === parent;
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
  const sourceParentId = world.store.getNodeTruth(source)?.membership?.parentId;
  return {
    admits: () => {
      const container = world.store.getNodeTruth(parent)?.container;
      if (!container || sourceParentId === undefined) return false;
      return admitsTarget(
        world,
        source,
        parent,
        container,
        {
          targetId: parent,
          hoveredId: parent,
          sourceParentId,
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
  sourceParentId: NodeId,
  tear: boolean,
): AcceptItem[] {
  const { store } = world;
  const drag = world.readCollapseDrag?.();
  const items: AcceptItem[] = [];
  for (const child of store.getChildrenTruth(parentId)) {
    if (child.lifecycle.state !== 'visible') continue;
    const item = nodeToLayoutItem(child) as AcceptItem;
    const held = resolveLiveCollapse({ store, id: child.id, parentId, ...(drag ? { drag } : {}) });
    if (held) item.collapse = held;
    const arriving = child.id === draggingId;
    if (item.hints?.sizing && !(arriving && tear)) {
      const natural = world.naturalSizeOf?.(arriving ? sourceParentId : parentId, child.id);
      if (natural) item.natural = natural;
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
    (items ??= itemsIn(world, targetId, draggingId, site.sourceParentId, tear));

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
  const strategy =
    store.getNodeTruth(targetId)?.hints?.render === 'flow'
      ? undefined
      : world.getStrategy?.(container.strategyId);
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
        state: store.getContainerState(targetId),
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
