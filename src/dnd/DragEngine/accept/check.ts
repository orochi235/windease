import { focusDepartureScope } from '../../../focus/strategy-visibility.js';
import { layoutContextOf, layoutItem, layoutRow } from '../../../layout-node-adapter.js';
import type { ContainerCap, Node, NodeId } from '../../../node.js';
import { strategyOptions } from '../../../same-config.js';
import { wrapperSlotNaturalSize } from '../../../split-fit.js';
import type { Store } from '../../../store/index.js';
import { askPolicy } from '../../../store/transaction.js';
import { recordTrialInputOnce, runTrial } from '../../../store/trial.js';
import type { TruthView } from '../../../store/view.js';
import { holdMeasured } from '../../../tear.js';
import { trace } from '../../../trace.js';
import { acceptsConfigAdmits, acceptsMax } from '../../acceptsConfig.js';
import { traceReject } from '../../reject-trace.js';
import { applyDrop, type DropApplyWorld, type DropChecks } from '../commit/apply.js';
import type { DropPlan } from '../commit/plan.js';
import { effectiveTarget } from '../targets.js';
import { dockingFromFor, dropStrategyAt, isWithin } from '../tree.js';
import type { AcceptItem, AcceptPolicy, DropCandidate, DropWorld } from '../types.js';
import { type DropSite, promotedMeasurement, targetOpen } from './site.js';

type PolicyWorld = Pick<DropWorld, 'store' | 'getStrategy' | 'naturalSizeOf' | 'readCollapseDrag'> &
  Partial<Pick<DropWorld, 'rejectTraces'>> & {
    readonly before?: RowsBefore;
  };

/** What a drop's checks compare the rows it leaves against. */
interface RowsBefore {
  /** How many children each container asked for the drop held, where `accepts.max` caps it. */
  readonly counts: ReadonlyMap<NodeId, number>;
  /** The container that loses a child as the source leaves, past any group emptied with it. */
  readonly vacatedId: NodeId | undefined;
}

/** The check a drop planned at `site` commits behind, made before the drop writes. */
export function acceptChecks(
  world: DropWorld,
  draggingId: NodeId,
  drop: DropCandidate,
  site: DropSite,
): DropChecks {
  const measured = {
    ...world,
    naturalSizeOf: measuredBefore(world, draggingId, site),
    before: rowsBefore(world, draggingId, site),
  };
  return { admits: (plan) => admitsOutcome(measured, draggingId, drop, site, plan) };
}

/** The world's measurements, held for the panes whose container a drop at `site` can prune. */
export function measuredBefore(
  { store, naturalSizeOf }: PolicyWorld,
  draggingId: NodeId,
  {
    sourceParentId,
    promoted,
  }: Pick<DropSite, 'promoted'> & { sourceParentId?: NodeId | undefined },
) {
  return holdMeasured(
    store,
    [
      ...(sourceParentId === undefined ? [] : [{ parent: sourceParentId, id: draggingId }]),
      ...(promoted ? [promoted] : []),
    ],
    naturalSizeOf,
  );
}

/** The children a container's drop policies count: those its layout draws, and always the dragged one. */
function countsChild(store: Store, parent: Node, draggingId: NodeId) {
  const { includeChild } = layoutContextOf(store, parent);
  return (child: Node) => child.id === draggingId || includeChild?.(child) !== false;
}

/** Read {@link RowsBefore} ahead of the drop. */
export function rowsBefore(
  { store }: Pick<PolicyWorld, 'store'>,
  draggingId: NodeId,
  { targetId, hoveredId }: Pick<DropSite, 'targetId' | 'hoveredId'>,
): RowsBefore {
  const counts = new Map<NodeId, number>();
  for (const id of targetId === hoveredId ? [targetId] : [targetId, hoveredId]) {
    const node = store.truth.getNode(id);
    if (!node || acceptsMax(strategyOptions(node.container?.config).accepts) === undefined)
      continue;
    const counted = countsChild(store, node, draggingId);
    let count = 0;
    for (const child of store.truth.getChildren(id))
      if (store.truth.stateOf(child.lifecycle) === 'visible' && counted(child)) count++;
    counts.set(id, count);
  }
  const vacatedId = store.truth.getParent(focusDepartureScope(store.truth, draggingId))?.id;
  return { counts, vacatedId };
}

/** The container the drop left the source in, or its new wrapper, when that is not where `plan` put it. */
function redirectedTo(
  store: Store,
  draggingId: NodeId,
  { targetId, outerId, promoted }: DropSite,
  plan: DropPlan,
): NodeId | undefined {
  const wrapperId = plan.kind === 'stack' || plan.kind === 'split' ? plan.wrapperId : undefined;
  const wrapped = wrapperId !== undefined && isWithin({ store }, draggingId, wrapperId);
  const settledId = store.truth.getParent(wrapped ? wrapperId : draggingId)?.id;
  if (settledId === targetId) return undefined;
  const tookSlot = wrapped || promoted?.id === draggingId;
  return tookSlot && settledId === outerId && !store.truth.getNode(targetId)
    ? undefined
    : settledId;
}

/** Ask the container a `land` hook sent the source to, as if it had been dropped there. */
function admitsRedirect(
  world: PolicyWorld,
  draggingId: NodeId,
  site: DropSite,
  plan: DropPlan,
  acceptPolicyFor: (id: NodeId) => AcceptPolicy | undefined,
): boolean {
  const { store } = world;
  const settledId = redirectedTo(store, draggingId, site, plan);
  const settled = settledId === undefined ? undefined : store.truth.getNode(settledId);
  if (settledId === undefined || !settled?.container) return true;
  trace('dnd', `drop: ${draggingId} → ${site.targetId} redirected to ${settledId}`);
  const acceptPolicy = acceptPolicyFor(settledId);
  return (
    targetOpen(world, settledId) &&
    admitsTarget(
      world,
      draggingId,
      settledId,
      settled.container,
      {
        ...site,
        targetId: settledId,
        hoveredId: settledId,
        withinParent: site.sourceParentId === settledId,
        originalTarget: settled.container,
        originalPolicy: acceptPolicy,
      },
      acceptPolicy,
      { targetId: settledId },
      plan.kind,
    )
  );
}

/** What `id` held before the drop. A container that lost a child to it is no fuller for taking it back. */
function heldBefore({ before }: PolicyWorld, id: NodeId): number | undefined {
  return before?.counts.get(id) ?? (before?.vacatedId === id ? Infinity : undefined);
}

export function applyWorldOf(world: DropWorld): DropApplyWorld {
  return { ...world, orderControlFor: (id) => world.orderControls.get(id) };
}

/**
 * Ask the target's policies, the hovered ancestor's, and those of a container a
 * `land` hook sent the source to, about the tree the drop left.
 */
export function admitsOutcome(
  world: DropWorld & PolicyWorld,
  draggingId: NodeId,
  drop: DropCandidate,
  site: DropSite,
  plan: DropPlan,
): boolean {
  const { store } = world;
  const { targetId, hoveredId } = site;
  const container = store.truth.getNode(targetId)?.container;
  const tear = drop.tear === true;
  const redirectedVerdict =
    hoveredId === targetId
      ? undefined
      : () => {
          const current = store.truth.getNode(hoveredId)?.container;
          const hovered = current ?? site.originalHover?.container;
          if (!hovered) return false;
          const options = strategyOptions(hovered.config);
          let items: AcceptItem[] | undefined;
          const prospective = () => (items ??= itemsIn(world, hoveredId, draggingId, site, tear));
          if (
            !acceptsConfigAdmits({
              traced: world.rejectTraces,
              targetId: hoveredId,
              draggingId,
              sourceKind: site.sourceKind,
              accepts: options.accepts,
              countBefore: heldBefore(world, hoveredId),
              prospectiveCount: () => prospective().length,
              tear,
            })
          )
            return false;
          const policy = current
            ? world.dropTargets.get(hoveredId)?.acceptPolicy
            : site.originalHover?.policy;
          return (
            policy &&
            policyVerdict(store, policy, hoveredId, {
              items: prospective(),
              options,
              sourceId: draggingId,
            })
          );
        };
  const acceptPolicyFor = (id: NodeId) => {
    const current = () => effectiveTarget(world.dropTargets.get(id));
    const target = current();
    recordTrialInputOnce(store, `drop-policy:${id}`, () => () => current() === target);
    return target?.acceptPolicy;
  };
  return (
    admitsTarget(
      world,
      draggingId,
      targetId,
      container,
      site,
      container ? acceptPolicyFor(targetId) : site.originalPolicy,
      drop,
      plan.kind,
      redirectedVerdict,
    ) && admitsRedirect(world, draggingId, site, plan, acceptPolicyFor)
  );
}

/** What a keyboard move is tried and committed in. */
export type MoveWorld = PolicyWorld & Pick<DropApplyWorld, 'orderControlFor'>;

/** Where `source` sits in `view` once moved out of `from`, or undefined if it never left. */
export function settledSlot(
  view: TruthView,
  source: NodeId,
  from: NodeId | undefined,
  target: NodeId,
): number | undefined {
  const parent = view.getNode(source)?.membership?.parentId;
  if (parent === undefined || (parent === from && from !== target)) return undefined;
  return view.getNode(parent)?.container?.childOrder.indexOf(source);
}

/** The insert a keyboard move of `source` to `index` in `parent` makes. A pane carrying focus
 *  is selected in the stack it joins, so focus stays on a pane that shows. */
export function movePlan(
  world: PolicyWorld,
  source: NodeId,
  parent: NodeId,
  index: number,
): DropPlan {
  const { store } = world;
  const dock = dockingFromFor({ ...world, newStackConfig: undefined }, source, parent);
  const { focusedId } = store.truth;
  const withinParent = store.truth.getNode(source)?.membership?.parentId === parent;
  return {
    kind: 'insert',
    draggingId: source,
    targetId: parent,
    index,
    clearCell: withinParent,
    ...(dock ? { dock } : {}),
    select:
      !withinParent &&
      focusedId !== null &&
      (focusedId === source || isWithin({ store }, focusedId, source)),
  };
}

/**
 * The slot a keyboard move of `source` to `at` in `parent` settles in, tried
 * on the tree the move would leave. Undefined when the destination's policies
 * refuse that tree.
 */
export function checkReparentPolicy(
  world: MoveWorld,
  source: NodeId,
  parent: NodeId,
  at: number,
  acceptPolicyFor: (id: NodeId) => AcceptPolicy | undefined = () => undefined,
): number | undefined {
  const { store } = world;
  if (!store.truth.getNode(parent)?.container) return undefined;
  const from = store.truth.getNode(source)?.membership?.parentId;
  const outcome = runTrial(store, () =>
    applyDrop(
      { ...world, newStackConfig: undefined },
      movePlan(world, source, parent, at),
      reparentChecks(world, source, parent, acceptPolicyFor),
    ),
  );
  return outcome.ok && outcome.result
    ? settledSlot(outcome.reader, source, from, parent)
    : undefined;
}

/** The checks a keyboard move of `source` into `parent` commits behind. */
export function reparentChecks(
  world: PolicyWorld,
  source: NodeId,
  parent: NodeId,
  acceptPolicyFor: (id: NodeId) => AcceptPolicy | undefined = () => undefined,
): DropChecks {
  const { store } = world;
  const acceptPolicy = acceptPolicyFor(parent);
  const moving = store.truth.getNode(source);
  const sourceParentId = moving?.membership?.parentId;
  const target = store.truth.getNode(parent);
  const originalTarget = target?.container;
  const originalStrategy = dropStrategyAt(world, target);
  const promoted = promotedMeasurement(store, source, parent);
  const measured = {
    ...world,
    naturalSizeOf: measuredBefore(world, source, {
      sourceParentId,
      ...(promoted ? { promoted } : {}),
    }),
    before: rowsBefore(world, source, { targetId: parent, hoveredId: parent }),
  };
  return {
    admits: (plan) => {
      const container = store.truth.getNode(parent)?.container;
      if (!originalTarget || sourceParentId === undefined) return false;
      const site: DropSite = {
        targetId: parent,
        hoveredId: parent,
        outerId: target?.membership?.parentId,
        sourceParentId,
        sourceKind: moving?.kind,
        originalTarget,
        originalPolicy: acceptPolicy,
        originalStrategy,
        ...(promoted ? { promoted } : {}),
        withinParent: sourceParentId === parent,
        structural: false,
      };
      return (
        admitsTarget(
          measured,
          source,
          parent,
          container,
          site,
          acceptPolicy,
          { targetId: parent },
          plan.kind,
        ) && admitsRedirect(measured, source, site, plan, acceptPolicyFor)
      );
    },
  };
}

/** The target's visible children as the drop left them, measured where each was mounted. */
function itemsIn(
  world: PolicyWorld,
  parentId: NodeId,
  draggingId: NodeId,
  site: Pick<DropSite, 'sourceParentId' | 'promoted' | 'incumbent'>,
  tear: boolean,
): AcceptItem[] {
  const { store } = world;
  const parent = store.truth.getNode(parentId);
  const incumbent = site.incumbent?.membership?.parentId === parentId ? site.incumbent : undefined;
  const wrapper = incumbent && store.truth.getParent(incumbent.id);
  const measure = (id: NodeId) => {
    const arriving = id === draggingId;
    const promoted = site.promoted?.id === id ? site.promoted : undefined;
    return (
      world.naturalSizeOf?.(arriving ? site.sourceParentId : parentId, id) ??
      (promoted && world.naturalSizeOf?.(promoted.parent, id)) ??
      (incumbent && wrapper?.id === id
        ? wrapperSlotNaturalSize(
            store,
            wrapper,
            incumbent,
            world.naturalSizeOf?.(parentId, incumbent.id),
          )
        : undefined)
    );
  };
  if (!parent) {
    const { promoted } = site;
    if (promoted?.parent !== parentId || !promoted.admission) return [];
    const child = store.truth.getNode(promoted.id);
    if (!child?.membership) return [];
    const { host, placement, hints } = promoted.admission;
    const { hints: _promotedHints, ...survivor } = child;
    return [
      layoutItem(
        store.truth,
        {
          ...survivor,
          ...(hints ? { hints } : {}),
          membership: { ...child.membership, parentId, placement },
        },
        {
          ...host,
          natural: measure,
          drag: world.readCollapseDrag ? (world.readCollapseDrag() ?? undefined) : host.drag,
        },
        { parentId },
      ),
    ] as AcceptItem[];
  }
  const host = layoutContextOf(store, parent);
  const { items } = layoutRow(
    store.truth,
    parentId,
    {
      natural: measure,
      drag: world.readCollapseDrag ? (world.readCollapseDrag() ?? undefined) : host.drag,
      includeChild: countsChild(store, parent, draggingId),
      pointer: undefined,
      registry: host.registry,
    },
    { withoutNatural: tear ? draggingId : undefined },
  );
  return items as AcceptItem[];
}

function admitsTarget(
  world: PolicyWorld,
  draggingId: NodeId,
  targetId: NodeId,
  current: ContainerCap | undefined,
  site: DropSite,
  acceptPolicy: AcceptPolicy | undefined,
  drop: DropCandidate,
  kind: DropPlan['kind'],
  redirectedVerdict?: () => boolean | undefined,
): boolean {
  const { store } = world;
  // Coordinate writes need their destination. Inserts can promote their arrival.
  if (!current && (kind === 'tear' || kind === 'cell')) {
    traceReject(world.rejectTraces, targetId, 'the drop dissolves its destination');
    return false;
  }
  const container = current ?? site.originalTarget;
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
      targetId,
      draggingId,
      sourceKind: site.sourceKind,
      accepts: options.accepts,
      countBefore: heldBefore(world, targetId),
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
  const override = verdict === true;
  const target = store.truth.getNode(targetId);
  const strategy = target ? dropStrategyAt(world, target) : site.originalStrategy;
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
        state: container.state,
        sourceId: draggingId,
        reorder: withinParent,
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
      () => policy({ ...context, items: context.items.slice() }),
      () => undefined,
    );
  } catch (err) {
    trace('dnd', `checkAccept ${targetId}: acceptPolicy threw, deferring: ${err}`);
    return undefined;
  }
}
