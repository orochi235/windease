import { layoutContextOf, layoutItem, layoutRow } from '../../../layout-node-adapter.js';
import type { ContainerCap, Node, NodeId } from '../../../node.js';
import { strategyOptions } from '../../../same-config.js';
import { wrapperSlotNaturalSize } from '../../../split-fit.js';
import type { Store } from '../../../store/index.js';
import { askPolicy } from '../../../store/transaction.js';
import { runTrial } from '../../../store/trial.js';
import { holdMeasured } from '../../../tear.js';
import { trace } from '../../../trace.js';
import { acceptsConfigAdmits } from '../../acceptsConfig.js';
import { traceReject } from '../../reject-trace.js';
import { applyDrop, type DropApplyWorld, type DropChecks } from '../commit/apply.js';
import type { DropPlan } from '../commit/plan.js';
import { dropStrategyAt } from '../tree.js';
import type { AcceptItem, AcceptPolicy, DropCandidate, DropWorld } from '../types.js';
import { type DropSite, promotedMeasurement } from './site.js';

type PolicyWorld = Pick<DropWorld, 'store' | 'getStrategy' | 'naturalSizeOf' | 'readCollapseDrag'> &
  Partial<Pick<DropWorld, 'rejectTraces'>> & {
    /** {@link countsBefore} the drop. */
    readonly countsBefore?: ReadonlyMap<NodeId, number> | undefined;
  };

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
    countsBefore: countsBefore(world, draggingId, site),
  };
  return { admits: (kind) => admitsOutcome(measured, draggingId, drop, site, kind) };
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

/** How many children each container that caps them with `accepts.max` holds, read ahead of the drop. */
export function countsBefore(
  { store }: Pick<PolicyWorld, 'store'>,
  draggingId: NodeId,
  { targetId, hoveredId }: Pick<DropSite, 'targetId' | 'hoveredId'>,
): ReadonlyMap<NodeId, number> | undefined {
  let counts: Map<NodeId, number> | undefined;
  for (const id of targetId === hoveredId ? [targetId] : [targetId, hoveredId]) {
    const node = store.truth.getNode(id);
    const { accepts } = strategyOptions(node?.container?.config);
    if (!node || typeof (accepts as { max?: unknown } | undefined | null)?.max !== 'number')
      continue;
    const counted = countsChild(store, node, draggingId);
    let count = 0;
    for (const child of store.truth.getChildren(id))
      if (store.truth.stateOf(child.lifecycle) === 'visible' && counted(child)) count++;
    counts ??= new Map();
    counts.set(id, count);
  }
  return counts;
}

export function applyWorldOf(world: DropWorld): DropApplyWorld {
  return { ...world, orderControlFor: (id) => world.orderControls.get(id) };
}

/** Ask the target's policies, and the hovered ancestor's, about the tree the drop left. */
export function admitsOutcome(
  world: DropWorld & PolicyWorld,
  draggingId: NodeId,
  drop: DropCandidate,
  site: DropSite,
  kind: DropPlan['kind'],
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
              store,
              targetId: hoveredId,
              draggingId,
              accepts: options.accepts,
              countBefore: world.countsBefore?.get(hoveredId),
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
  return admitsTarget(
    world,
    draggingId,
    targetId,
    container,
    site,
    container ? world.dropTargets.get(targetId)?.acceptPolicy : site.originalPolicy,
    drop,
    kind,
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
): { admits: () => boolean } {
  const { store } = world;
  const sourceParentId = store.truth.getNode(source)?.membership?.parentId;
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
    countsBefore: countsBefore(world, source, { targetId: parent, hoveredId: parent }),
  };
  return {
    admits: () => {
      const container = store.truth.getNode(parent)?.container;
      if (!originalTarget || sourceParentId === undefined) return false;
      return admitsTarget(
        measured,
        source,
        parent,
        container,
        {
          targetId: parent,
          hoveredId: parent,
          sourceParentId,
          originalTarget,
          originalPolicy: acceptPolicy,
          originalStrategy,
          ...(promoted ? { promoted } : {}),
          withinParent: sourceParentId === parent,
          structural: false,
        },
        acceptPolicy,
        { targetId: parent },
        'insert',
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
      ...host,
      natural: measure,
      drag: world.readCollapseDrag ? (world.readCollapseDrag() ?? undefined) : host.drag,
      includeChild: countsChild(store, parent, draggingId),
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
      store,
      targetId,
      draggingId,
      accepts: options.accepts,
      countBefore: world.countsBefore?.get(targetId),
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
