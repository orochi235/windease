import {
  type CollapseAnswer,
  type CollapseDrag,
  collapseProjection,
  projectedDepartureState,
  projectedRename,
  resolveCollapse,
  zoomIsOpenIn,
} from './collapse.js';
import { applySlotPlacement } from './drop-departure.js';
import { arrangementOf } from './focus/arrangement.js';
import { MIN_NAVIGABLE_PX } from './focus/minimum-extent.js';
import {
  type AttachedHost,
  focusChildOrder,
  focusHosts,
  focusLayoutInputs,
  focusOrderAfterRemoval,
  hasCurrentFocusLayout,
  layoutDrag,
  nestedLayoutRevision,
  projectedFocusPromotion,
  retiredLayout,
  type VisibilityProjection,
} from './focus/strategy-visibility.js';
import type { GeometrySource } from './focus/types.js';
import { mergeConfigRecord } from './layout/inner-config.js';
import { stackStrategy } from './layout/stack.js';
import { layoutInput, layoutRow } from './layout-node-adapter.js';
import type { LayoutItem, LayoutStrategy, StrategyRegistry } from './layout-types.js';
import type { Node, NodeId } from './node.js';
import { sameConfig, strategyOptions } from './same-config.js';
import { coreOf } from './store/core.js';
import { effectiveStackActive, stackFallback } from './store/fallback.js';
import { capturingTrialInputs } from './store/trial.js';
import type { StoreView } from './store/view.js';
import { naturalSizeRevision } from './tear.js';
import { trace } from './trace.js';

/** Whether a pane is on screen, and if not, why. */
export type Showing =
  /** Drawn, and large enough to enter. */
  | 'open'
  /** Drawn, but too small to enter, or withheld by its strategy's `shownChildren`. */
  | 'small'
  /** Held at an edge by the collapse policy. */
  | 'collapsed'
  /** Left out by the strategy: another tab, page, or zoom, or no room. */
  | 'unplaced'
  /** Refused by the host's `includeChild`. */
  | 'filtered'
  /** Its lifecycle: hidden, destroyed, or on its way out. */
  | 'hidden'
  /** Registered and never shown yet, as a target that mounts before its first pane is. */
  | 'mounted'
  /** Nothing has laid the container out, and its strategy cannot say. */
  | 'unknown';

/** Which answers a caller takes. A new state does not compile until each has decided. */
export type Accepts = Readonly<Record<Showing, boolean>>;

/** Focus and navigation need a pane big enough to enter. */
export const ENTERABLE: Accepts = {
  open: true,
  small: false,
  collapsed: false,
  unplaced: false,
  filtered: false,
  hidden: false,
  mounted: false,
  unknown: true,
};

/** A drop needs only a place, so a pane held at an edge counts. */
export const DROPPABLE: Accepts = {
  open: true,
  small: true,
  collapsed: true,
  unplaced: false,
  filtered: false,
  hidden: false,
  mounted: true,
  unknown: true,
};

export interface ShowingProjection extends VisibilityProjection {
  host?: AttachedHost | undefined;
  /** The strategy that draws the container, where the caller has already resolved it and no
   *  host does. Each host draws with its own. */
  strategy?: LayoutStrategy<unknown, string, unknown> | undefined;
}

type LayoutInputs = ReturnType<typeof focusLayoutInputs>;
type PointerLayout = Pick<LayoutInputs, 'pointer'>;
type OptionalPointer = { pointer?: NonNullable<LayoutInputs['pointer']> };

const drawingStrategy = ({ strategy }: ShowingProjection, layout: LayoutInputs) =>
  layout.host ? layout.strategy : (strategy ?? layout.strategy);

/** What each child's lifecycle and the host's filter say, for a container whose layout cannot say
 *  more. */
function lifecycleAnswers(
  view: StoreView,
  children: ReadonlyMap<NodeId, Node>,
  includeChild: LayoutInputs['includeChild'],
  departing: NodeId | undefined,
  visible: 'unknown' | 'unplaced' = 'unknown',
): Map<NodeId, Showing> {
  const answers = new Map<NodeId, Showing>();
  const refuses = (child: Node) => {
    try {
      return includeChild?.(child) === false;
    } catch (error) {
      trace('workspace', `includeChild threw for ${child.id}, taken as shown: ${error}`);
      return false;
    }
  };
  for (const [id, child] of children) {
    const state = view.stateOf(child.lifecycle);
    if (refuses(child)) answers.set(id, 'filtered');
    else if (state === 'visible') answers.set(id, id === departing ? 'hidden' : visible);
    else answers.set(id, state === 'mounted' ? 'mounted' : 'hidden');
  }
  return answers;
}

/** `item` stated just large enough to enter, whatever capped it. */
function roomy({ hints: { maxSize: _cap, ...hints } = {}, ...item }: LayoutItem): LayoutItem {
  const size = { w: MIN_NAVIGABLE_PX, h: MIN_NAVIGABLE_PX };
  return { ...item, hints, placement: { ...item.placement, size } };
}

const NO_POINTER = { pointer: undefined };

/** A strategy that never inspects the pointer does not depend on pointer movement. */
function withLayoutPointer<T extends object>(
  input: T,
  layout: PointerLayout,
  tracking: boolean,
  onPointer?: (point: LayoutInputs['pointer']) => void,
): T & { pointer?: NonNullable<LayoutInputs['pointer']> } {
  const target: T & { pointer?: NonNullable<LayoutInputs['pointer']> } = input;
  if (!tracking && !onPointer) {
    const pointer = layout.pointer;
    if (pointer) target.pointer = pointer;
    return target;
  }
  let read = false;
  const materialize = () => {
    if (read) return;
    read = true;
    const pointer = layout.pointer;
    onPointer?.(pointer);
    if (pointer) target.pointer = pointer;
  };
  return new Proxy(target, {
    get(target, key, receiver) {
      if (key === 'pointer') materialize();
      return Reflect.get(target, key, receiver);
    },
    has(target, key) {
      if (key === 'pointer') materialize();
      return Reflect.has(target, key);
    },
    ownKeys(target) {
      materialize();
      return Reflect.ownKeys(target);
    },
    getOwnPropertyDescriptor(target, key) {
      if (key === 'pointer') materialize();
      return Reflect.getOwnPropertyDescriptor(target, key);
    },
    preventExtensions(target) {
      materialize();
      return Reflect.preventExtensions(target);
    },
  });
}

type DrawingStrategy = NonNullable<ReturnType<typeof drawingStrategy>>;
type PlacementResult = ReturnType<DrawingStrategy['layout']>['placements'];
type ShownResult = ReturnType<NonNullable<DrawingStrategy['shownChildren']>>;

interface StrategyAnswer<Result> {
  readonly input: object;
  readonly pointer: { value: LayoutInputs['pointer'] } | undefined;
  readonly result: Result;
}

interface StrategyAnswers {
  readonly strategy: DrawingStrategy;
  readonly placements: StrategyAnswer<PlacementResult>[];
  readonly shown: StrategyAnswer<ShownResult>[];
  readonly headless: StrategyAnswer<ReadonlyMap<NodeId, Showing>>[];
}

const strategyAnswers = new WeakMap<Node | AttachedHost, StrategyAnswers>();

/** Reuse strategy work after asking the live collapse policy and rebuilding its input. */
function readStrategyAnswer<Input extends object, Result>(
  answers: StrategyAnswer<Result>[] | undefined,
  index: number,
  input: Input,
  layout: LayoutInputs,
  tracking: boolean,
  run: (input: Input & OptionalPointer) => Result,
): Result {
  if (!answers) return run(withLayoutPointer(input, layout, tracking));
  const previous = answers[index];
  if (
    previous &&
    sameConfig(previous.input, input) &&
    (!previous.pointer || sameConfig(previous.pointer.value, layout.pointer))
  )
    return previous.result;

  let pointer: StrategyAnswer<Result>['pointer'];
  const result = run(
    withLayoutPointer({ ...input }, layout, true, (value) => {
      pointer = { value: value && { ...value } };
    }),
  );
  answers[index] = { input, pointer, result };
  return result;
}

/** What one host's layout says about each child. */
function askHost(
  view: StoreView,
  parent: Node,
  projection: ShowingProjection,
  layout: LayoutInputs,
): ReadonlyMap<NodeId, Showing> {
  const { store } = view;
  const container = parent.container;
  if (!container) return new Map();
  const { host, viewport, natural, includeChild, noted, registry } = layout;
  const strategy = drawingStrategy(projection, layout);
  const { departing, order = container.childOrder } = projection;
  const read = (id: NodeId) => view.getNode(id);
  const promotion = projection.replacement ?? projectedFocusPromotion(view, projection);
  const replacement = promotion?.group.membership?.parentId === parent.id ? promotion : undefined;
  const remove =
    projection.removeSlot === true && departing !== undefined && order.includes(departing);
  const pinnedOrder = remove
    ? focusOrderAfterRemoval(view, order, departing, container.allowsPinning)
    : order;
  const projected = focusChildOrder(pinnedOrder, replacement);
  const projectedNodes = new Map<NodeId, Node>();
  for (const id of projected) {
    const child =
      replacement?.survivor.id === id
        ? replacement.survivor
        : (projection.records?.get(id) ?? read(id));
    if (!child) continue;
    const original = child.membership?.placement;
    const placement = projection.placements?.get(id) ?? original;
    projectedNodes.set(
      id,
      placement && placement !== original && child.membership
        ? { ...child, membership: { ...child.membership, placement } }
        : child,
    );
  }
  const unarranged = () => lifecycleAnswers(view, projectedNodes, includeChild, departing);
  if (parent.hints?.render === 'flow') return unarranged();
  if (!strategy)
    return lifecycleAnswers(
      view,
      projectedNodes,
      includeChild,
      departing,
      host ? 'unplaced' : 'unknown',
    );
  try {
    const navigation = projection.navigation;
    const drag = navigation && (navigation.drag === undefined ? layout.drag : navigation.drag);
    const omitted =
      departing !== undefined && projection.removeSlot ? new Set([departing]) : undefined;
    const renamed =
      replacement && strategy.renameChild
        ? projectedRename(
            view,
            read,
            parent,
            departing === undefined ? undefined : new Set([departing]),
            replacement,
            strategy,
          )
        : undefined;
    if (replacement && renamed?.placement) {
      const child = projectedNodes.get(replacement.survivor.id);
      if (child?.membership && !projection.placements?.has(child.id)) {
        const placement = { ...child.membership.placement };
        applySlotPlacement(child.id, strategy.float?.keys ?? [], placement, renamed.placement);
        projectedNodes.set(child.id, { ...child, membership: { ...child.membership, placement } });
      }
    }
    const sourceNatural = replacement && focusLayoutInputs(store, replacement.group).natural;
    // The projection takes out what departs and settles the rest, so it needs the row whole.
    const before =
      order === container.childOrder
        ? parent
        : { ...parent, container: { ...container, childOrder: [...order] } };
    const collapse = collapseProjection(
      view,
      (id) => (id === parent.id ? before : (projectedNodes.get(id) ?? read(id))),
      omitted,
      replacement,
    );
    const ctx = {
      natural,
      drag: drag ?? undefined,
      includeChild,
      pointer: undefined,
      registry,
      strategy,
    };
    const tracking = capturingTrialInputs(store);
    const row = layoutRow(
      view,
      parent.id,
      {
        ...ctx,
        natural: (id) =>
          (replacement?.survivor.id === id ? sourceNatural?.get(id) : undefined) ??
          natural?.get(id),
      },
      {
        children: projected.flatMap((id) => projectedNodes.get(id) ?? []),
        departing,
        collapse,
      },
    );
    const { items, hidden } = row;
    const beside = hidden.length > 0 ? { hidden } : {};
    const openedByDrag = new Set<NodeId>();
    for (const { id, collapse: held } of drag ? items : []) {
      if (!held || held.extent < MIN_NAVIGABLE_PX) continue;
      const resting = collapse({ id: id as NodeId, parentId: parent.id });
      if (resting && held.extent > resting.extent) openedByDrag.add(id as NodeId);
    }
    let options = strategyOptions(container.config);
    const arranged = (config: unknown) => arrangementOf(view, parent, config, strategy, host);
    let arrangement = arranged(options);
    let stored = container.state;
    if (renamed) {
      if ('state' in renamed) stored = renamed.state;
      if (renamed.options) {
        options = mergeConfigRecord(options, renamed.options);
        arrangement = arranged(options);
      }
    } else if (replacement) {
      const { group, survivor } = replacement;
      if (replacement.parentState !== undefined) stored = replacement.parentState;
      const selection = arrangement;
      if (selection) {
        const patch = {
          ...(selection.arranges === 'stack' && selection.options.activeId === group.id
            ? { activeId: survivor.id }
            : {}),
          ...(selection.options.zoom === group.id ? { zoom: survivor.id } : {}),
        };
        if (Object.keys(patch).length) {
          options = mergeConfigRecord(options, selection.patch(patch));
          arrangement = arranged(options);
        }
      }
    }
    const notedState = noted && Object.is(stored, noted.storedState) ? noted : undefined;
    let state = notedState ? notedState.state : stored;
    const depart = (id: NodeId) => {
      state = projectedDepartureState(view, parent, state, id);
    };
    if (
      projection.removeSlot &&
      departing !== undefined &&
      container.childOrder.includes(departing) &&
      read(departing)?.lifecycle.state !== 'destroyed'
    ) {
      depart(departing);
    }
    if (replacement?.floatRestored) state = replacement.parentState;
    else if (replacement) depart(replacement.group.id);
    const beforeDeparture = arrangement;
    const arrangedAfterDeparture = (config: unknown) =>
      arrangementOf(view, parent, config, strategy, host, undefined, {
        state,
        storedState: view.getContainerState(parent.id),
      });
    if (state !== (notedState ? notedState.state : stored))
      arrangement = arrangedAfterDeparture(options);
    const stack = arrangement?.arranges === 'stack' ? arrangement : undefined;
    const tabsBefore = beforeDeparture?.arranges === 'stack' ? beforeDeparture : undefined;
    if (departing !== undefined && stack && order.includes(departing)) {
      const child = read(departing);
      if (child?.lifecycle.state === 'visible' && stack.includes(child)) {
        const visible = new Set(stack.items(items).map(({ id }) => id as NodeId));
        // The page showing now, which a pager may leave once this child has gone.
        const before = (tabsBefore ?? stack).members(
          order.flatMap((id) => {
            const each = read(id);
            return each && view.stateOf(each.lifecycle) === 'visible' ? each : [];
          }),
        );
        const active = effectiveStackActive(
          stack.options,
          order,
          (id) => before.has(id),
          zoomIsOpenIn(view, parent.id),
        );
        const selection = stackFallback(
          stack.options,
          departing,
          order,
          visible,
          active,
          container.recentIds,
        );
        if (selection) {
          options = mergeConfigRecord(options, stack.patch({ activeId: selection.activeId }));
          arrangement = arrangedAfterDeparture(options);
        }
      }
    }

    if (!notedState && state === undefined) state = strategy.initialState?.(items, options);

    let cached: StrategyAnswers | undefined;
    if (store.collapsePolicy) {
      const key = host ?? parent;
      cached = strategyAnswers.get(key);
      if (cached?.strategy !== strategy) {
        cached = { strategy, placements: [], shown: [], headless: [] };
        strategyAnswers.set(key, cached);
      }
    }
    const answers = new Map<NodeId, Showing>();
    const asked = new Map(items.map((item) => [item.id as NodeId, item]));
    for (const [id, child] of projectedNodes) {
      const lifecycle = view.stateOf(child.lifecycle);
      if (includeChild?.(child) === false) answers.set(id, 'filtered');
      else if (!asked.has(id)) answers.set(id, lifecycle === 'mounted' ? 'mounted' : 'hidden');
    }
    const put = (id: NodeId, showing: Showing) =>
      answers.set(id, openedByDrag.has(id) ? 'open' : showing);

    if (viewport) {
      if (cached) cached.headless.length = 0;
      const placements = readStrategyAnswer(
        cached?.placements,
        0,
        layoutInput(row, NO_POINTER, { state, options, container: viewport }),
        layout,
        tracking,
        (input) => strategy.layout(input).placements,
      );
      const shown =
        strategy.shownChildren &&
        readStrategyAnswer(
          cached?.shown,
          0,
          { items, state, options, container: viewport, ...beside },
          layout,
          tracking,
          (input) => strategy.shownChildren!(input),
        );
      const enterable = shown && new Set<string>(shown);
      for (const id of asked.keys()) {
        const r = placements.get(id);
        if (!r) answers.set(id, 'unplaced');
        else if (r.collapsed)
          answers.set(id, openedByDrag.has(id) && usableRect(r) ? 'open' : 'collapsed');
        else if (!usableRect(r)) answers.set(id, 'small');
        else put(id, !enterable || enterable.has(id) ? 'open' : 'small');
      }
      return answers;
    }

    const headless = (pointerLayout: PointerLayout, trackPointer: boolean) => {
      // With no viewport, a strip infers from its panes' extents whether the row has
      // been sized. A collapsed pane's extent is the policy's, so it is no evidence.
      const judge = (asking: typeof items) =>
        strategy.arranges === 'row'
          ? asking.map((item) => (item.collapse ? { ...item, collapse: { extent: 0 } } : item))
          : asking;
      const ask = (asking: typeof items, config = options) => {
        const query = { items: judge(asking), state, options: config, ...beside };
        if (strategy.shownChildren)
          return strategy.shownChildren(withLayoutPointer(query, pointerLayout, trackPointer));
        if (arrangement?.arranges !== 'stack') return undefined;
        const tabs = arrangement.items(query.items);
        const front = stackStrategy.shownChildren?.({
          items: tabs,
          state: undefined,
          options: arrangement.options,
        });
        const tabIds = new Set(tabs.map(({ id }) => id));
        return (
          front && asking.map(({ id }) => id).filter((id) => !tabIds.has(id) || front.includes(id))
        );
      };
      const entered = ask(items);
      const eligible = entered && new Set<string>(entered);
      if (!eligible) {
        for (const id of asked.keys()) answers.set(id, 'unknown');
        return answers;
      }
      // `shownChildren` says what can be entered, so a row's pane it leaves out may only be too
      // small. One it takes once stated large enough has a place.
      const inRow = new Set(
        arrangement?.arranges === 'row' ? arrangement.items(items).map(({ id }) => id) : [],
      );
      const enlarged = (item: LayoutItem): LayoutItem => (inRow.has(item.id) ? roomy(item) : item);
      const small = items.some((i) => inRow.has(i.id) && !i.collapse && !eligible.has(i.id))
        ? new Set<string>(
            ask(
              items.map((item) => (item.collapse || eligible.has(item.id) ? item : enlarged(item))),
            ),
          )
        : undefined;
      const tabbed = new Set(stack?.items(items).map((tab) => tab.id));
      const zoom = arrangement?.options.zoom;
      const collapsed = items.some((item) => item.collapse && !tabbed.has(item.id))
        ? new Set(
            ask(
              items.map((item) => {
                if (!item.collapse || tabbed.has(item.id)) return item;
                const { collapse: _held, ...open } = item;
                return enlarged(open);
              }),
              arrangement && items.some((item) => item.id === zoom && item.collapse)
                ? mergeConfigRecord(options, arrangement.patch({ zoom: undefined }))
                : options,
            ),
          )
        : undefined;
      for (const [id, item] of asked) {
        if (eligible.has(id)) put(id, 'open');
        else if (!item.collapse) answers.set(id, small?.has(id) ? 'small' : 'unplaced');
        // A collapsed tab has no edge to be held at. Another tab is simply in front.
        else if (!tabbed.has(id) && collapsed?.has(id)) put(id, 'collapsed');
        else answers.set(id, 'unplaced');
      }
      return answers;
    };
    if (!cached) return headless(layout, tracking);
    cached.placements.length = 0;
    cached.shown.length = 0;
    // Cache the complete classification. Keeping a row and answer for each
    // collapsed pane's counterfactual would retain quadratic state.
    return readStrategyAnswer(
      cached.headless,
      0,
      { items, hidden, state, options, openedByDrag, initial: [...answers] },
      layout,
      tracking,
      (input) =>
        headless(
          {
            get pointer() {
              return input.pointer;
            },
          },
          true,
        ),
    );
  } catch (error) {
    trace('workspace', `${strategy.name} showing threw: ${error}`);
    return unarranged();
  }
}

/** How much of a pane a view shows, for a container two views draw differently. */
const SHOWN_ORDER: readonly Showing[] = [
  'open',
  'small',
  'collapsed',
  'unknown',
  'mounted',
  'unplaced',
  'filtered',
  'hidden',
];

function hostLayouts(
  store: StoreView['store'],
  parent: Node,
  projection: ShowingProjection,
  outgoing = false,
): readonly LayoutInputs[] {
  if (projection.retired) return projection.retired;
  const hosts = projection.host ? [projection.host] : focusHosts(store, parent.id);
  const every = (hosts.length > 0 ? hosts : [undefined]).map((host) =>
    focusLayoutInputs(
      store,
      parent,
      projection.strategies,
      host,
      outgoing && !host ? (retiredLayout(store, parent) ?? null) : undefined,
      !outgoing,
      projection.drawnBy,
    ),
  );
  // A host draws nothing until it is measured, unless the browser arranges its children, so
  // what its strategy would infer does not outrank what another host has drawn.
  const measured = parent.hints?.render === 'flow' ? [] : every.filter((layout) => layout.viewport);
  return measured.length > 0 ? measured : every;
}

/** Freeze the inputs selected by the same rule as a live visibility query. */
export function captureOutgoingLayouts(store: StoreView['store'], parent: Node): LayoutInputs[] {
  return hostLayouts(store, parent, {}, true).map((layout) => ({
    ...layout,
    viewport: layout.viewport && { ...layout.viewport },
    natural: layout.natural && new Map([...layout.natural].map(([id, size]) => [id, { ...size }])),
    pointer: layout.pointer && { ...layout.pointer },
    drag: layout.drag && {
      ids: [...layout.drag.ids],
      accepts: layout.drag.accepts.bind(layout.drag),
    },
  }));
}

function askHosts(
  view: StoreView,
  parent: Node,
  projection: ShowingProjection,
  layouts: readonly LayoutInputs[],
): ReadonlyMap<NodeId, Showing> {
  const merged = new Map<NodeId, Showing>();
  for (const layout of layouts) {
    for (const [id, showing] of askHost(view, parent, projection, layout)) {
      const other = merged.get(id);
      if (!other || SHOWN_ORDER.indexOf(showing) < SHOWN_ORDER.indexOf(other))
        merged.set(id, showing);
    }
  }
  return merged;
}

function layoutAnswerInputs(
  store: StoreView['store'],
  parent: Node,
  projection: ShowingProjection,
  layouts: readonly LayoutInputs[],
): readonly unknown[] {
  const { navigation } = projection;
  const { version, locksSuspended } = coreOf(store);
  return [
    parent,
    version,
    // Suspended locks are off the items a strategy reads.
    locksSuspended !== 0,
    naturalSizeRevision(store),
    nestedLayoutRevision(parent),
    navigation !== undefined,
    ...layouts.flatMap((layout) => [
      layout.host,
      // Replaced as the host redraws, which asks a filter over its own state again.
      layout.host?.inputs(),
      drawingStrategy(projection, layout),
      layout.viewport,
      layout.natural,
      layout.includeChild,
      layout.pointer,
      layout.noted,
      layout.registry,
      navigation && (navigation.drag === undefined ? layout.drag : navigation.drag),
    ]),
  ];
}

/** Layout inputs for an unprojected publication query. Collapse policy reads live drag state. */
export function publicationLayoutInputs(
  view: StoreView,
  parent: Node | undefined,
): readonly unknown[] | undefined {
  if (view.store.collapsePolicy) return undefined;
  if (!parent) return [];
  const projection = {};
  return layoutAnswerInputs(
    view.store,
    parent,
    projection,
    hostLayouts(view.store, parent, projection),
  );
}

interface Memo {
  readonly inputs: readonly unknown[];
  readonly answers: ReadonlyMap<NodeId, Showing>;
}

/** Each parent's last answers. Every sample of a drag asks, and asking runs the strategy. */
const memos = new WeakMap<Node, Memo>();

/**
 * How `parent`'s layout shows each child, in the current arrangement or the one
 * `projection` describes. A pane any view shows is showing.
 */
export function childrenShowing(
  view: StoreView,
  parent: Node,
  projection: ShowingProjection = {},
): ReadonlyMap<NodeId, Showing> {
  const { store } = view;
  const layouts = hostLayouts(store, parent, projection);
  const { strategy: _strategy, strategies: _strategies, navigation, ...rest } = projection;
  // A collapse policy can answer differently as the drag it is shown moves, and
  // the version the memo is keyed on counts writes to truth.
  if (
    store.collapsePolicy ||
    capturingTrialInputs(store) ||
    view !== store.truth ||
    Object.values(rest).some((v) => v !== undefined)
  )
    return askHosts(view, parent, projection, layouts);
  const inputs = layoutAnswerInputs(store, parent, projection, layouts);
  const memo = memos.get(parent);
  if (memo?.inputs.length === inputs.length && memo.inputs.every((input, i) => input === inputs[i]))
    return memo.answers;
  const answers = askHosts(view, parent, projection, layouts);
  memos.set(parent, { inputs, answers });
  return answers;
}

/** Every child that can be entered, or undefined where no layout or strategy can say. */
export function shownChildren(
  view: StoreView,
  parent: Node,
  projection?: ShowingProjection,
): ReadonlySet<NodeId> | undefined {
  const answers = [...childrenShowing(view, parent, projection)];
  if (
    answers.some(([, showing]) => showing === 'unknown') &&
    !answers.some(([, showing]) => showing === 'filtered')
  )
    return undefined;
  return new Set(answers.flatMap(([id, showing]) => (ENTERABLE[showing] ? [id] : [])));
}

/** The records actually drawn by a publication projection of this parent. */
export function publicationDrawnChildren(view: StoreView, parent: Node): ReadonlySet<NodeId> {
  const order = parent.container?.childOrder.filter(
    (id) => view.getNode(id)?.membership?.parentId === parent.id,
  );
  const drawn = new Set<NodeId>();
  for (const [id, showing] of childrenShowing(view, parent, { ...(order && { order }) })) {
    if (
      showing === 'open' ||
      showing === 'small' ||
      showing === 'collapsed' ||
      (showing === 'unknown' && parent.hints?.render === 'flow')
    )
      drawn.add(id);
  }
  return drawn;
}

/**
 * Whether `parent`'s layout draws a child or leaves it out for another tab, page,
 * or zoom, or for want of room. Undefined where the layout has no say in it.
 */
export function drawsChild(view: StoreView, parent: Node, child: NodeId): boolean | undefined {
  const showing = childrenShowing(view, parent).get(child);
  if (showing === 'unplaced') return false;
  if (showing === 'unknown' && parent.hints?.render === 'flow') return true;
  return showing === 'open' || showing === 'small' || showing === 'collapsed' ? true : undefined;
}

/**
 * The one child `parent`'s layout draws in place of others, such as a stack's
 * front tab or a zoomed pane. Undefined where it draws several, or leaves none out.
 */
export function chosenChild(
  view: StoreView,
  parent: Node,
  projection?: ShowingProjection,
): NodeId | undefined {
  const drawn: NodeId[] = [];
  let leavesOut = false;
  for (const [id, showing] of childrenShowing(view, parent, projection)) {
    if (showing === 'unplaced') leavesOut = true;
    else if (showing === 'open' || showing === 'small' || showing === 'collapsed') drawn.push(id);
  }
  if (!leavesOut) return undefined;
  if (drawn.length <= 1) return drawn[0];
  // A wrapper can draw some children outside the arrangement that chooses.
  const layout = projection && hostLayouts(view.store, parent, projection)[0];
  const strategy = layout && drawingStrategy(projection!, layout);
  const arrangement = layout
    ? strategy &&
      arrangementOf(view, parent, strategyOptions(parent.container?.config), strategy, layout.host)
    : arrangementOf(view, parent);
  if (!arrangement) return undefined;
  const visible: Node[] = [];
  for (const id of parent.container?.childOrder ?? []) {
    const child = view.getNode(id);
    if (child && view.stateOf(child.lifecycle) === 'visible') visible.push(child);
  }
  const members = arrangement.members(visible);
  const chosen = drawn.filter((id) => members.has(id));
  return chosen.length === 1 ? chosen[0] : undefined;
}

/** How a node with no parent to lay it out shows. A mounted root can still render its subtree. */
export function rootShowing(view: StoreView, node: Node): Showing {
  const state = view.stateOf(node.lifecycle);
  if (state === 'visible') return 'open';
  if (state !== 'mounted') return 'hidden';
  return node.container?.childOrder.length ? 'open' : 'mounted';
}

/**
 * The pane nearest `id`, itself or an ancestor, that `accepts` refuses, and why.
 * Null when the whole branch is taken. An accepted ancestor can hold a refused
 * pane, so no single answer stands for a branch without the table.
 */
export function firstRefused(
  view: StoreView,
  id: NodeId,
  accepts: Accepts,
  projectionFor?: ShowingProjection | ((parent: Node) => ShowingProjection),
  geometry?: ShowingQuery & {
    settleUndrawn?: boolean;
    requireCurrentForUnknown?: boolean;
    appliesTo?: (id: NodeId) => boolean;
  },
): { showing: Showing; at: NodeId } | null {
  const projection = typeof projectionFor === 'function' ? undefined : projectionFor;
  const promotion = projectedFocusPromotion(view, projection);
  let child = view.getNode(id);
  if (!child || child.id === promotion?.group.id) return { showing: 'hidden', at: id };
  while (child) {
    const promoted: Node = child.id === promotion?.survivor.id ? promotion.survivor : child;
    const parentId = promoted.membership?.parentId;
    const parent = parentId === undefined ? undefined : view.getNode(parentId);
    const measured = geometry?.appliesTo?.(child.id) === false ? undefined : geometry;
    let showing: Showing;
    if (parentId === undefined) showing = rootShowing(view, child);
    else if (!parent) showing = 'hidden';
    else {
      const asked = typeof projectionFor === 'function' ? projectionFor(parent) : projection;
      showing = measured?.settleUndrawn
        ? treeShowing(measured, parent)(child.id)
        : (childrenShowing(view, parent, asked).get(child.id) ?? 'hidden');
    }
    if (measured) {
      if (
        showing === 'unknown' &&
        measured.requireCurrentForUnknown &&
        measured.geometry.isCurrent?.(child.id, view) === false
      )
        return { showing, at: child.id };
      showing = withGeometry(measured, child.id, showing);
    }
    if (!accepts[showing]) return { showing, at: child.id };
    child = parent;
  }
  return null;
}

/** Whether a box is large enough to enter. */
export function usableRect<T extends { w: number; h: number }>(rect: T | null): rect is T {
  return rect !== null && rect.w >= MIN_NAVIGABLE_PX && rect.h >= MIN_NAVIGABLE_PX;
}

/** Whether the geometry says the layout holds this pane collapsed. */
export function measuredCollapsed(geometry: GeometrySource, id: NodeId): boolean | undefined {
  return geometry.isCollapsed?.(id) ?? geometry.rectOf(id)?.collapsed;
}

/** Whether the geometry has this pane left out of its parent's layout. */
export function measuredUnplaced(geometry: GeometrySource, id: NodeId): boolean {
  return geometry.isPlaced?.(id) === false;
}

/** The first explicit or measured reason this source refuses a pane. */
export function geometryRefusal(geometry: GeometrySource, id: NodeId, explicitOnly = false) {
  if (measuredUnplaced(geometry, id)) return 'unplaced';
  if (measuredCollapsed(geometry, id) === true) return 'collapsed';
  if (explicitOnly) return undefined;
  const rect = geometry.rectOf(id);
  return rect !== null && !usableRect(rect) ? 'small' : undefined;
}

export interface ShowingQuery {
  view: StoreView;
  geometry: GeometrySource;
  /** Undefined leaves it to whatever lays the container out. Null is no drag. */
  drag: CollapseDrag | null | undefined;
  strategies?: StrategyRegistry | undefined;
}

/** What the tree says, with an answer nothing current backs left for the geometry. */
export function treeShowing(
  { view, drag, strategies }: Omit<ShowingQuery, 'geometry'>,
  parent: Node,
  host?: AttachedHost,
): (id: NodeId) => Showing {
  const answers = childrenShowing(view, parent, { navigation: { drag }, strategies, host });
  const { store } = view;
  if (host || hasCurrentFocusLayout(store, parent, strategies))
    return (id) => answers.get(id) ?? 'unknown';
  const row = focusLayoutInputs(store, parent, strategies).strategy?.arranges === 'row';
  return (id) => {
    const showing = answers.get(id) ?? 'unknown';
    if (showing === 'open' || showing === 'hidden' || showing === 'mounted') return showing;
    // An undrawn row leaves a pane out for its own size or because it is held
    // collapsed. Only the collapse is for the geometry to settle.
    return row && resolveCollapse(view, { id, ...(drag ? { drag } : {}) }) === null
      ? showing
      : 'unknown';
  };
}

/** What the collapse policy holds a pane at during `drag`, and whether the drag opened it. */
export function heldCollapse(
  ask: (drag?: CollapseDrag) => CollapseAnswer | null,
  drag: CollapseDrag | undefined,
): { held: CollapseAnswer | null; opened: boolean } {
  const held = ask(drag);
  if (!held || !drag || held.extent < MIN_NAVIGABLE_PX) return { held, opened: false };
  const resting = ask();
  return { held, opened: resting !== null && held.extent > resting.extent };
}

/**
 * The last drawn geometry's say in `tree`'s answer. It settles what the tree
 * cannot, and can lower a pane the tree shows, but only when it was measured
 * from this tree. It never brings a pane back.
 */
export function withGeometry(
  { view, geometry, drag, strategies }: ShowingQuery,
  id: NodeId,
  tree: Showing,
  mountedWrapper = false,
): Showing {
  if (mountedWrapper) {
    // A preview may omit its own mounted box. A current explicit collapse still applies.
    if (geometry.isCurrent?.(id, view) === false) return 'open';
    return measuredCollapsed(geometry, id) === true ? 'collapsed' : 'open';
  }
  if (tree !== 'open' && tree !== 'unknown') return tree;
  const current = geometry.isCurrent?.(id, view);
  const stale = current === false;
  if (stale && tree === 'open') return tree;
  if (!stale && measuredUnplaced(geometry, id)) return 'unplaced';
  const rect = stale ? null : geometry.rectOf(id);
  const collapsed = stale ? undefined : measuredCollapsed(geometry, id);
  const parent = view.getParent(id);
  const sized = (): Showing => (!rect ? tree : usableRect(rect) ? 'open' : 'small');
  if (collapsed === false || parent?.hints?.render === 'flow')
    return collapsed ? 'collapsed' : sized();
  const { held, opened } = heldCollapse(
    (active) => resolveCollapse(view, { id, ...(active ? { drag: active } : {}) }),
    layoutDrag(view.store, parent, drag),
  );
  if (opened) {
    if (stale) return tree;
    if (current && rect && parent) {
      const { strategy } = focusLayoutInputs(view.store, parent, strategies);
      const row = arrangementOf(view, parent, parent.container?.config, strategy);
      // The held extent is current along the row. Only trust the measured cross axis here.
      if (
        row?.arranges === 'row' &&
        (row.options.axis === 'y' ? rect.w : rect.h) < MIN_NAVIGABLE_PX
      )
        return collapsed ? 'collapsed' : 'small';
    }
    return 'open';
  }
  if (collapsed) return 'collapsed';
  if (held === null) return sized();
  if (!rect && !stale) return 'collapsed';
  if (tree === 'open' || !parent) return sized();
  // A row draws a collapsed pane at its held extent, which is too small to enter.
  const node = view.getNode(id);
  const { strategy } = focusLayoutInputs(view.store, parent, strategies);
  const arrangement = arrangementOf(view, parent, parent.container?.config, strategy);
  return node && arrangement?.arranges === 'row' && arrangement.includes(node)
    ? 'collapsed'
    : sized();
}
