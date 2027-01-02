import { childSlotProjection } from '../../child-slot-projection.js';
import { acceptsConfigAdmits } from '../../dnd/acceptsConfig.js';
import { traceReject } from '../../dnd/reject-trace.js';
import { drawnContainerState, focusLayoutInputs } from '../../focus/strategy-visibility.js';
import type { GeometrySource } from '../../focus/types.js';
import { liveMachine, type Machine, viewOf } from '../../fsm.js';
import { layoutContextOf, layoutInput, layoutItem, layoutRow } from '../../layout-node-adapter.js';
import type { Rect, StrategyRegistry } from '../../layout-types.js';
import type { ContainerCap, Node, NodeId } from '../../node.js';
import { strategyOptions } from '../../same-config.js';
import { childrenShowing, DROPPABLE, ENTERABLE, firstRefused } from '../../showing.js';
import { wrapperMeasurements } from '../../split-fit.js';
import { coreOf } from '../../store/core.js';
import type { Store } from '../../store/index.js';
import { askPolicy } from '../../store/transaction.js';
import { recordTrialInputOnce, runTrial } from '../../store/trial.js';
import { TrialTruth, type TruthView } from '../../store/view.js';
import { strategyStateFor } from '../../strategy-state.js';
import { holdMeasured } from '../../tear.js';
import { trace } from '../../trace.js';
import { applyDrop, type DropApplyWorld, type DropChecks } from '../commit/apply.js';
import { type DropPlan, insertPlan } from '../commit/plan.js';
import { effectiveTarget } from '../targets.js';
import { drawingStrategyFor, dropStrategyAt, isWithin, sameDropStrategy } from '../tree.js';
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
    store.published.nodes === store.truth.nodes ? before.tree() : store.published,
    store.truth,
    parent.id,
    draggingId,
    (id) => !before.tree().getNode(id),
  );
  const arrival = store.truth
    .getAncestors(draggingId)
    .find(
      (ancestor) =>
        ancestor.membership?.parentId === parent.id && !before.tree().getNode(ancestor.id),
    );
  return (child: Node) =>
    child.id === draggingId ||
    child.id === arrival?.id ||
    includeChild(filterRecord(child)) !== false;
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

function countItems(
  { store, before }: PolicyWorld,
  admission: Admission,
  draggingId: NodeId,
  site: DropSite,
): number {
  const { id, current } = admission;
  return current
    ? countRow(
        store,
        store.truth,
        current,
        draggingId,
        (child) => child.lifecycle.state === 'visible',
        before,
      )
    : Number(promotedChild(store, id, site) !== undefined);
}

/** The tree before the write, built only for a filter or a count that needs it. */
function treeBefore(store: Store, start: number): TrialTruth {
  const core = coreOf(store);
  const { journal, nodes, rootIds, focusedId } = core;
  const written = new Map<NodeId, Node | undefined>();
  for (const [id, prior] of journal.replaced(nodes, start))
    if (!written.has(id)) written.set(id, prior);
  const machines = new Map<object, Machine<string, string>>();
  for (const [machine, state] of journal.previousStates(start))
    if (!machines.has(machine))
      machines.set(machine, viewOf(machine as Machine<string, string>, state));
  return new TrialTruth(core, { written, machines, rootIds, focusedId, fresh: [] });
}

function rowsBefore(store: Store, draggingId: NodeId, start: number) {
  let view: TrialTruth | undefined;
  const tree = () => (view ??= treeBefore(store, start));
  const count = ({ id, lifecycle }: Admission): number => {
    const view = tree();
    const parent = view.getNode(id);
    if (!parent?.container || liveMachine(parent.lifecycle) !== lifecycle) return 0;
    return countRow(
      store,
      view,
      parent,
      draggingId,
      (child) => child.lifecycle.state === 'visible',
    );
  };
  return { tree, count };
}

/** A landing may create a destination, but it cannot unlock one for its own arrival. */
export function openRedirect(
  world: Parameters<typeof targetOpen>[0],
  settled: Node,
  start: number,
  before = treeBefore(world.store, start),
): Node | undefined {
  const old = before.getNode(settled.id);
  const existing =
    old?.container && liveMachine(old.lifecycle) === settled.lifecycle ? old : undefined;
  return targetOpen(world, settled.id, existing && before) ? (existing ?? settled) : undefined;
}

/** The container the drop left the source in, or its new wrapper, when that is not where `plan` put it. */
export function redirectedTo(
  store: Store,
  draggingId: NodeId,
  site: Pick<DropSite, 'targetId' | 'outerId' | 'promoted' | 'targetLifecycle'>,
  plan: DropPlan,
): NodeId | undefined {
  const { targetId, outerId, promoted } = site;
  const wrapperId =
    plan.kind === 'stack' || plan.kind === 'split'
      ? plan.wrapperId
      : plan.kind === 'insert'
        ? plan.wrap?.id
        : undefined;
  const wrapped = wrapperId !== undefined && isWithin({ store }, draggingId, wrapperId);
  const settledId = store.truth.getParent(wrapped ? wrapperId : draggingId)?.id;
  if (settledId === targetId && store.truth.getNode(targetId)?.lifecycle === site.targetLifecycle)
    return undefined;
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

type Admission = {
  id: NodeId;
  lifecycle: Node['lifecycle'];
  original: ContainerCap;
  current: Node | undefined;
  strategy: ReturnType<typeof dropStrategyAt>;
  policy: AcceptPolicy | undefined;
  role: 'target' | 'hovered' | 'settled';
  beforeCount?: number;
};

function admitsDrop(
  world: PolicyWorld,
  draggingId: NodeId,
  drop: DropCandidate,
  site: DropSite,
  plan: DropPlan,
  start: number,
  acceptPolicyFor: (id: NodeId) => AcceptPolicy | undefined,
): boolean {
  const { store } = world;
  if (!sourceSettled(world, draggingId, site)) return false;
  const before = rowsBefore(store, draggingId, start);
  const checked = { ...world, before };
  const currentAt = (id: NodeId, lifecycle: Node['lifecycle']) => {
    const node = store.truth.getNode(id);
    return node?.lifecycle === lifecycle ? node : undefined;
  };
  const strategyFor = (node: Node, role: Admission['role']) => {
    const strategy = dropStrategyAt(world, node);
    recordTrialInputOnce(
      store,
      `drop-strategy:${role}:${node.id}`,
      () => () => sameDropStrategy(dropStrategyAt(world, node), strategy),
    );
    return strategy;
  };
  const target: Admission = {
    id: site.targetId,
    lifecycle: site.targetLifecycle,
    original: site.originalTarget,
    current: currentAt(site.targetId, site.targetLifecycle),
    strategy: site.originalStrategy,
    policy: site.originalPolicy,
    role: 'target',
  };
  // Coordinate writes need their destination. Inserts can promote their arrival.
  if (!target.current?.container && (plan.kind === 'tear' || plan.kind === 'cell')) {
    traceReject(world.rejectTraces, target.id, 'the drop dissolves its destination');
    return false;
  }
  const admissions = [target];
  const hover = site.originalHover;
  if (hover) {
    const { node, policy } = hover;
    admissions.push({
      id: node.id,
      lifecycle: node.lifecycle,
      original: node.container,
      current: currentAt(node.id, node.lifecycle),
      strategy: strategyFor(node, 'hovered'),
      policy,
      role: 'hovered',
    });
  }
  const settledId = redirectedTo(store, draggingId, site, plan);
  const settled = settledId === undefined ? undefined : store.truth.getNode(settledId);
  if (
    settled?.container &&
    !admissions.some(({ id, lifecycle }) => id === settled.id && lifecycle === settled.lifecycle)
  ) {
    const original = openRedirect(world, settled, start, before.tree());
    if (!original) return false;
    trace('dnd', `drop: ${draggingId} → ${site.targetId} redirected to ${settled.id}`);
    admissions.push({
      id: settled.id,
      lifecycle: settled.lifecycle,
      original: original.container!,
      current: settled,
      strategy: strategyFor(original, 'settled'),
      policy: acceptPolicyFor(settled.id),
      role: 'settled',
    });
  }
  const tear = drop.tear === true;
  for (const admission of admissions) {
    if (
      !acceptsConfigAdmits({
        traced: world.rejectTraces,
        targetId: admission.id,
        draggingId,
        sourceKind: site.sourceKind,
        accepts: strategyOptions(admission.original.config).accepts,
        countBefore: () => (admission.beforeCount ??= before.count(admission)),
        prospectiveCount: () => countItems(checked, admission, draggingId, site),
        tear: tear && admission.role !== 'settled',
      })
    )
      return false;
  }
  // The hovered policy has first say on the request it handed to its descendant.
  const hovered = hover && admissions[1];
  if (hovered && !admitsTarget(checked, draggingId, hovered, site, drop)) return false;
  for (const admission of admissions) {
    if (admission !== hovered && !admitsTarget(checked, draggingId, admission, site, drop))
      return false;
  }
  return true;
}

export function applyWorldOf(world: DropWorld): DropApplyWorld {
  return {
    ...world,
    registeredOrderControls: true,
    orderControlFor: (id) => world.orderControls.get(id),
  };
}

/** Ask every distinct container involved in the drop about the tree it leaves. */
export function admitsOutcome(
  world: DropWorld & PolicyWorld,
  draggingId: NodeId,
  drop: DropCandidate,
  site: DropSite,
  plan: DropPlan,
  start: number,
): boolean {
  const acceptPolicyFor = (id: NodeId) => {
    const current = () => effectiveTarget(world.dropTargets.get(id));
    const target = current();
    recordTrialInputOnce(world.store, `drop-policy:${id}`, () => () => current() === target);
    return target?.acceptPolicy;
  };
  return admitsDrop(world, draggingId, drop, site, plan, start, acceptPolicyFor);
}

/** What a keyboard move is tried and committed in. */
export type MoveWorld = PolicyWorld &
  Pick<DropApplyWorld, 'orderControlFor' | 'registeredOrderControls'> & {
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
      const settledTarget = store.truth.getNode(parent);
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
      return admitsDrop(measured, source, { targetId: parent }, site, plan, start, acceptPolicyFor);
    },
  };
}

/** The target's visible children as the drop left them, measured where each was mounted. */
function itemsIn(
  world: PolicyWorld,
  admission: Admission,
  draggingId: NodeId,
  site: DropSite,
  tear: boolean,
): AcceptItem[] {
  const { store } = world;
  const { id: parentId, current: parent } = admission;
  const before = world.before?.tree();
  const borrow =
    before &&
    world.naturalSizeOf &&
    wrapperMeasurements(
      before,
      store.truth,
      draggingId,
      (id) => !before.getNode(id),
      (_, original) =>
        original.membership && world.naturalSizeOf?.(original.membership.parentId, original.id),
      (parent) => drawingStrategyFor(world, parent),
    );
  const measure = (id: NodeId) => {
    const arriving = id === draggingId;
    const promoted = site.promoted?.id === id ? site.promoted : undefined;
    const measured =
      world.naturalSizeOf?.(arriving ? site.sourceParentId : parentId, id) ??
      (promoted && world.naturalSizeOf?.(promoted.parent, id));
    if (measured || !borrow || before?.getNode(id)) return measured;
    const wrapper = store.truth.getNode(id);
    return wrapper && borrow(wrapper);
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
  admission: Admission,
  site: DropSite,
  drop: DropCandidate,
): boolean {
  const { store } = world;
  const { id, original, policy, strategy, role } = admission;
  const options = strategyOptions(original.config);
  const tear = drop.tear === true && role !== 'settled';
  let items: AcceptItem[] | undefined;
  const prospective = () => (items ??= itemsIn(world, admission, draggingId, site, tear));
  const verdict =
    policy &&
    policyVerdict(store, policy, id, {
      items: prospective(),
      options,
      sourceId: draggingId,
    });
  if (verdict === false) {
    traceReject(world.rejectTraces, id, 'acceptPolicy said no');
    return false;
  }
  if (verdict === true) {
    if (strategy?.canAccept)
      trace('dnd', `checkAccept ${id}: acceptPolicy overrode ${strategy.name}.canAccept`);
    return true;
  }
  if (!strategy?.canAccept) return true;
  const reorder =
    role === 'hovered'
      ? prospective().length <= (admission.beforeCount ?? world.before?.count(admission) ?? 0)
      : site.sourceParentId === id && site.sourceParentLifecycle === admission.lifecycle;
  if (
    role === 'target' &&
    reorder &&
    drop.intent?.kind === 'split' &&
    drop.asked === undefined &&
    !site.structural
  )
    return true;
  const children = prospective();
  const current = admission.current?.container;
  const state = current?.strategyId === original.strategyId ? current : original;
  if (
    strategy.canAccept(children, options, {
      state: strategyStateFor(state, strategy, children, options),
      sourceId: draggingId,
      reorder,
    })
  )
    return true;
  traceReject(
    world.rejectTraces,
    id,
    `strategy ${strategy.name}.canAccept said no for ${children.length} items`,
  );
  return false;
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
