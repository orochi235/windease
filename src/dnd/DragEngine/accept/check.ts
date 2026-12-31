import { childSlotProjection } from '../../../child-slot-projection.js';
import { drawnContainerState, focusLayoutInputs } from '../../../focus/strategy-visibility.js';
import type { GeometrySource } from '../../../focus/types.js';
import {
  layoutContextOf,
  layoutInput,
  layoutItem,
  layoutRow,
} from '../../../layout-node-adapter.js';
import type { Rect, StrategyRegistry } from '../../../layout-types.js';
import type { ContainerCap, Node, NodeId } from '../../../node.js';
import { strategyOptions } from '../../../same-config.js';
import { childrenShowing, DROPPABLE, ENTERABLE, firstRefused } from '../../../showing.js';
import { wrapperSlotNaturalSize } from '../../../split-fit.js';
import { coreOf } from '../../../store/core.js';
import type { Store } from '../../../store/index.js';
import { askPolicy } from '../../../store/transaction.js';
import { recordTrialInputOnce, runTrial } from '../../../store/trial.js';
import { ProjectedView, type TruthView } from '../../../store/view.js';
import { strategyStateFor } from '../../../strategy-state.js';
import { holdMeasured } from '../../../tear.js';
import { trace } from '../../../trace.js';
import { acceptsConfigAdmits } from '../../acceptsConfig.js';
import { traceReject } from '../../reject-trace.js';
import { applyDrop, type DropApplyWorld, type DropChecks } from '../commit/apply.js';
import { type DropPlan, insertPlan } from '../commit/plan.js';
import { effectiveTarget } from '../targets.js';
import { drawingStrategyFor, dropStrategyAt, isWithin } from '../tree.js';
import type { AcceptItem, AcceptPolicy, DropCandidate, DropWorld } from '../types.js';
import { type DropSite, promotedMeasurement, targetOpen } from './site.js';

type PolicyWorld = Pick<DropWorld, 'store' | 'getStrategy' | 'naturalSizeOf' | 'readCollapseDrag'> &
  Partial<Pick<DropWorld, 'rejectTraces'>> & {
    readonly before?: ReturnType<typeof rowsBefore>;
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
  };
  return { admits: (plan, start) => admitsOutcome(measured, draggingId, drop, site, plan, start) };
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
function countsChild(
  store: Store,
  parent: Node,
  draggingId: NodeId,
  before?: PolicyWorld['before'],
) {
  const { includeChild } = layoutContextOf(store, parent);
  if (!includeChild) return undefined;
  if (!before) return (child: Node) => child.id === draggingId || includeChild(child) !== false;
  const { filterRecord } = childSlotProjection(
    store.published,
    store.truth,
    parent.id,
    draggingId,
    (id) => !before.tree().getNode(id),
    () => before.tree().getChildren(parent.id),
  );
  return (child: Node) => {
    if (child.id === draggingId) return true;
    const record = filterRecord(child);
    return record !== undefined && includeChild(record) !== false;
  };
}

function countRow(
  store: Store,
  view: Pick<TruthView, 'getChildren'>,
  parent: Node,
  draggingId: NodeId,
  visible: (child: Node) => boolean,
  before?: PolicyWorld['before'],
): number {
  const counted = countsChild(store, parent, draggingId, before);
  let count = 0;
  for (const child of view.getChildren(parent.id))
    if (counted?.(child) !== false && visible(child)) count++;
  return count;
}

function promotedChild(store: Store, parentId: NodeId, { promoted }: Pick<DropSite, 'promoted'>) {
  if (promoted?.parent === parentId && promoted.admission) {
    const child = store.truth.getNode(promoted.id);
    if (child?.membership && store.truth.stateOf(child.lifecycle) === 'visible')
      return { child, membership: child.membership, admission: promoted.admission };
  }
}

function siteNode(store: Store, id: NodeId, site: DropSite): Node | undefined {
  const node = store.truth.getNode(id);
  const lifecycle = id === site.targetId ? site.targetLifecycle : site.originalHover?.lifecycle;
  return !lifecycle || node?.lifecycle === lifecycle ? node : undefined;
}

function countItems(
  { store, before }: PolicyWorld,
  parentId: NodeId,
  draggingId: NodeId,
  site: DropSite,
): number {
  const parent = siteNode(store, parentId, site);
  return parent
    ? countRow(
        store,
        store.truth,
        parent,
        draggingId,
        (child) => store.truth.stateOf(child.lifecycle) === 'visible',
        before,
      )
    : Number(promotedChild(store, parentId, site) !== undefined);
}

/** The tree before the write, built only for a filter or a count that needs it. */
function rowsBefore(store: Store, draggingId: NodeId, start: number) {
  const { journal, nodes } = coreOf(store);
  let view: ProjectedView | undefined;
  const tree = (): ProjectedView => {
    if (!view) {
      const replaced = new Map(journal.replaced(nodes, start));
      view = new ProjectedView(store.truth, (key) =>
        replaced.has(key) ? replaced.get(key) : nodes.get(key),
      );
    }
    return view;
  };
  const count = (id: NodeId): number => {
    const view = tree();
    const parent = view.getNode(id);
    if (!parent?.container) return 0;
    return countRow(
      store,
      view,
      parent,
      draggingId,
      (child) => journal.stateBefore(child.lifecycle, start) === 'visible',
    );
  };
  return { tree, count };
}

/** The container the drop left the source in, or its new wrapper, when that is not where `plan` put it. */
export function redirectedTo(
  store: Store,
  draggingId: NodeId,
  site: Pick<DropSite, 'targetId' | 'outerId' | 'promoted' | 'targetLifecycle'>,
  plan: DropPlan,
): NodeId | undefined {
  const { targetId, outerId, promoted } = site;
  const wrapperId = plan.kind === 'stack' || plan.kind === 'split' ? plan.wrapperId : undefined;
  const wrapped = wrapperId !== undefined && isWithin({ store }, draggingId, wrapperId);
  const settledId = store.truth.getParent(wrapped ? wrapperId : draggingId)?.id;
  if (settledId === targetId) return undefined;
  const tookSlot = wrapped || promoted?.id === draggingId;
  return tookSlot &&
    settledId === outerId &&
    store.truth.getNode(targetId)?.lifecycle !== site.targetLifecycle
    ? undefined
    : settledId;
}

/** Admission can only describe the original source settling in a container. */
export function sourceSettled(
  { store, rejectTraces }: Pick<PolicyWorld, 'store' | 'rejectTraces'>,
  draggingId: NodeId,
  site: Pick<DropSite, 'sourceLifecycle' | 'targetId'>,
): boolean {
  const settled = store.truth.getNode(draggingId);
  if (settled?.membership && settled.lifecycle === site.sourceLifecycle) return true;
  traceReject(rejectTraces, site.targetId, 'the drop destroys or replaces its source');
  return false;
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
        targetLifecycle: settled.lifecycle,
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
  start: number,
): boolean {
  const { store } = world;
  if (!sourceSettled(world, draggingId, site)) return false;
  const measured = { ...world, before: rowsBefore(store, draggingId, start) };
  const { targetId, hoveredId } = site;
  const container = siteNode(store, targetId, site)?.container;
  const tear = drop.tear === true;
  const redirectedVerdict =
    hoveredId === targetId
      ? undefined
      : () => {
          const hovered = site.originalHover;
          if (!hovered) return false;
          const options = strategyOptions(hovered.container.config);
          let items: AcceptItem[] | undefined;
          const prospective = () =>
            (items ??= itemsIn(measured, hoveredId, draggingId, site, tear));
          if (
            !acceptsConfigAdmits({
              traced: world.rejectTraces,
              targetId: hoveredId,
              draggingId,
              sourceKind: site.sourceKind,
              accepts: options.accepts,
              countBefore: () => measured.before.count(hoveredId),
              prospectiveCount: () => countItems(measured, hoveredId, draggingId, site),
              tear,
            })
          )
            return false;
          const policy = hovered.policy;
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
      measured,
      draggingId,
      targetId,
      container,
      site,
      site.originalPolicy,
      drop,
      plan.kind,
      redirectedVerdict,
    ) && admitsRedirect(measured, draggingId, site, plan, acceptPolicyFor)
  );
}

/** What a keyboard move is tried and committed in. */
export type MoveWorld = PolicyWorld &
  Pick<DropApplyWorld, 'orderControlFor'> & {
    readonly strategies?: StrategyRegistry | undefined;
    readonly geometry?: GeometrySource | undefined;
  };

export function keyboardMoveShown(
  {
    store,
    strategies,
    geometry,
    readCollapseDrag,
  }: Pick<MoveWorld, 'store' | 'strategies' | 'geometry' | 'readCollapseDrag'>,
  id: NodeId,
  reparented?: NodeId,
): boolean {
  const view = store.truth;
  const drag = readCollapseDrag?.();
  return (
    firstRefused(
      view,
      id,
      ENTERABLE,
      { strategies, navigation: { drag } },
      geometry && {
        view,
        geometry,
        strategies,
        drag,
        settleUndrawn: true,
        ...(reparented === undefined
          ? {}
          : { appliesTo: (child: NodeId) => !isWithin({ store }, child, reparented) }),
      },
    ) === null
  );
}

/** Where `source` sits in `view` once moved out of `from`, or undefined if it never left. */
export interface SettledPlace {
  parentId: NodeId;
  at: number;
}

export function settledPlace(
  view: TruthView,
  source: NodeId,
  from: NodeId | undefined,
  target: NodeId,
): SettledPlace | undefined {
  const parent = view.getNode(source)?.membership?.parentId;
  if (parent === undefined || (parent === from && from !== target)) return undefined;
  const at = view.getNode(parent)?.container?.childOrder.indexOf(source) ?? -1;
  return at < 0 ? undefined : { parentId: parent, at };
}

/** The insert a keyboard move of `source` to `index` in `parent` makes. A pane carrying focus
 *  is selected in the stack it joins, so focus stays on a pane that shows. */
export function movePlan(
  world: MoveWorld,
  source: NodeId,
  parent: NodeId,
  index: number,
): DropPlan | undefined {
  const { store } = world;
  const { focusedId } = store.truth;
  const from = store.truth.getNode(source)?.membership?.parentId;
  const withinParent = from === parent;
  const controlled = Boolean(
    world.orderControlFor(parent) || (from !== undefined && world.orderControlFor(from)),
  );
  return insertPlan({ ...world, newStackConfig: undefined }, source, parent, index, controlled, {
    clearCell: withinParent,
    select:
      !withinParent &&
      focusedId !== null &&
      (focusedId === source || isWithin({ store }, focusedId, source))
        ? true
        : undefined,
  });
}

/**
 * The place a keyboard move of `source` to `at` in `parent` settles in, tried
 * on the tree the move would leave. Undefined when the destination's policies
 * refuse that tree.
 */
export function checkReparentPolicy(
  world: MoveWorld,
  source: NodeId,
  parent: NodeId,
  at: number,
  acceptPolicyFor: (id: NodeId) => AcceptPolicy | undefined = () => undefined,
): SettledPlace | undefined {
  const { store } = world;
  if (!store.truth.getNode(parent)?.container) return undefined;
  const from = store.truth.getNode(source)?.membership?.parentId;
  const outcome = runTrial(store, () =>
    applyDrop(
      { ...world, newStackConfig: undefined },
      () => movePlan(world, source, parent, at),
      reparentChecks(world, source, parent, acceptPolicyFor),
    ),
  );
  return outcome.ok && outcome.result
    ? settledPlace(outcome.reader, source, from, parent)
    : undefined;
}

/** The local position a cell-based layout actually gives the moving pane. */
function keyboardCellRect(world: MoveWorld, parentId: NodeId, source: NodeId): Rect | undefined {
  const { store } = world;
  const parent = store.truth.getNode(parentId);
  if (!parent?.container) return undefined;
  const inputs = focusLayoutInputs(store, parent, world.strategies);
  const { strategy, viewport } = inputs;
  if (!strategy?.cellAt || !viewport) return undefined;
  const options = strategyOptions(parent.container.config);
  const context = {
    ...inputs,
    drag: world.readCollapseDrag ? (world.readCollapseDrag() ?? undefined) : inputs.drag,
    options,
  };
  const row = layoutRow(store.truth, parentId, context);
  const state = strategyStateFor(
    { state: drawnContainerState(parent.container.state, inputs.noted) },
    strategy,
    row.items,
    options,
  );
  return strategy
    .layout(layoutInput(row, context, { state, options, container: viewport }))
    .placements.get(source);
}

/** The checks a keyboard move of `source` into `parent` commits behind. */
export function reparentChecks(
  world: MoveWorld,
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
  };
  const drawnOrder = (node: Node): NodeId[] => {
    const answers = childrenShowing(store.truth, node, {
      strategies: world.strategies,
      navigation: { drag: world.readCollapseDrag?.() },
    });
    return (node.container?.childOrder ?? []).filter(
      (id) => DROPPABLE[answers.get(id) ?? 'hidden'],
    );
  };
  let originalRect: Rect | undefined;
  let originalOrder: NodeId[] | undefined;
  return {
    ready: () => {
      if (!targetOpen(world, parent)) return false;
      if (sourceParentId === parent) {
        originalRect = keyboardCellRect(world, parent, source);
        if (!originalRect && target) originalOrder = drawnOrder(target);
      }
      return true;
    },
    admits: (plan, start, hostHandoff) => {
      const checked = { ...measured, before: rowsBefore(store, source, start) };
      const settledTarget = store.truth.getNode(parent);
      const container =
        settledTarget?.lifecycle === target?.lifecycle ? settledTarget?.container : undefined;
      if (!target || !originalTarget || !moving || sourceParentId === undefined) return false;
      const focused = store.truth.focusedId;
      if (
        focused !== null &&
        !hostHandoff &&
        (focused === source || isWithin({ store }, focused, source)) &&
        !keyboardMoveShown(
          world,
          focused,
          store.truth.getParent(source)?.id === sourceParentId ? undefined : source,
        )
      )
        return false;
      if (originalRect) {
        const settled = keyboardCellRect(world, parent, source);
        if (
          settled &&
          settled.x === originalRect.x &&
          settled.y === originalRect.y &&
          settled.w === originalRect.w &&
          settled.h === originalRect.h
        )
          return false;
      }
      if (originalOrder && settledTarget) {
        const settled = drawnOrder(settledTarget);
        if (
          originalOrder.length === settled.length &&
          originalOrder.every((id, index) => id === settled[index])
        )
          return false;
      }
      const site: DropSite = {
        targetId: parent,
        hoveredId: parent,
        outerId: target?.membership?.parentId,
        sourceParentId,
        sourceParentLifecycle: store.truth.getNode(sourceParentId)?.lifecycle,
        sourceKind: moving.kind,
        sourceLifecycle: moving.lifecycle,
        targetLifecycle: target.lifecycle,
        originalTarget,
        originalPolicy: acceptPolicy,
        originalStrategy,
        ...(promoted ? { promoted } : {}),
        withinParent: sourceParentId === parent,
        structural: false,
      };
      return (
        sourceSettled(checked, source, site) &&
        admitsTarget(
          checked,
          source,
          parent,
          container,
          site,
          acceptPolicy,
          { targetId: parent },
          plan.kind,
        ) &&
        admitsRedirect(checked, source, site, plan, acceptPolicyFor)
      );
    },
  };
}

/** The target's visible children as the drop left them, measured where each was mounted. */
function itemsIn(
  world: PolicyWorld,
  parentId: NodeId,
  draggingId: NodeId,
  site: DropSite,
  tear: boolean,
): AcceptItem[] {
  const { store } = world;
  const parent = siteNode(store, parentId, site);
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
            drawingStrategyFor(world, parent),
          )
        : undefined)
    );
  };
  if (!parent) {
    const promoted = promotedChild(store, parentId, site);
    if (!promoted) return [];
    const {
      child,
      membership,
      admission: { host, placement, hints },
    } = promoted;
    const { hints: _promotedHints, ...survivor } = child;
    return [
      layoutItem(
        store.truth,
        {
          ...survivor,
          ...(hints ? { hints } : {}),
          membership: { ...membership, parentId, placement },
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
      includeChild: countsChild(store, parent, draggingId, world.before),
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
      accepts: strategyOptions(site.originalTarget.config).accepts,
      countBefore: () => world.before?.count(targetId) ?? 0,
      prospectiveCount: () => countItems(world, targetId, draggingId, site),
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
  const target = siteNode(store, targetId, site);
  const strategy = target ? dropStrategyAt(world, target) : site.originalStrategy;
  if (target)
    recordTrialInputOnce(
      store,
      `drop-strategy:${targetId}`,
      () => () => dropStrategyAt(world, target) === strategy,
    );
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
        state: strategyStateFor(container, strategy, items, options),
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
    const answer = askPolicy(
      store,
      () => policy({ ...context, items: context.items.slice() }),
      () => undefined,
    );
    if (answer === true || answer === false || answer === undefined) return answer;
    trace(
      'dnd',
      `checkAccept ${targetId}: acceptPolicy returned unusable answer, deferring`,
      answer,
    );
    return undefined;
  } catch (err) {
    trace('dnd', `checkAccept ${targetId}: acceptPolicy threw, deferring: ${err}`);
    return undefined;
  }
}
