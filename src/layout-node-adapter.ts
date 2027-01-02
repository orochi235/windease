import {
  type CollapseAnswer,
  type CollapseDrag,
  type CollapseQuery,
  resolveCollapse,
  resolveHeadlessCollapse,
} from './collapse.js';
import type { DepartureReplacement } from './drop-departure.js';
import { arrangementOf, desktopArrangement } from './focus/arrangement.js';
import {
  type AttachedHost,
  containerStrategy,
  focusLayoutInputs,
  focusLayoutRegistry,
  resizeLockHosts,
} from './focus/strategy-visibility.js';
import { offersClose } from './layout/desktop-controls.js';
import type { SizeDependents } from './layout/inner-config.js';
import { type LimitScale, withDerivedLimits } from './layout/limits.js';
import { placementOf } from './layout/placement-of.js';
import {
  type ControlledLayoutItem,
  LOCKED_PLACEMENT_CONTROL,
} from './layout/placement-proposal.js';
import type { StripConfig } from './layout/strip/config.js';
import { stripPanes } from './layout/strip/placed.js';
import { couplesAxes } from './layout/strip/shape.js';
import type {
  HiddenItem,
  HostPreview,
  LayoutCell,
  LayoutItem,
  LayoutLimits,
  LayoutNode,
  LayoutPreview,
  LayoutResult,
  LayoutStrategy,
  Size,
  StrategyRegistry,
} from './layout-types.js';
import { descendantDestroyLock, drawnResizeLock } from './layout-types.js';
import { destroyBlockedBy } from './lock.js';
import type { Node, NodeId } from './node.js';
import { strategyOptions } from './same-config.js';
import type { LayoutPoint } from './space.js';
import { coreOf } from './store/core.js';
import type { Store } from './store/index.js';
import { askPolicy } from './store/transaction.js';
import { capturingTrialInputs, recordTrialInput } from './store/trial.js';
import type { StoreView, TruthView } from './store/view.js';
import { measuredSize } from './tear.js';
import { trace } from './trace.js';

/**
 * Convert a Node into the LayoutItem shape strategies consume. The node's
 * `membership.placement` projects whole into `placement`, and its own `meta`
 * into `meta`.
 */
export function nodeToLayoutItem(node: Node): LayoutItem {
  const item: LayoutItem = { id: node.id };
  if (node.kind !== undefined) item.kind = node.kind;
  if (
    node.hints?.minSize ||
    node.hints?.maxSize ||
    node.hints?.preferredSize ||
    node.hints?.reservePreferredSize ||
    node.hints?.aspect !== undefined ||
    node.hints?.turn !== undefined ||
    node.hints?.sizing
  ) {
    item.hints = {};
    if (node.hints.minSize) item.hints.minSize = node.hints.minSize;
    if (node.hints.maxSize) item.hints.maxSize = node.hints.maxSize;
    if (node.hints.preferredSize) item.hints.preferredSize = node.hints.preferredSize;
    if (node.hints.reservePreferredSize)
      item.hints.reservePreferredSize = node.hints.reservePreferredSize;
    if (node.hints.aspect !== undefined) item.hints.aspect = node.hints.aspect;
    if (node.hints.turn !== undefined) item.hints.turn = node.hints.turn;
    if (node.hints.sizing) item.hints.sizing = node.hints.sizing;
  }
  const placement = node.membership?.placement;
  if (placement && Object.keys(placement).length > 0) {
    item.placement = { ...placement };
  }
  if (node.meta && Object.keys(node.meta).length > 0) item.meta = { ...node.meta };
  if (node.lock && Object.values(node.lock).some((v) => v === true)) item.lock = { ...node.lock };
  return item;
}

/** Sizes measured for children that ask for one with `hints.sizing`. */
type NaturalSizes =
  | (ReadonlyMap<string, Size> & { get(key: string, pane?: Node): Size | undefined })
  | ((id: NodeId) => Size | undefined);

/**
 * What a container's layout reads besides the tree. Every part must be given,
 * so a caller that runs a strategy, or asks it something, cannot leave one out
 * and ask about panes other than the ones drawn. Start from `layoutContextOf`.
 */
export interface LayoutContext {
  placementControls?: { parent: NodeId; children: Pick<ReadonlySet<NodeId>, 'has'> };
  natural: NaturalSizes | undefined;
  /** The drag in flight, for a collapse policy that opens a container to take one. */
  drag: CollapseDrag | undefined;
  includeChild: ((node: Node) => boolean) | undefined;
  pointer: LayoutPoint | undefined;
  /** The registry it is laid out from. It also names the strategies of the containers inside it,
   *  down to one whose own host brings another. */
  registry: StrategyRegistry | undefined;
  /** An explicit headless pass owns strategy resolution throughout its subtree. */
  headlessRegistry?: StrategyRegistry | undefined;
  /** Viewports measured by the headless caller for nested containers. */
  headlessViewports?: ReadonlyMap<NodeId, Size> | undefined;
  strategy?: object | undefined;
  options?: Record<string, unknown> | undefined;
  stateNote?: { state: unknown; storedState: unknown } | undefined;
}

/** The context of a container nothing draws, as a scenario or a story lays one out. */
export const UNHOSTED: LayoutContext = Object.freeze({
  natural: undefined,
  drag: undefined,
  includeChild: undefined,
  pointer: undefined,
  registry: undefined,
});

/** What the mounted host of `parent`, or its last headless layout, lays it out with. */
export function layoutContextOf(store: Store, parent: Node): LayoutContext {
  const inputs = focusLayoutInputs(store, parent);
  const { natural, drag, includeChild, registry, strategy } = inputs;
  return {
    natural,
    drag,
    includeChild,
    registry,
    strategy,
    // Only a layout run reads the pointer, so asking about a row leaves a trial free of it.
    get pointer() {
      return inputs.pointer;
    },
  };
}

/** How a child's collapse is answered, given only the query. */
type CollapseOf = (input: CollapseQuery) => CollapseAnswer | null;

/** What differs from the tree for one child. */
export type RecordNestedAdmission = (
  tree: StoreView,
  id: NodeId,
  include: (node: Node) => boolean,
  admitted: readonly NodeId[],
) => void;

interface ItemProjection {
  recordNestedAdmission?: RecordNestedAdmission | undefined;
  /** The container it is laid out in, when that is not its parent. */
  parentId?: NodeId | undefined;
  collapse?: CollapseOf | undefined;
  readNatural?: ((read: () => Size | undefined, id: NodeId) => Size | undefined) | undefined;
}

/** What differs from the tree for a whole row. */
interface RowProjection extends ItemProjection {
  /** The children in order, before the context's filter. */
  children?: readonly Node[] | undefined;
  /** A pane that should take its layout size without its former measurement. */
  withoutNatural?: NodeId | undefined;
  /** A child on its way out, whose slot is treated as hidden. */
  departing?: NodeId | undefined;
}

/**
 * A child as its container's layout reads it: `nodeToLayoutItem`, plus the
 * extent the collapse policy holds it at, the size measured for it wherever it
 * is drawn, the resize lock a nested strip puts on it, and the limits its own
 * children put on a container.
 */
export function layoutItem(
  tree: StoreView,
  child: Node,
  ctx: LayoutContext,
  projection: ItemProjection = {},
): LayoutItem {
  const { parentId = child.membership?.parentId } = projection;
  const inside = insideOf(tree, parentId ?? child.id, ctx);
  const lockTree = resizeLockTree(tree);
  return itemIn(
    tree,
    child,
    inside,
    { ...projection, parentId },
    stripOver(tree, lockTree, parentId, inside, ctx, undefined, child),
    lockTree,
  );
}

/** Visible layout items and the preceding visible slot of every hidden child. */
export function layoutRow(
  tree: StoreView,
  parentId: NodeId,
  ctx: LayoutContext,
  projection: RowProjection = {},
): { items: LayoutItem[]; hidden: HiddenItem[] } {
  const { children = tree.getChildren(parentId), departing, withoutNatural } = projection;
  const readNatural: ItemProjection['readNatural'] =
    withoutNatural === undefined
      ? projection.readNatural
      : (read, id) =>
          id === withoutNatural
            ? undefined
            : projection.readNatural
              ? projection.readNatural(read, id)
              : read();
  const inside = insideOf(tree, parentId, ctx);
  const lockTree = resizeLockTree(tree);
  const strip = stripOver(tree, lockTree, parentId, inside, ctx, children, undefined, departing);
  const parent = tree.getNode(parentId);
  const desktops = parent && desktopArrangement(tree, parent, inside.registry);
  const items: LayoutItem[] = [];
  const hidden: HiddenItem[] = [];
  const controls =
    ctx.placementControls?.parent === parentId ? ctx.placementControls.children : undefined;
  for (const child of children) {
    if (ctx.includeChild?.(child) === false) continue;
    const state = tree.stateOf(child.lifecycle);
    if (state === 'hidden' || (state === 'visible' && child.id === departing)) {
      const placement = child.membership?.placement;
      hidden.push({ id: child.id, before: items.length, ...(placement ? { placement } : {}) });
    } else if (state === 'visible') {
      const item: ControlledLayoutItem = itemIn(
        tree,
        child,
        inside,
        { ...projection, parentId, readNatural },
        strip,
        lockTree,
      );
      if (
        child.container &&
        desktops?.some(({ options }) => offersClose(item, options)) &&
        destroyBlockedBy(tree.store.truth, child.id) !== null
      )
        item[descendantDestroyLock] = true;
      if (controls && lockTree.isLocked(child.id, 'resize') && controls.has(child.id))
        item[LOCKED_PLACEMENT_CONTROL] = true;
      items.push(item);
    }
  }
  return { items, hidden };
}

/** A strategy's `layout` argument for a row `layoutRow` built. */
export function layoutInput<TState>(
  { items, hidden }: { items: LayoutItem[]; hidden: HiddenItem[] },
  { pointer }: Pick<LayoutContext, 'pointer'>,
  rest: {
    state: TState;
    options: Record<string, unknown>;
    container: Size;
    preview?: LayoutPreview | undefined;
  },
): Parameters<LayoutStrategy<TState, string, unknown>['layout']>[0] {
  const { preview, ...given } = rest;
  return {
    items,
    ...given,
    ...(hidden.length > 0 ? { hidden } : {}),
    ...(preview ? { preview } : {}),
    ...(pointer ? { pointer } : {}),
  };
}

/**
 * `layoutItem` for a caller outside the library: `drag` is the drag in flight,
 * and `natural` the sizes measured for children that ask through `hints.sizing`.
 * When omitted, the drawing host can supply the measurement.
 */
export function childToLayoutItem(
  view: StoreView,
  child: Node,
  drag?: CollapseDrag,
  natural?: ReadonlyMap<string, Size>,
  departing?: ReadonlySet<NodeId>,
  parentId = child.membership?.parentId,
  replacement?: DepartureReplacement,
): LayoutItem {
  return layoutItem(
    view,
    child,
    { ...UNHOSTED, natural, drag },
    {
      parentId,
      collapse: (input) => resolveCollapse(view, input, departing, replacement),
      readNatural:
        natural === undefined && parentId !== undefined
          ? (read, id) =>
              id === child.id &&
              (drawnParentOf(view, id) ?? child.membership?.parentId) === parentId
                ? measuredSize(view.store, parentId, id)
                : read()
          : undefined,
    },
  );
}

/** What one container hands the children it lays out, and what carries on into those inside them. */
type Inside = Pick<
  LayoutContext,
  'natural' | 'drag' | 'registry' | 'headlessRegistry' | 'headlessViewports'
>;

function insideOf(tree: StoreView, parentId: NodeId, ctx: LayoutContext): Inside {
  const { natural, drag } = ctx;
  let registry = ctx.registry;
  if (!registry && !ctx.headlessRegistry) {
    const parent = tree.getNode(parentId);
    if (parent) registry = focusLayoutRegistry(tree.store, parent);
  }
  return {
    natural,
    drag,
    registry,
    headlessRegistry: ctx.headlessRegistry,
    headlessViewports: ctx.headlessViewports,
  };
}

/**
 * What `node` lays its own children out with. Its host, or the headless layout that drew it, answers
 * for its drag, even with none. One nothing has drawn is under the drag of the container around it.
 */
function entering(
  store: Store,
  node: Node,
  around: Pick<Inside, 'drag' | 'registry' | 'headlessRegistry' | 'headlessViewports'>,
  host?: AttachedHost,
) {
  if (around.headlessRegistry) {
    return {
      strategy: containerStrategy(store, node, { drawnBy: around.headlessRegistry }),
      includeChild: undefined,
      inside: { ...around, natural: undefined },
      viewport: around.headlessViewports?.get(node.id),
    };
  }
  const inputs = focusLayoutInputs(store, node, around.registry, host, undefined, !host);
  const { strategy, includeChild, registry } = inputs;
  return {
    strategy,
    includeChild,
    // Read only for the children's items, so asking for the strategy leaves a trial free of both.
    inside: {
      get natural() {
        return inputs.natural;
      },
      get drag() {
        return inputs.host || inputs.drawn ? inputs.drag : around.drag;
      },
      registry,
    },
    // Read only by a strip that withholds what has no room, so no other makes a trial depend on it.
    get viewport() {
      return inputs.viewport;
    },
  };
}

/** A row, whose seams must not resize a pane locked inside one of its panes. */
interface StripAbove {
  tree: StoreView;
  options: StripConfig;
  axis: 'x' | 'y';
  warpCouplesAxes: boolean;
  truthCollapse?: CollapseOf;
  member?: (id: NodeId, read: ItemReaders) => LayoutItem | undefined;
  dependents?: (id: NodeId) => readonly LayoutItem[] | undefined;
}

const axisOf = (options: Record<string, unknown>) => (options as StripConfig).axis ?? 'x';

function resizeLockTree(tree: StoreView): StoreView {
  const core = coreOf(tree.store);
  return tree.view === 'published' && !core.publisher.passthrough && core.locksSuspended === 0
    ? tree.store.truth
    : tree;
}

function stripOver(
  tree: StoreView,
  lockTree: StoreView,
  parentId: NodeId | undefined,
  inside: Inside,
  ctx: LayoutContext,
  children?: readonly Node[],
  force?: Node,
  departing?: NodeId,
): StripAbove | undefined {
  const core = coreOf(tree.store);
  if (parentId === undefined || core.locksSuspended !== 0) return undefined;
  // A seam can be used immediately. Publication may hold the drawn topology back,
  // so decide which descendants can veto a resize in the same tree dispatch reads.
  const parent = lockTree.getNode(parentId);
  if (!parent) return undefined;
  const sameTree = lockTree === tree;
  const sameStrategy =
    sameTree || tree.getNode(parentId)?.container?.strategyId === parent.container?.strategyId;
  const strategy =
    (sameStrategy ? ctx.strategy : undefined) ?? entering(tree.store, parent, inside).strategy;
  const selection = stripSelection(
    lockTree,
    parent,
    strategy,
    ctx.headlessRegistry ? null : undefined,
    sameTree ? ctx.options : undefined,
    sameStrategy ? ctx.stateNote : undefined,
  );
  if (!selection) return undefined;
  const axis = axisOf(selection.options);
  let members: Map<string, LayoutItem> | undefined;
  const dependents: SizeDependents | undefined = selection.hasSizeDependents
    ? new Map()
    : undefined;
  return {
    tree: lockTree,
    options: selection.options,
    axis,
    warpCouplesAxes: selection.crossSizeAxis === axis || selection.crossSizeAxis === 'both',
    ...(selection.filtersItems && {
      member: (id: NodeId, read: ItemReaders) => {
        if (!members) {
          const candidates: LayoutItem[] = [];
          let includedForce = false;
          const row = (sameTree ? children : undefined) ?? lockTree.getChildren(parentId);
          const project = (child: Node) =>
            projectItemGeometry(lockTree, child, parentId, inside, read, nodeToLayoutItem(child));
          for (const proposed of row) {
            const forced = proposed.id === force?.id;
            const child = sameTree && forced ? force : proposed;
            if (
              !forced &&
              (child.id === departing ||
                lockTree.stateOf(child.lifecycle) !== 'visible' ||
                ctx.includeChild?.(child) === false)
            )
              continue;
            candidates.push(project(child));
            includedForce ||= forced;
          }
          if (force && !includedForce && sameTree) candidates.push(project(force));
          members = new Map(selection.items(candidates, dependents).map((item) => [item.id, item]));
        }
        return members.get(id);
      },
    }),
    ...(dependents && {
      dependents: (id: NodeId) => {
        const attached = dependents.get(id);
        return attached && withSizeDependents(attached, dependents);
      },
    }),
    ...(lockTree === tree
      ? {}
      : {
          truthCollapse: (input: CollapseQuery) =>
            (ctx.headlessRegistry ? resolveHeadlessCollapse : resolveCollapse)(lockTree, input),
        }),
  };
}

function itemIn(
  tree: StoreView,
  child: Node,
  inside: Inside,
  { parentId, collapse, readNatural, recordNestedAdmission }: ItemProjection,
  strip: StripAbove | undefined,
  lockTree: StoreView,
): LayoutItem {
  const read: ItemReaders = {
    collapse:
      collapse ??
      ((input) =>
        (inside.headlessRegistry ? resolveHeadlessCollapse : resolveCollapse)(tree, input)),
    readNatural,
    recordNestedAdmission,
  };
  const item = projectedItem(tree, child, parentId, inside, read);
  const root = lockTree === tree ? child : lockTree.getNode(child.id);
  if (root && root !== child) {
    if (!!item.lock?.resize !== !!root.lock?.resize) item[drawnResizeLock] = !!item.lock?.resize;
    if (root.lock && Object.values(root.lock).some((value) => value === true)) {
      item.lock = { ...root.lock };
    } else {
      delete item.lock;
    }
  }
  if (strip) {
    if (collapse === undefined && strip.truthCollapse) read.collapse = strip.truthCollapse;
    const rootItem =
      root && (root.container || strip.dependents) && !item.lock?.resize
        ? strip.member
          ? strip.member(root.id, read)
          : strip.tree === tree
            ? item
            : projectItemGeometry(strip.tree, root, parentId, inside, read, nodeToLayoutItem(root))
        : undefined;
    let resize = !!item.lock?.resize;
    if (!resize && root && rootItem) {
      resize = hasLockedStripDescendant(strip.tree, root, rootItem, inside, strip, read);
      if (!resize) {
        const dependents = strip.dependents?.(root.id);
        if (dependents) {
          for (const fill of dependents) {
            const child = lockTree.getNode(fill.id as NodeId);
            if (
              fill.lock?.resize ||
              (child && hasLockedStripDescendant(lockTree, child, fill, inside, strip, read))
            ) {
              resize = true;
              break;
            }
          }
        }
      }
    }
    if (resize !== !!item.lock?.resize) item.lock = { ...item.lock, resize };
  }
  return item;
}

interface ItemReaders {
  collapse: CollapseOf;
  readNatural: ItemProjection['readNatural'];
  recordNestedAdmission?: RecordNestedAdmission | undefined;
}

/** `child` as a layout or a `limits` hook reads it, but for a resize lock a strip inside it hands up. */
function projectedItem(
  tree: StoreView,
  child: Node,
  parentId: NodeId | undefined,
  inside: Inside,
  read: ItemReaders,
): LayoutItem {
  return projectItemGeometry(
    tree,
    child,
    parentId,
    inside,
    read,
    limitedItem(tree, child, inside, read),
  );
}

/** The coupling check reads drawn shape, independent of child-derived limits. */
function projectItemGeometry(
  tree: StoreView,
  child: Node,
  parentId: NodeId | undefined,
  inside: Inside,
  read: ItemReaders,
  item: LayoutItem,
): LayoutItem {
  const drag = tree.store.collapsePolicy ? inside.drag : undefined;
  const held = read.collapse({
    id: child.id,
    ...(parentId !== undefined ? { parentId } : {}),
    ...(drag ? { drag } : {}),
  });
  if (held) item.collapse = held;
  if (item.hints?.sizing) {
    const measure = () => measuredPreviewSize(tree, child, parentId, inside.natural);
    const measured = read.readNatural ? read.readNatural(measure, child.id) : measure();
    if (measured) item.natural = { ...measured };
  }
  return item;
}

/** `child` with the locks in force on it, and its size hints held to what its own children need,
 *  when it is a container. */
function limitedItem(
  tree: StoreView,
  child: Node,
  inside: Inside,
  read: ItemReaders,
  scale?: LimitScale,
): LayoutItem {
  const item = unlockedItem(tree, child);
  applyDerivedLimits(item, child, derivedLimits(tree, child, inside, read), scale);
  return item;
}

function unlockedItem(tree: StoreView, node: Node): LayoutItem {
  const item = nodeToLayoutItem(node);
  if (item.lock && coreOf(tree.store).locksSuspended !== 0) delete item.lock;
  return item;
}

function applyDerivedLimits(
  item: LayoutItem,
  node: Node,
  derived: LayoutLimits | undefined,
  scale?: LimitScale,
): void {
  if (!derived) return;
  const hints = withDerivedLimits(item.hints, derived, node.hints?.turn, scale);
  if (hints) item.hints = hints;
}

function limitFrame(
  tree: StoreView,
  node: Node,
  around: Inside,
  read: ItemReaders,
  parentItem?: LayoutItem,
) {
  if (!node.container || node.hints?.render === 'flow') return undefined;
  const { strategy, includeChild, inside } = entering(tree.store, node, around);
  if (!strategy?.limits) return undefined;
  return {
    node,
    container: node.container,
    inside,
    strategy,
    limits: strategy.limits,
    includeChild,
    children: tree.getChildren(node.id),
    index: 0,
    items: [] as LayoutItem[],
    admitted: includeChild && read.recordNestedAdmission ? ([] as NodeId[]) : undefined,
    parentItem,
  };
}

function derivedLimits(
  tree: StoreView,
  node: Node,
  around: Inside,
  read: ItemReaders,
): LayoutLimits | undefined {
  const root = limitFrame(tree, node, around, read);
  if (!root) return undefined;
  const pending = [root];
  while (pending.length) {
    const frame = pending[pending.length - 1]!;
    if (frame.index < frame.children.length) {
      const child = frame.children[frame.index++]!;
      if (frame.includeChild?.(child) === false || tree.stateOf(child.lifecycle) !== 'visible')
        continue;
      frame.admitted?.push(child.id);
      const item = unlockedItem(tree, child);
      const nested = limitFrame(tree, child, frame.inside, read, item);
      if (nested) pending.push(nested);
      else
        frame.items.push(projectItemGeometry(tree, child, frame.node.id, frame.inside, read, item));
      continue;
    }
    if (frame.includeChild && frame.admitted)
      read.recordNestedAdmission?.(tree, frame.node.id, frame.includeChild, frame.admitted);
    let derived: LayoutLimits | undefined;
    try {
      derived = frame.limits.call(frame.strategy, {
        items: frame.items,
        options: strategyOptions(frame.container.config),
      });
    } catch (error) {
      trace('layout', `${frame.strategy.name}.limits threw for ${frame.node.id}: ${error}`);
    }
    pending.pop();
    const parent = pending[pending.length - 1];
    if (!parent || !frame.parentItem) return derived;
    applyDerivedLimits(frame.parentItem, frame.node, derived);
    parent.items.push(
      projectItemGeometry(tree, frame.node, parent.node.id, parent.inside, read, frame.parentItem),
    );
  }
}

/**
 * A container's own size hints held to what its children need, for code that arranges it outside a
 * layout: a workspace seam beside a root, or a window zoomed to its cap.
 */
export function limitHints(
  tree: StoreView,
  node: Node,
  drag?: CollapseDrag,
  scale?: LimitScale,
  projection?: Pick<LayoutContext, 'registry'> & Pick<ItemProjection, 'readNatural'>,
): LayoutItem['hints'] {
  const inside = insideOf(tree, node.membership?.parentId ?? node.id, {
    ...UNHOSTED,
    drag,
    registry: projection?.registry,
  });
  return limitedItem(
    tree,
    node,
    inside,
    {
      collapse: (input) => resolveCollapse(tree, input),
      readNatural: projection?.readNatural,
    },
    scale,
  ).hints;
}

function stripSelection(
  view: StoreView,
  node: Node,
  strategy: object | undefined,
  host?: AttachedHost | null,
  options?: Record<string, unknown>,
  stateNote?: LayoutContext['stateNote'],
) {
  if (!strategy || !node.container || node.hints?.render === 'flow') return undefined;
  const selection = arrangementOf(
    view,
    node,
    options ?? node.container.config,
    strategy,
    host,
    !host,
    stateNote,
  );
  return selection?.arranges === 'row' ? selection : undefined;
}

const inheritedRendering = [undefined] as const;
const headlessRendering = [null] as const;

/** A tile can supply the extent of floats in more than one wrapper layer. */
function withSizeDependents(items: readonly LayoutItem[], dependents: SizeDependents | undefined) {
  if (!dependents?.size) return items;
  let expanded: LayoutItem[] | undefined;
  for (let i = 0; i < (expanded ?? items).length; i++) {
    const attached = dependents.get((expanded ?? items)[i]!.id);
    if (!attached) continue;
    expanded ??= [...items];
    for (const item of attached) expanded.push(item);
  }
  return expanded ?? items;
}

function hasLockedStripDescendant(
  tree: StoreView,
  root: Node,
  rootItem: LayoutItem,
  around: Inside,
  strip: StripAbove,
  read: ItemReaders,
): boolean {
  if (!root.container) return false;
  const pending = [
    {
      node: root,
      around,
      coupled:
        strip.warpCouplesAxes ||
        couplesAxes(
          rootItem,
          strip.options,
          strip.axis,
          strip.options.zoom === root.id && rootItem.collapse === undefined,
        ),
    },
  ];
  let visitedHosts: Map<NodeId, boolean> | undefined;
  while (pending.length) {
    const next = pending.pop()!;
    const { node } = next;
    if (!node.container) continue;
    const hosts = next.around.headlessRegistry ? undefined : resizeLockHosts(tree.store, node.id);
    if (hosts) {
      const prior = visitedHosts?.get(node.id);
      // A walk that reached this host with both axes movable covers a narrower walk too.
      if (prior === true || (prior === false && !next.coupled)) continue;
      if (hosts.size > 1) visitedHosts ??= new Map();
      visitedHosts?.set(node.id, next.coupled);
    }
    for (const host of hosts ??
      (next.around.headlessRegistry ? headlessRendering : inheritedRendering)) {
      const entered = entering(tree.store, node, next.around, host ?? undefined);
      const { strategy, inside, includeChild } = entered;
      const selection = stripSelection(tree, node, strategy, host);
      if (!selection) continue;
      const children = tree
        .getChildren(node.id)
        .filter((child) => tree.stateOf(child.lifecycle) === 'visible');
      const admitted = includeChild && read.recordNestedAdmission ? ([] as NodeId[]) : undefined;
      // A flowed pager can move panes between pages when resized.
      const row: StripConfig = selection.flowed ? {} : selection.options;
      const axis = row.axis ?? 'x';
      const viewport =
        row.overflowMode === 'unplaced' && !next.coupled && axis !== strip.axis
          ? entered.viewport
          : undefined;
      const dependents: SizeDependents | undefined = selection.hasSizeDependents
        ? new Map()
        : undefined;
      const items = selection.memberItems(
        children,
        admitted,
        (child) => {
          if (viewport) return projectedItem(tree, child, node.id, inside, read);
          const item = nodeToLayoutItem(child);
          if (dependents && item.hints?.sizing)
            return projectItemGeometry(tree, child, node.id, inside, read, item);
          if (child.container && tree.store.collapsePolicy) {
            const { drag } = inside;
            const held = read.collapse({
              id: child.id,
              parentId: node.id,
              ...(drag ? { drag } : {}),
            });
            if (held) item.collapse = held;
          }
          if (
            child.container &&
            !next.coupled &&
            !item.lock?.resize &&
            child.hints?.turn !== undefined &&
            child.hints.sizing
          ) {
            const measure = () => measuredPreviewSize(tree, child, node.id, inside.natural);
            const natural = read.readNatural ? read.readNatural(measure, child.id) : measure();
            if (natural) item.natural = natural;
          }
          return item;
        },
        dependents,
      );
      if (includeChild && admitted)
        read.recordNestedAdmission?.(tree, node.id, includeChild, admitted);
      const size = viewport && selection.area(viewport).size;
      const panes = stripPanes(items, row, axis, axis === 'x' ? size?.w : size?.h);
      const zoomed = 'id' in panes;
      const layingAxis = axisOf(selection.options);
      const warpCouplesAxes =
        selection.crossSizeAxis === strip.axis || selection.crossSizeAxis === 'both';
      for (const item of withSizeDependents(zoomed ? [panes] : panes.placed, dependents)) {
        if (item.lock?.resize) return true;
        const child = tree.getNode(item.id as NodeId);
        if (!child?.container) continue;
        pending.push({
          node: child,
          around: inside,
          coupled:
            next.coupled ||
            warpCouplesAxes ||
            couplesAxes(item, selection.options, layingAxis, zoomed, layingAxis === strip.axis),
        });
      }
    }
  }
  return false;
}

/** Whether a change below a pane can change what its container is laid out with: the limits that
 *  carry up through each strategy that reports them, and the resize locks that carry up strips. */
export function nestedLayoutDependency(
  truth: TruthView,
  containerId: NodeId,
  descendant: NodeId,
): boolean {
  const path: Node[] = [];
  let parent = truth.getParent(descendant);
  for (; parent && parent.id !== containerId; parent = truth.getParent(parent.id))
    path.push(parent);
  if (!parent?.container) return false;
  const rootHosts = resizeLockHosts(truth.store, containerId);
  let registries = new Set<StrategyRegistry | undefined>(
    rootHosts ? Array.from(rootHosts, (host) => host.registry) : [undefined],
  );
  // A hosted rendering owns its whole context. An unhosted strip inherits the registry.
  for (const node of path.reverse()) {
    const next = new Set<StrategyRegistry | undefined>();
    const hosts = resizeLockHosts(truth.store, node.id);
    if (hosts) {
      for (const host of hosts) carry(undefined, host);
    } else {
      for (const registry of registries) carry(registry);
    }
    if (!next.size) return false;
    registries = next;

    function carry(registry: StrategyRegistry | undefined, host?: AttachedHost) {
      const { strategy, inside } = entering(truth.store, node, { drag: undefined, registry }, host);
      if (
        (node.hints?.render !== 'flow' && strategy?.limits !== undefined) ||
        stripSelection(truth, node, strategy, host)
      )
        next.add(inside.registry);
    }
  }
  return true;
}

/** Whether what `parent` hands up a strip depends on the size of its own box. */
export function limitsReadViewport(
  tree: StoreView,
  parentId: NodeId,
  headlessStrategy?: object,
): boolean {
  const parent = tree.getNode(parentId);
  if (!parent?.container) return false;
  if (headlessStrategy) {
    const row = stripSelection(tree, parent, headlessStrategy, null);
    return row?.flowed === false && row.options.overflowMode === 'unplaced';
  }
  const hosts = resizeLockHosts(tree.store, parentId);
  const readsViewport = (host?: AttachedHost) => {
    const { strategy } = focusLayoutInputs(tree.store, parent, undefined, host, undefined, !host);
    return stripSelection(tree, parent, strategy, host)?.options.overflowMode === 'unplaced';
  };
  for (const host of hosts ?? inheritedRendering) if (readsViewport(host)) return true;
  return false;
}

/** The parent drawing `id` now, which an outcome tree may have moved it out of. */
function drawnParentOf(tree: StoreView, id: NodeId): NodeId | undefined {
  return tree.store.published.getNode(id)?.membership?.parentId;
}

export function measuredPreviewSize(
  tree: StoreView,
  child: Node,
  parentId: NodeId | undefined,
  natural: NaturalSizes | undefined,
): Size | undefined {
  const from = drawnParentOf(tree, child.id) ?? child.membership?.parentId;
  return (
    (typeof natural === 'function' ? natural(child.id) : natural?.get(child.id, child)) ??
    (from !== undefined && from !== parentId ? measuredSize(tree.store, from, child.id) : undefined)
  );
}

/** Convert a Node into the LayoutNode shape. */
export function nodeToLayoutNode(node: Node): LayoutNode {
  const out: LayoutNode = {
    id: node.id,
    hints: { ...(node.hints ?? {}) },
    meta: { ...(node.meta ?? {}) },
    placement: { ...(node.membership?.placement ?? {}) },
    isContainer: !!node.container,
    activity: { ...(node.activity ?? {}) },
  };
  if (node.kind !== undefined) out.kind = node.kind;
  return out;
}

/**
 * Collect visible children of `parentId` as LayoutNodes in childOrder order.
 * A child that is hidden, destroyed, or registered and never shown is excluded.
 */
export function getLayoutNodes(tree: StoreView, parentId: NodeId): LayoutNode[] {
  const out: LayoutNode[] = [];
  for (const child of tree.getChildren(parentId)) {
    if (tree.stateOf(child.lifecycle) !== 'visible') continue;
    out.push(nodeToLayoutNode(child));
  }
  return out;
}

/**
 * Keep a host or headless renderer's child filter read-only. A trial that asks
 * it holds while `current` gives the same answer: a renderer that draws with a
 * new filter each time supplies the latest.
 */
export function guardChildFilter(
  store: Store,
  includeChild: ((node: Node) => boolean) | undefined,
  current?: (node: Node) => boolean,
): ((node: Node) => boolean) | undefined {
  if (!includeChild) return undefined;
  const read = (node: Node) =>
    askPolicy(
      store,
      () => includeChild(node),
      () => true,
    );
  return (node) => {
    const included = read(node);
    if (capturingTrialInputs(store))
      recordTrialInput(store, () => (current ?? read)(node) === included);
    return included;
  };
}

/**
 * The preview a strategy is handed over a tree that already holds the drop:
 * the cursor, at the dragged child's index, so splicing it there moves
 * nothing. A grid reapplies a preview's cell, so it gets the cell the child
 * holds. `reorder` says whether the child is moving within this container.
 * None when the child is not among `items`.
 */
function landedPreview(
  tree: StoreView,
  parentId: NodeId,
  items: readonly LayoutItem[],
  preview: HostPreview,
): LayoutPreview | undefined {
  const at = items.findIndex((item) => item.id === preview.insertId);
  if (at < 0) return undefined;
  const cell = placementOf(items[at]!).cell as LayoutCell | undefined;
  const from = tree.store.truth.getNode(preview.insertId as NodeId)?.membership?.parentId;
  return {
    insertId: preview.insertId,
    cursor: preview.cursor,
    insertIndex: at,
    landed: true,
    reorder: from === parentId,
    ...(cell ? { cell } : {}),
  };
}

/**
 * @internal A mounted host can supply the option bag cached for its strategy.
 * `tree` already holds any drop `preview` names, so the preview carries only
 * the cursor.
 */
export function runStrategyWithOptions<TState>(
  tree: StoreView,
  parentId: NodeId,
  viewport: Size,
  strategy: LayoutStrategy<TState, string, unknown>,
  state: TState,
  options: Record<string, unknown>,
  ctx: LayoutContext,
  preview?: HostPreview,
): LayoutResult<NodeId, unknown> {
  const row = layoutRow(tree, parentId, {
    ...ctx,
    strategy,
    options,
    stateNote: { state, storedState: tree.getContainerState(parentId) },
  });
  const landed = preview && landedPreview(tree, parentId, row.items, preview);
  return strategy.layout(
    layoutInput(row, ctx, { container: viewport, state, options, preview: landed }),
  ) as LayoutResult<NodeId, unknown>;
}
