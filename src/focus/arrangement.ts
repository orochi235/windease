import { readRaiseConfig } from '../container-config.js';
import { isIcon } from '../layout/desktop/place.js';
import { desktopMark, desktopShades, hasDesktopLayout } from '../layout/desktop/strategy.js';
import { carryPoint, inward } from '../layout/frame-fields.js';
import {
  type CrossSizeAxis,
  combineCrossSizeAxes,
  innerConfig,
  innerConfigPatch,
  mergeConfigDelta,
  type SizeDependents,
  wrappedStrategy,
} from '../layout/inner-config.js';
import { pageFrame } from '../layout/page/config.js';
import { paginate, placementPage } from '../layout/page/paginate.js';
import { initialPageState } from '../layout/page/state.js';
import {
  areaOf,
  assignedPage,
  assignedPageItems,
  innerOptions as pageInnerOptions,
  pageInnerStrategy,
} from '../layout/page.js';
import { layoutInput, layoutRow, nodeToLayoutItem, UNHOSTED } from '../layout-node-adapter.js';
import type {
  AnyLayoutStrategy,
  LayoutItem,
  LayoutStrategyHooks,
  Size,
  StrategyRegistry,
} from '../layout-types.js';
import type { Node } from '../node.js';
import { isRecord, strategyOptions } from '../same-config.js';
import type { LayoutPoint } from '../space.js';
import type { StoreView } from '../store/view.js';
import { strategyStateFor } from '../strategy-state.js';
import { trace } from '../trace.js';
import {
  type AttachedHost,
  admitsTo,
  containerStrategy,
  drawnContainerState,
  focusHosts,
  focusLayoutInputs,
  hasMultipleFocusHosts,
  layoutAdmission,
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
      pointer: (
        pointer: LayoutPoint | undefined,
        { container }: { container?: Size | undefined },
      ) =>
        pointer && container ? carryPoint(pointer, inward(pageFrame(options, container))) : pointer,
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
    pointer: wrapper.pointer,
  };
}

export interface DesktopLayer {
  strategy: object;
  options: Record<string, unknown>;
  assigned: boolean;
  flowed: boolean;
  icons: boolean;
  holds: (child: Node) => boolean;
}

/** The desktops in drawing order, with the wrappers that pass children to each. */
export function desktopArrangement(view: StoreView, node: Node, registry?: StrategyRegistry) {
  const container = node.container;
  if (!container || node.hints?.render === 'flow') return undefined;
  let strategy: object | undefined = containerStrategy(view.store, node, { drawnBy: registry });
  let options = strategyOptions(container.config);
  let assigned = false;
  let flowed = false;
  let filters: ((items: LayoutItem[]) => LayoutItem[])[] = [];
  const desktops: DesktopLayer[] = [];
  while (strategy) {
    if (hasDesktopLayout(strategy)) {
      const admissions = filters;
      const icons = wrappedStrategy(strategy) !== undefined;
      desktops.push({
        strategy,
        options,
        assigned,
        flowed,
        icons,
        holds: (child) =>
          admissions.length === 0 ||
          admissions.reduce((items, filter) => filter(items), [nodeToLayoutItem(child)]).length > 0,
      });
      if (!icons || options.minimize !== 'icon') break;
      filters = [];
      // A desktop forwards projected icons. The next desktop decides whether to rank them.
      const next = layerInside(strategy, options);
      strategy = next?.strategy;
      options = next?.options ?? options;
      continue;
    }
    const layer = layerInside(strategy, options);
    if (!layer) break;
    assigned ||= layer.assigned;
    flowed ||= layer.kind === 'pager' && !layer.assigned;
    const { items } = layer;
    if (items) {
      const current = options;
      filters.push((candidates) => items(candidates, current));
    }
    strategy = layer.strategy;
    options = layer.options;
  }
  return desktops.length ? desktops : undefined;
}

export function desktopStacking(
  view: StoreView,
  parent: Node,
  child: Node,
  registry?: StrategyRegistry,
  departing?: Node['id'],
  host?: AttachedHost,
) {
  const desktops = desktopArrangement(view, parent, host?.registry ?? registry);
  const outer = desktops?.[0];
  if (!desktops || !outer?.holds(child)) return undefined;
  const inputs = focusLayoutInputs(view.store, parent, registry, host);
  const { viewport, strategy } = inputs;
  const projected = (node: Node) =>
    node.membership?.placement.icon !== true &&
    isIcon(node.membership?.placement, outer.options, outer.icons);
  let shades: ReturnType<typeof desktopShades> | undefined;
  let arrangedRow: ReturnType<typeof layoutRow> | undefined;
  const layout = () => {
    arrangedRow ??= layoutRow(view, parent.id, inputs, { departing });
    return arrangedRow;
  };
  if (projected(child) && viewport && strategy) {
    try {
      const options = strategyOptions(parent.container?.config);
      const drawn = drawnContainerState(view.getContainerState(parent.id), inputs.noted);
      const row = layout();
      const state = strategyStateFor({ state: drawn }, strategy, row.items, options);
      shades = desktopShades(
        strategy.layout(layoutInput(row, inputs, { state, options, container: viewport })),
      );
    } catch (error) {
      trace('store', `raise: ${strategy.name}.layout threw in ${parent.id}: ${error}`);
    }
  }
  const shaded = (desktop: DesktopLayer, node: Node) =>
    shades?.get(desktopMark(desktop.strategy))?.has(node.id) === true;
  const owner = (node: Node) => {
    const placement = node.membership?.placement;
    if (placement?.icon === true) return undefined;
    for (const desktop of desktops) {
      if (!desktop.holds(node)) return null;
      if (!isIcon(placement, desktop.options, desktop.icons) || shaded(desktop, node))
        return desktop;
    }
    return undefined;
  };
  const stack = owner(child);
  if (stack === null) return undefined;
  const sourcePage = stack?.assigned
    ? placementPage(child.id, child.membership?.placement)
    : undefined;
  const pagePeers =
    stack?.flowed && strategy && viewport
      ? flowedDesktopPeers(
          stack,
          child.id,
          strategy,
          strategyOptions(parent.container?.config),
          drawnContainerState(view.getContainerState(parent.id), inputs.noted),
          layout().items,
          viewport,
          inputs.pointer,
        )
      : undefined;
  const fallback =
    !viewport && projected(child)
      ? [...desktops].reverse().find((layer) => layer !== outer && layer.holds(child))
      : undefined;
  return {
    stack,
    owner,
    shaded,
    projected,
    inputs,
    onSamePage: (peer: Node) => {
      if (
        sourcePage !== undefined &&
        placementPage(peer.id, peer.membership?.placement) !== sourcePage
      )
        return false;
      return (
        !pagePeers ||
        view.stateOf(child.lifecycle) !== 'visible' ||
        view.stateOf(peer.lifecycle) !== 'visible' ||
        pagePeers.has(peer.id)
      );
    },
    mode: readRaiseConfig(stack?.options ?? fallback?.options) ?? readRaiseConfig(outer.options),
  };
}

function flowedPage(
  inner: AnyLayoutStrategy,
  child: Node['id'],
  candidates: LayoutItem[],
  size: Size,
  options: Record<string, unknown>,
  state: Record<string, unknown>,
  pointer: LayoutPoint | undefined,
) {
  const { pages } = paginate(
    inner,
    candidates,
    size,
    {
      page: 0,
      inner: 'inner' in state ? state.inner : initialPageState(inner, candidates, options).inner,
    },
    options,
    undefined,
    pointer,
  );
  const index = pages.findIndex((items) => items.some((item) => item.id === child));
  return index < 0 ? undefined : { index, items: pages[index]! };
}

function flowedDesktopPeers(
  desktop: DesktopLayer,
  child: Node['id'],
  strategy: object,
  options: Record<string, unknown>,
  state: unknown,
  items: LayoutItem[],
  size: Size,
  pointer: LayoutPoint | undefined,
): ReadonlySet<string> | undefined {
  while (strategy !== desktop.strategy) {
    const layer = layerInside(strategy, options);
    if (!layer) return undefined;
    const bag = isRecord(state) ? state : {};
    if (layer.pointer) pointer = layer.pointer(pointer, { items, options, container: size, state });
    if (layer.kind === 'pager') {
      size = areaOf(size, options).size;
      if (layer.assigned) {
        const source = items.find(({ id }) => id === child);
        if (!source) return undefined;
        const page = assignedPage(source);
        items = items.filter((item) => assignedPage(item) === page);
      } else {
        const page = flowedPage(
          layer.strategy as AnyLayoutStrategy,
          child,
          items,
          size,
          options,
          bag,
          pointer,
        );
        if (!page) return undefined;
        items = page.items;
      }
    } else {
      items = layer.items?.(items, options) ?? items;
    }
    if (layer.kind !== 'shared') state = bag.inner;
    strategy = layer.strategy;
    options = layer.options;
  }
  return new Set(items.map(({ id }) => id));
}

export function raiseModeFor(
  view: StoreView,
  node: Node | undefined,
  registry?: StrategyRegistry,
  child?: Node,
) {
  if (!node) return undefined;
  const configured = readRaiseConfig(node.container?.config);
  if (child) return desktopStacking(view, node, child, registry)?.mode ?? configured;
  const desktops = desktopArrangement(view, node, registry);
  return (
    readRaiseConfig(desktops?.[0]?.options) ??
    configured ??
    desktops?.map(({ options }) => readRaiseConfig(options)).find((mode) => mode !== undefined)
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

export function someDrawingView(
  stack: NonNullable<ReturnType<typeof effectiveStack>>,
  matches: (
    arrangement: NonNullable<ReturnType<typeof buildArrangement>>,
    host: AttachedHost | undefined,
  ) => boolean,
): boolean {
  return stack.drawingViews
    ? stack.drawingViews().some(({ arrangement, host }) => matches(arrangement, host ?? undefined))
    : matches(stack, stack.host);
}

/** Whether any drawing stack changed the selection it reads. */
export function stackSelectionChanged(
  view: StoreView,
  node: Node,
  from: unknown,
  to: unknown,
  host?: AttachedHost,
  stack = effectiveStack(view, node, to, undefined, host),
): boolean {
  return stack
    ? someDrawingView(
        stack,
        (arrangement, drawingHost) =>
          arrangement.options.activeId !==
          effectiveStack(view, node, from, undefined, drawingHost ?? host)?.options.activeId,
      )
    : strategyOptions(from).activeId !== strategyOptions(to).activeId;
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
function buildArrangement(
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
  const filters: ((items: LayoutItem[], dependents?: SizeDependents) => LayoutItem[])[] = [];
  let hasSizeDependents = false;
  const areas: ((size: Size) => { size: Size; dy: number })[] = [];
  let paged = false;
  let deformed = false;
  let flowed = false;
  let pageScoped = false;
  let crossSizeAxis: CrossSizeAxis | undefined;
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
    if (wrapper.crossSizeAxis)
      crossSizeAxis = combineCrossSizeAxes(crossSizeAxis, wrapper.crossSizeAxis(options));
    if (wrapper.items) {
      const filter = wrapper.items;
      const current = options;
      const select = (items: LayoutItem[]) => filter(items, current);
      tabFilters.push(select);
      const source = wrapper.sizeSource?.(current, state);
      if (source) {
        hasSizeDependents = true;
        filters.push((items, dependents) => {
          const selected = select(items);
          if (dependents) {
            let ids: Set<string> | undefined;
            for (const item of items) {
              const target = source(item);
              if (target === undefined) continue;
              ids ??= new Set(selected.map(({ id }) => id));
              if (!ids.has(target)) continue;
              const attached = dependents.get(target);
              if (attached) attached.push(item);
              else dependents.set(target, [item]);
            }
          }
          return selected;
        });
      } else filters.push(select);
    }
    if (wrapper.options === 'shared') deformed = true;
    else {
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
  const items = (candidates: LayoutItem[], dependents?: SizeDependents) =>
    filters.reduce((result, filter) => filter(result, dependents), candidates);
  const matchesKind = previewStrategy === undefined || arrangementKind(drawnStrategy) === arranges;
  const oneView =
    host !== undefined ||
    (previewStrategy === undefined && hasMultipleFocusHosts(view.store, node.id));
  const admissions = () =>
    oneView
      ? [layoutAdmission(view.store, includeChild)]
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
    return candidates.map((group) => items(group));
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
    dependents?: SizeDependents,
  ): LayoutItem[] {
    const accepts = admissions();
    return items(
      children
        .filter((child) => accepts.some((include) => include(child)))
        .map((child) => {
          admitted?.push(child.id);
          return buildItem(child);
        }),
      dependents,
    );
  }
  const takesTab = (child: Node): boolean =>
    tabFilters.length === 0 ||
    tabFilters.reduce((result, filter) => filter(result), [nodeToLayoutItem(child)]).length > 0;
  return {
    arranges,
    strategy: strategy as AnyLayoutStrategy,
    undeformedStrategy: deformed ? (strategy as AnyLayoutStrategy) : undefined,
    undeformedState: deformed ? state : undefined,
    host: layout?.host,
    options,
    outer,
    items,
    filtersItems: filters.length > 0,
    hasSizeDependents,
    crossSizeAxis,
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
    pageStateFor(child: Node, patch: Record<string, unknown>, children?: readonly Node[]): unknown {
      if (!paged) return stored;
      const selectedOptions = mergeConfigDelta(outer, patch);
      let pageLayout = layout;
      // An unmeasured view has no pages of its own; read them from a measured one.
      if (flowed && layout && !layout.viewport) {
        for (const candidate of focusHosts(view.store, node.id)) {
          if (candidate === layout.host || !admitsTo(candidate.includeChild, child)) continue;
          const inputs = focusLayoutInputs(view.store, node, undefined, candidate);
          if (inputs.viewport && inputs.strategy === outerStrategy) {
            pageLayout = inputs;
            break;
          }
        }
      }
      const items =
        flowed && pageLayout?.viewport
          ? layoutRow(view, node.id, pageLayout, children === undefined ? undefined : { children })
              .items
          : [];
      const select = (
        strategy: object | undefined,
        options: Record<string, unknown>,
        state: unknown,
        candidates: LayoutItem[],
        viewport: Size | undefined,
        pointer: LayoutPoint | undefined,
      ): unknown => {
        if (!strategy) return state;
        const layer = layerInside(strategy, options);
        if (!layer) return state;
        if (layer.pointer)
          pointer = layer.pointer(pointer, {
            items: candidates,
            options,
            container: viewport,
            state,
          });
        if (layer.kind === 'shared')
          return select(
            layer.strategy,
            layer.options,
            state,
            layer.items?.(candidates, options) ?? candidates,
            viewport,
            pointer,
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
            const selected = flowedPage(
              layer.strategy as AnyLayoutStrategy,
              child.id,
              candidates,
              size,
              options,
              bag,
              pointer,
            );
            if (selected) {
              page = selected.index;
              nextItems = selected.items;
            }
          }
        }
        const inner = select(layer.strategy, layer.options, bag.inner, nextItems, size, pointer);
        const selectsPage = page !== undefined && page !== (bag.page ?? 0);
        if (!selectsPage && inner === bag.inner) return state;
        return {
          ...bag,
          ...(selectsPage ? { page } : {}),
          ...(inner !== undefined ? { inner } : {}),
        };
      };
      const next = select(
        outerStrategy,
        selectedOptions,
        drawnState,
        items,
        pageLayout?.viewport ?? undefined,
        pageLayout?.pointer,
      );
      if (next === drawnState) return stored;
      const initialize = (outerStrategy as Partial<LayoutStrategyHooks> | undefined)?.initialState;
      if (drawnState !== undefined || !initialize) return next;
      return select(
        outerStrategy,
        selectedOptions,
        initialize.call(
          outerStrategy,
          flowed && pageLayout?.viewport
            ? items
            : layoutRow(view, node.id, pageLayout ?? UNHOSTED).items,
          selectedOptions,
        ),
        items,
        pageLayout?.viewport ?? undefined,
        pageLayout?.pointer,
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
    /** Whether the tab can be selected here, on any page. `arrangementOf` widens this to
     *  the other views, since they share the selection. */
    includesTab(child: Node): boolean {
      return takesTab(child) && admits(child);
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

/** Read each drawing view's admission and wrappers together. */
export function arrangementOf(...args: Parameters<typeof buildArrangement>) {
  const [view, node, config, preview, host, trackSource] = args;
  const base = buildArrangement(...args);
  if (!base) return undefined;
  const preferred = { host: host === null ? null : base.host, arrangement: base };
  let views: (typeof preferred)[] | undefined;
  const drawingViews = () => {
    if (views) return views;
    views = [preferred];
    for (const candidate of focusHosts(view.store, node.id)) {
      if (
        candidate === base.host ||
        !node.container ||
        !candidate.registry.has(node.container.strategyId)
      )
        continue;
      const arrangement = buildArrangement(
        view,
        node,
        args.length >= 3 ? config : node.container.config,
        undefined,
        candidate,
        trackSource,
      );
      if (arrangement?.arranges === base.arranges) views.push({ host: candidate, arrangement });
    }
    return views;
  };
  const usesOtherViews =
    host === undefined && !preview && hasMultipleFocusHosts(view.store, node.id);
  const selectTab = (child: Node) => {
    for (const candidate of drawingViews()) {
      if (candidate.arrangement.includesTab(child)) return candidate;
    }
    return undefined;
  };
  const selectIncluded = (child: Node) => {
    if (!usesOtherViews) {
      return base.includes(child) ? preferred : undefined;
    }
    return drawingViews().find(({ arrangement }) => arrangement.includes(child));
  };
  if (host) {
    // One view was asked for, so its wrappers decide what is a tab. Which view's
    // `includeChild` admits it does not matter: they share the selection.
    const select = (child: Node) => (base.takesTab(child) ? selectTab(child) : undefined);
    return {
      ...base,
      drawingViews: undefined,
      selectIncluded,
      selectTab: select,
      includesTab: (child: Node) => select(child) !== undefined,
    };
  }
  if (!usesOtherViews) {
    return {
      ...base,
      drawingViews: undefined,
      selectIncluded,
      selectTab: (child: Node) => (base.includesTab(child) ? preferred : undefined),
    };
  }
  return {
    ...base,
    drawingViews,
    selectIncluded,
    selectTab,
    includesTab: (child: Node) => selectTab(child) !== undefined,
    includes(child: Node) {
      return selectIncluded(child) !== undefined;
    },
    tiles(child: Node) {
      for (const { arrangement } of drawingViews()) if (arrangement.tiles(child)) return true;
      return false;
    },
    members(children: readonly Node[]) {
      const members = new Set<string>();
      for (const { arrangement } of drawingViews()) {
        for (const id of arrangement.members(children)) members.add(id);
      }
      return members;
    },
  };
}
