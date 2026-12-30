import { readRaiseConfig } from '../container-config.js';
import { isIcon } from '../layout/desktop/place.js';
import { desktopShades, hasDesktopLayout } from '../layout/desktop/strategy.js';
import { innerConfig, innerConfigPatch, wrappedStrategy } from '../layout/inner-config.js';
import { paginate } from '../layout/page/paginate.js';
import { initialPageState } from '../layout/page/state.js';
import {
  areaOf,
  assignedPage,
  assignedPageItems,
  innerOptions as pageInnerOptions,
  pageInnerStrategy,
} from '../layout/page.js';
import { layoutRow, nodeToLayoutItem, UNHOSTED } from '../layout-node-adapter.js';
import type {
  LayoutItem,
  LayoutStrategy,
  LayoutStrategyHooks,
  Size,
  StrategyRegistry,
} from '../layout-types.js';
import type { Node } from '../node.js';
import { isRecord, strategyOptions } from '../same-config.js';
import type { StoreView } from '../store/view.js';
import {
  type AttachedHost,
  containerStrategy,
  drawnContainerState,
  focusLayoutInputs,
  layoutAdmissions,
  strategyNamed,
} from './strategy-visibility.js';

function arrangementLayer(strategy: object) {
  const pager = pageInnerStrategy(strategy);
  const wrapper = pager ? undefined : wrappedStrategy(strategy);
  return { pager, wrapper };
}

function arrangementKind(strategy: object | undefined) {
  while (strategy) {
    const { pager, wrapper } = arrangementLayer(strategy);
    if (!pager && !wrapper) return (strategy as Partial<LayoutStrategyHooks>).arranges;
    strategy = pager ?? wrapper?.inner;
  }
}

/** The strategy one wrapper in from `strategy`, and the options it reads. */
function layerInside(strategy: object, options: Record<string, unknown>) {
  const pager = pageInnerStrategy(strategy);
  if (pager)
    return {
      kind: 'pager' as const,
      strategy: pager,
      options: pageInnerOptions(options, pager),
      assigned: options.mode !== 'flowed',
      items: undefined,
    };
  const wrapper = wrappedStrategy(strategy);
  if (!wrapper) return undefined;
  const shared = wrapper.options === 'shared';
  return {
    kind: shared ? ('shared' as const) : ('nested' as const),
    strategy: wrapper.inner,
    options: shared ? options : innerConfig(options, true),
    assigned: false,
    items: wrapper.items,
  };
}

/** How a desktop's icons stack when some are windows of a desktop inside it, which stacks them by
 *  rank: `assigned` when a pager in between shows only those of one page. Undefined for any other
 *  icon layer, which sets its own depths. Follow the items each wrapper passes to that desktop. */
function iconRanking(
  desktop: object,
  options: Record<string, unknown>,
):
  | { assigned: boolean; holds: (child: Node) => boolean; options: Record<string, unknown> }
  | undefined {
  let layer = layerInside(desktop, options);
  let assigned = false;
  const filters: ((items: LayoutItem[]) => LayoutItem[])[] = [];
  let outerOptions = options;
  while (layer) {
    assigned ||= layer.assigned;
    if (layer.items) {
      const { items } = layer;
      const current = outerOptions;
      filters.push((candidates) => items(candidates, current));
    }
    if (hasDesktopLayout(layer.strategy)) break;
    outerOptions = layer.options;
    layer = layerInside(layer.strategy, layer.options);
  }
  if (!layer) return undefined;
  const holds = (child: Node) =>
    filters.length === 0 ||
    filters.reduce((candidates, filter) => filter(candidates), [nodeToLayoutItem(child)]).length >
      0;
  if (!wrappedStrategy(layer.strategy) || layer.options.minimize !== 'icon')
    return { assigned, holds, options: layer.options };
  const deeper = iconRanking(layer.strategy, layer.options);
  return (
    deeper && {
      assigned: assigned || deeper.assigned,
      options: deeper.options,
      holds: (child) => holds(child) && deeper.holds(child),
    }
  );
}

/** A desktop’s own options, the assigned page scope it paints within, and which children reach it. */
export function desktopArrangement(view: StoreView, node: Node, registry?: StrategyRegistry) {
  const container = node.container;
  if (!container || node.hints?.render === 'flow') return undefined;
  let strategy: object | undefined = containerStrategy(view.store, node, { drawnBy: registry });
  let options = strategyOptions(container.config);
  let assigned = false;
  const filters: ((items: LayoutItem[]) => LayoutItem[])[] = [];
  while (strategy) {
    if (hasDesktopLayout(strategy)) {
      const desktop = strategy;
      const ranking = iconRanking(strategy, options);
      return {
        options,
        /** The minimized windows it shades, for want of room among its icons, when `layOut` runs
         *  the container's whole strategy. */
        shades: (layOut: () => unknown) => desktopShades(desktop, layOut),
        icons: wrappedStrategy(strategy) !== undefined,
        iconRanking: ranking,
        assigned,
        /** Whether its icons show one assigned page at a time, whatever its windows do. */
        assignedIcons: assigned || ranking?.assigned === true,
        /** Whether the wrappers around the desktop leave it this child to stack. */
        holds(child: Node): boolean {
          if (filters.length === 0) return true;
          const item = [nodeToLayoutItem(child)];
          return filters.reduce((items, filter) => filter(items), item).length > 0;
        },
      };
    }
    const layer = layerInside(strategy, options);
    if (!layer) break;
    assigned ||= layer.assigned;
    const { items } = layer;
    if (items) {
      const current = options;
      filters.push((candidates) => items(candidates, current));
    }
    strategy = layer.strategy;
    options = layer.options;
  }
}

export function raiseModeFor(
  view: StoreView,
  node: Node | undefined,
  registry?: StrategyRegistry,
  child?: Node,
) {
  if (!node) return undefined;
  const desktop = desktopArrangement(view, node, registry);
  const scoped = desktop && (!child || desktop.holds(child)) ? desktop.options : undefined;
  const icons = desktop?.iconRanking;
  const iconRaise =
    icons &&
    (!child ||
      (scoped && isIcon(child.membership?.placement, scoped, desktop.icons) && icons.holds(child)))
      ? readRaiseConfig(icons.options)
      : undefined;
  return (
    (child ? iconRaise : undefined) ??
    readRaiseConfig(scoped) ??
    readRaiseConfig(node.container?.config) ??
    iconRaise
  );
}

export function effectiveStack(
  view: StoreView,
  node: Node,
  ...options: [
    config?: unknown,
    previewStrategy?: object,
    host?: AttachedHost | null,
    trackSource?: boolean,
  ]
) {
  const arrangement = arrangementOf(view, node, ...options);
  return arrangement?.arranges === 'stack' ? arrangement : undefined;
}

/** A composite stack owns only the children forwarded to its tiled strategy. */
export function stackIncludes(view: StoreView, parent: Node, child: Node): boolean {
  return parent.hints?.render !== 'flow' && effectiveStack(view, parent)?.includes(child) === true;
}

/**
 * The row, stack, or grid inside a container's strategy, through every wrapper
 * around it: its own settings, and which children it tiles. This is how to ask
 * what kind of strategy a container has; its `strategyId` is only what the app
 * called it. Without a strategy in `configAndStrategy` it reads the mounted
 * host's, then a built-in registered under that id. `host` is the view to read
 * for. Without it the settings are the default drawing view's, and children count
 * when admitted by a view drawing the same kind of arrangement. A preview
 * of another kind uses the current views' combined admission.
 */
export function arrangementOf(
  view: StoreView,
  node: Node,
  ...configAndStrategy: [
    config?: unknown,
    previewStrategy?: object,
    host?: AttachedHost | null,
    trackSource?: boolean,
    stateNote?: { state: unknown; storedState: unknown },
  ]
) {
  const [config, previewStrategy, host, trackSource, stateNote] = configAndStrategy;
  const container = node.container;
  if (!container || node.hints?.render === 'flow') return undefined;
  const layout =
    host === null
      ? undefined
      : focusLayoutInputs(view.store, node, undefined, host, undefined, trackSource);
  const { includeChild, noted, strategy: drawnStrategy } = layout ?? {};
  const stored = view.getContainerState(node.id);
  const outerStrategy = previewStrategy ?? drawnStrategy;
  let strategy: object | undefined = outerStrategy;
  const drawnState = drawnContainerState(
    stored,
    stateNote ?? (strategy === drawnStrategy ? noted : undefined),
  );
  let state = drawnState;
  const outer = strategyOptions(configAndStrategy.length ? config : container.config);
  let options = outer;
  // Pager normalization adds layout-only options. Persist patches through the authored bags.
  let authoredOptions = outer;
  const tabFilters: ((items: LayoutItem[]) => LayoutItem[])[] = [];
  const outerOptions: { options: Record<string, unknown>; flat: boolean }[] = [];
  const filters: ((items: LayoutItem[]) => LayoutItem[])[] = [];
  const areas: ((size: Size) => { size: Size; dy: number })[] = [];
  let paged = false;
  let flowed = false;
  let pageScoped = false;
  while (strategy) {
    const { pager, wrapper } = arrangementLayer(strategy);
    if (pager) {
      paged = true;
      const config = options;
      const pageState = state;
      areas.push((size) => areaOf(size, config));
      if (config.mode === 'flowed') flowed = true;
      else {
        pageScoped = true;
        filters.push((items) => assignedPageItems(items, config, pageState));
      }
      outerOptions.push({ options: authoredOptions, flat: false });
      authoredOptions = innerConfig(authoredOptions, false);
      options = pageInnerOptions(options, pager);
      state = isRecord(state) ? state.inner : undefined;
      strategy = pager;
      continue;
    }
    if (!wrapper) break;
    if (wrapper.items) {
      const filter = wrapper.items;
      const current = options;
      const select = (items: LayoutItem[]) => filter(items, current);
      tabFilters.push(select);
      filters.push(select);
    }
    if (wrapper.options !== 'shared') {
      const authoredInner = innerConfig(authoredOptions, true);
      if (authoredInner !== authoredOptions)
        outerOptions.push({ options: authoredOptions, flat: true });
      authoredOptions = authoredInner;
      options = innerConfig(options, true);
      state = isRecord(state) ? state.inner : undefined;
    }
    strategy = wrapper.inner;
  }
  const arranges = (strategy as Partial<LayoutStrategyHooks> | undefined)?.arranges;
  if (!arranges) return undefined;
  const items = (candidates: LayoutItem[]) =>
    filters.reduce((result, filter) => filter(result), candidates);
  const matchesKind = previewStrategy === undefined || arrangementKind(drawnStrategy) === arranges;
  const admissions = () =>
    host !== undefined
      ? [(child: Node) => includeChild?.(child) !== false]
      : layoutAdmissions(
          view.store,
          node,
          matchesKind
            ? (candidate) =>
                arrangementKind(
                  strategyNamed(view.store, container.strategyId, node.id, {
                    drawnBy: candidate.registry,
                  }),
                ) === arranges
            : undefined,
        );
  const admits = (child: Node): boolean => admissions().some((include) => include(child));
  const arrangedByViews = (children: readonly Node[], force?: Node): LayoutItem[][] => {
    const candidatesByView = admissions();
    const candidates = candidatesByView.map((include) =>
      children.filter(include).map(nodeToLayoutItem),
    );
    // A proposed arrival may have no host admitting it yet. Ask whether the wrapper
    // could tile it in the prospective order without making it a peer in other views.
    if (force && !candidates.some((group) => group.some(({ id }) => id === force.id))) {
      const item = nodeToLayoutItem(force);
      if (candidates.length === 0) candidates.push([item]);
      else for (const group of candidates) group.push(item);
    }
    return candidates.map(items);
  };
  /** Whether the arrangement tiles this child, whatever the host filters out. */
  const tiles = (child: Node): boolean => {
    if (!pageScoped) return items([nodeToLayoutItem(child)]).length > 0;
    const siblings = container.childOrder.flatMap((id) => {
      const sibling = id === child.id ? child : view.getNode(id);
      return sibling && view.stateOf(sibling.lifecycle) === 'visible' ? [sibling] : [];
    });
    return arrangedByViews(siblings, child).some((group) =>
      group.some(({ id }) => id === child.id),
    );
  };
  // The caller here is projecting one rendering. Capture admissions before wrapper filtering.
  function memberItems(
    children: readonly Node[],
    admitted?: Node['id'][],
    buildItem = nodeToLayoutItem,
  ): LayoutItem[] {
    const accepts = admissions();
    return items(
      children
        .filter((child) => accepts.some((include) => include(child)))
        .map((child) => {
          admitted?.push(child.id);
          return buildItem(child);
        }),
    );
  }
  const takesTab = (child: Node): boolean =>
    tabFilters.length === 0 ||
    tabFilters.reduce((result, filter) => filter(result), [nodeToLayoutItem(child)]).length > 0;
  return {
    arranges,
    options,
    outer,
    items,
    filtersItems: filters.length > 0,
    paged,
    /** A flowed pager moves a child that does not fit to the next page. */
    flowed,
    tiles,
    /** The area it lays out in, given the container's size, and how far down it starts. */
    area: (container: Size): { size: Size; dy: number } =>
      areas.reduce(
        (outer, area) => {
          const { size, dy } = area(outer.size);
          return { size, dy: outer.dy + dy };
        },
        { size: container, dy: 0 },
      ),
    /** Select the page containing the tab, preserving each wrapper's state. */
    pageStateFor(child: Node): unknown {
      if (!paged) return stored;
      const { items } = layoutRow(view, node.id, layout ?? UNHOSTED);
      const select = (
        strategy: object | undefined,
        options: Record<string, unknown>,
        state: unknown,
        candidates: LayoutItem[],
        viewport: Size | undefined,
      ): unknown => {
        if (!strategy) return state;
        const layer = layerInside(strategy, options);
        if (!layer) return state;
        if (layer.kind === 'shared')
          return select(
            layer.strategy,
            layer.options,
            state,
            layer.items?.(candidates, options) ?? candidates,
            viewport,
          );
        const bag = isRecord(state) ? state : {};
        let page: number | undefined;
        let nextItems = layer.items?.(candidates, options) ?? candidates;
        let size = viewport;
        if (layer.kind === 'pager') {
          if (size) size = areaOf(size, options).size;
          if (layer.assigned) {
            page = assignedPage(nodeToLayoutItem(child));
            nextItems = candidates.filter((item) => assignedPage(item) === page);
          } else if (size && candidates.some((item) => item.id === child.id)) {
            const inner = layer.strategy as LayoutStrategy;
            const seed = initialPageState(inner, candidates, options);
            const { pages } = paginate(
              inner,
              candidates,
              size,
              { page: 0, inner: 'inner' in bag ? bag.inner : seed.inner },
              options,
              undefined,
              layout?.pointer,
            );
            const index = pages.findIndex((items) => items.some((item) => item.id === child.id));
            if (index >= 0) {
              page = index;
              nextItems = pages[index]!;
            }
          }
        }
        const inner = select(layer.strategy, layer.options, bag.inner, nextItems, size);
        const selectsPage = page !== undefined && page !== (bag.page ?? 0);
        if (!selectsPage && inner === bag.inner) return state;
        return {
          ...bag,
          ...(selectsPage ? { page } : {}),
          ...(inner !== undefined ? { inner } : {}),
        };
      };
      const next = select(outerStrategy, outer, drawnState, items, layout?.viewport ?? undefined);
      if (next === drawnState) return stored;
      const initialize = (outerStrategy as Partial<LayoutStrategyHooks> | undefined)?.initialState;
      if (drawnState !== undefined || !initialize) return next;
      return select(
        outerStrategy,
        outer,
        initialize.call(outerStrategy, items, outer),
        items,
        layout?.viewport ?? undefined,
      );
    },
    writesActiveId(patch: unknown): boolean {
      let bag = patch;
      for (const _outer of outerOptions) bag = isRecord(bag) ? bag.inner : undefined;
      return isRecord(bag) && Object.hasOwn(bag, 'activeId');
    },
    /** Whether the wrapper filters admit the tab on arrival, regardless of host or page. */
    takesTab,
    filtersTabs: tabFilters.length > 0,
    /** Whether the tab can be selected, on any page and in any view: every host of the
     *  container shares the selection. */
    includesTab(child: Node): boolean {
      return admits(child) && takesTab(child);
    },
    patch(delta: Record<string, unknown>): Record<string, unknown> {
      return outerOptions.reduceRight(
        (patch, outer) =>
          innerConfigPatch(patch, outer.options, outer.flat) as Record<string, unknown>,
        delta,
      );
    },
    members(children: readonly Node[]): Set<string> {
      if (pageScoped && host === undefined)
        return new Set(arrangedByViews(children).flatMap((group) => group.map(({ id }) => id)));
      return new Set(memberItems(children).map(({ id }) => id));
    },
    memberItems,
    includes(child: Node): boolean {
      return admits(child) && tiles(child);
    },
  };
}
