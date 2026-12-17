import type {
  Affordance,
  FloatHook,
  HiddenItem,
  LayoutItem,
  LayoutPreview,
  LayoutResult,
  LayoutStrategy,
  Rect,
  Size,
  StickyInset,
  StrategyCommand,
} from '../layout-types.js';
import type { NodeId } from '../node.js';
import { trace } from '../trace.js';
import { readCount } from './capacity.js';
import { mapChannelRects } from './channel-rects.js';
import { isPlainObject, optionBagSpec } from './config-check.js';
import {
  forwardInner,
  forwardPreview,
  innerHidden,
  type LayoutInput,
  type RunInner,
  scopedAffordance,
} from './forward.js';
import {
  innerConfig,
  innerConfigPatch,
  nestedConfigConflicts,
  wrappedStrategy,
} from './inner-config.js';
import { placementOf } from './placement-of.js';

/** Where a child's page comes from: its own `placement.page`, or the order
 *  children fill pages in. */
export type PageMode = 'assigned' | 'flowed';

const PAGE_MODES: readonly PageMode[] = ['assigned', 'flowed'];
const BAR_SIDES = ['top', 'bottom'] as const;

interface PageConfig {
  mode?: PageMode;
  pages?: number;
  bar?: number;
  barSide?: (typeof BAR_SIDES)[number];
  inner?: Record<string, unknown>;
}

/** The page shown, zero-based, and the wrapped strategy's own state. */
export interface PageState<TInner> {
  page: number;
  inner: TInner;
}

/** What each switcher affordance carries in `meta`. */
export interface PageAffordanceMeta {
  page: number;
  count: number;
  current: boolean;
}

/** Affordance id prefix, so dispatch can route without knowing the inner strategy. */
const PAGE_PREFIX = 'page:';

const isOwn = (affordanceId: string) => affordanceId.startsWith(PAGE_PREFIX);

const pageInners = new WeakMap<object, object>();

/** Whether this registered strategy owns page assignment for its arrivals. */
export function isPageStrategy(strategy: object | undefined): boolean {
  return strategy !== undefined && pageInners.has(strategy);
}

/** @internal The inner option bag of a pager belongs to this strategy. */
export function pageInnerStrategy(strategy: object): object | undefined {
  return pageInners.get(strategy);
}

type WrappedOptions = Pick<LayoutStrategy, 'configSpec'>;

function pageOptions(
  options: Record<string, unknown>,
  strategy: object & WrappedOptions,
  bounded: boolean,
): Record<string, unknown> {
  const takesUnplaced = strategy.configSpec?.overflowMode;
  const local =
    bounded && Array.isArray(takesUnplaced) && takesUnplaced.includes('unplaced')
      ? { ...options, overflowMode: 'unplaced' }
      : options;
  const page = pageInners.get(strategy);
  const wrapper = wrappedStrategy(strategy);
  const next = page ?? wrapper?.inner;
  let forwarded = local;
  if (next) {
    const shared = wrapper?.options === 'shared';
    const inner = shared ? local : innerConfig(options, wrapper?.options === 'flat');
    const nested = pageOptions(inner, next, bounded || page !== undefined);
    if (nested !== inner) forwarded = shared ? nested : { ...local, inner: nested };
  }
  if (!page || local.mode === 'flowed') return forwarded;
  trace('layout', 'page: nested pager flows because its outer pager owns placement.page');
  return { ...forwarded, mode: 'flowed' };
}

/** The configuration passed to the wrapped layout. @internal */
export const innerOptions = (options: unknown, strategy?: object & WrappedOptions) => {
  const inner = innerConfig(options, false);
  return strategy
    ? pageOptions(inner, strategy, (options as PageConfig | undefined)?.mode === 'flowed')
    : inner;
};

function barSize(cfg: PageConfig): number {
  const bar = cfg.bar;
  return typeof bar === 'number' && Number.isFinite(bar) && bar > 0 ? bar : 0;
}

/** The area `inner` lays out in, and how far down it starts. @internal */
export function areaOf(container: Size, cfg: PageConfig): { size: Size; dy: number } {
  const bar = Math.min(barSize(cfg), container.h);
  return {
    size: { w: container.w, h: container.h - bar },
    dy: cfg.barSide === 'top' ? bar : 0,
  };
}

function assignedPage(item: LayoutItem): number {
  const page = placementOf(item).page;
  if (page === undefined) return 0;
  if (typeof page === 'number' && Number.isInteger(page) && page >= 0) return page;
  trace('layout', `page: ${item.id} has page ${JSON.stringify(page)}, shown on page 0`);
  return 0;
}

interface Paged {
  /** Each page's items, in item order. */
  pages: LayoutItem[][];
  /** The page shown: the stored page, clamped to the pages there are. */
  shown: number;
  /** `inner`'s result for the shown page. */
  result: LayoutResult<string>;
}

function clampPage(page: number, count: number): number {
  const p = Number.isInteger(page) ? page : 0;
  return Math.max(0, Math.min(p, count - 1));
}

function assignedPageCount(items: readonly LayoutItem[], cfg: PageConfig, incumbent?: LayoutItem) {
  const first = Math.max(readCount(cfg.pages) ?? 1, incumbent ? assignedPage(incumbent) + 1 : 1);
  return items.reduce((n, item) => Math.max(n, assignedPage(item) + 1), first);
}

/** The slot assigned to an arrival, sized from the destination's existing pages. */
export function assignedArrivalPage(
  staying: readonly LayoutItem[],
  options: Record<string, unknown>,
  state: unknown,
): number | undefined {
  const cfg = options as PageConfig;
  if (cfg.mode === 'flowed') return undefined;
  const page = isPlainObject(state) && typeof state.page === 'number' ? state.page : 0;
  return clampPage(page, assignedPageCount(staying, cfg));
}

/** Resolve the pager and its slot from the options, state and layer the land hook sees. */
export function projectedArrivalPage(
  strategy: object,
  arrival: LayoutItem,
  items: LayoutItem[],
  options: Record<string, unknown>,
  readState: () => unknown,
): number | undefined {
  if (isPageStrategy(strategy)) return assignedArrivalPage(items, options, readState());
  const wrapper = wrappedStrategy(strategy);
  if (!wrapper) return undefined;
  const forwarded = wrapper.items?.([...items, arrival], options);
  const innerArrival = forwarded ? forwarded.find(({ id }) => id === arrival.id) : arrival;
  if (!innerArrival) return undefined;
  const shared = wrapper.options === 'shared';
  return projectedArrivalPage(
    wrapper.inner,
    innerArrival,
    forwarded?.filter(({ id }) => id !== arrival.id) ?? items,
    shared ? options : innerConfig(options, true),
    shared
      ? readState
      : () => {
          const state = readState();
          return isPlainObject(state) ? state.inner : undefined;
        },
  );
}

/** Each page's items under `mode: 'assigned'`, with no layout run. */
function assignedPages(items: LayoutItem[], cfg: PageConfig): LayoutItem[][] {
  const pages: LayoutItem[][] = [];
  const min = readCount(cfg.pages) ?? 1;
  for (let k = 0; k < min; k++) pages.push([]);
  for (const item of items) {
    const p = assignedPage(item);
    while (pages.length <= p) pages.push([]);
    pages[p]?.push(item);
  }
  return pages;
}

/**
 * The shown page's items under `mode: 'assigned'`, with the dragged child
 * counted on it. A reorder keeps the source on its assigned page, even
 * when the pager changed pages during the drag.
 */
function shownWithSource(
  items: LayoutItem[],
  cfg: PageConfig,
  page: number | undefined,
  sourceId: string | undefined,
  reorder = false,
): LayoutItem[] {
  const source = reorder ? items.find((item) => item.id === sourceId) : undefined;
  if (source) {
    const origin = assignedPage(source);
    return items.filter((item) => assignedPage(item) === origin);
  }
  const indexed = items.map((item) => ({
    item,
    page: item.id === sourceId ? undefined : assignedPage(item),
  }));
  const count = indexed.reduce(
    (n, entry) => Math.max(n, (entry.page ?? -1) + 1),
    readCount(cfg.pages) ?? 1,
  );
  const shown = clampPage(page ?? 0, count);
  return indexed
    .filter((entry) => entry.page === shown || entry.page === undefined)
    .map((entry) => entry.item);
}

function flowedHidden(hidden: HiddenItem[], items: LayoutItem[], shown: LayoutItem[]) {
  const ids = new Set(shown.map(({ id }) => id));
  return innerHidden(hidden, items, shown, ({ before }) => {
    const neighbor = items[before] ?? items[before - 1];
    return !neighbor || ids.has(neighbor.id);
  });
}

function paginate<TInner>(
  inner: LayoutStrategy<TInner, string, unknown>,
  items: LayoutItem[],
  size: Size,
  state: PageState<TInner>,
  options: Record<string, unknown>,
  run: RunInner<TInner> = (input) => inner.layout(input),
  preview?: LayoutPreview,
  pointer?: { x: number; y: number },
  hidden?: HiddenItem[],
): Paged {
  const cfg = options as PageConfig;
  const innerOpts = innerOptions(options, inner);
  if (cfg.mode === 'flowed') {
    const pages: LayoutItem[][] = [];
    const flowed =
      preview && !preview.split
        ? items.map((item) => {
            if (item.id !== preview.insertId || placementOf(item).cell === undefined) return item;
            const { cell: _cell, ...placement } = placementOf(item);
            return { ...item, placement };
          })
        : items;
    const fits = (prefix: LayoutItem[]): boolean => {
      const result = inner.layout({
        items: prefix,
        container: size,
        state: state.inner,
        options: innerOpts,
        ...(pointer ? { pointer } : {}),
      });
      return !result.unplaced?.length;
    };
    let start = 0;
    while (start < flowed.length) {
      let end = start + 1;
      if (fits(flowed.slice(start, end))) {
        while (end < flowed.length && fits(flowed.slice(start, end + 1))) end++;
      } else {
        trace(
          'layout',
          `page: ${flowed[start]?.id} fits no page, given page ${pages.length} alone`,
        );
      }
      pages.push(flowed.slice(start, end));
      start = end;
    }
    if (pages.length === 0) pages.push([]);
    const shown = clampPage(state.page, pages.length);
    const onPage = pages[shown] ?? [];
    const localHidden = hidden && flowedHidden(hidden, items, onPage);
    const localIndex = preview ? onPage.findIndex((item) => item.id === preview.insertId) : -1;
    const flowPreview =
      preview && !preview.split && localIndex >= 0
        ? {
            insertId: preview.insertId,
            cursor: preview.cursor,
            insertIndex: localIndex,
            ...(preview.reorder !== undefined ? { reorder: preview.reorder } : {}),
          }
        : undefined;
    const flowInput = {
      items: onPage,
      container: size,
      state: state.inner,
      options: innerOpts,
      ...(pointer ? { pointer } : {}),
      ...(localHidden?.length ? { hidden: localHidden } : {}),
    };
    const result = run(flowPreview ? { ...flowInput, preview: flowPreview } : flowInput);
    if (preview && !preview.split) {
      // Flowed drops add to the ordered page sequence, including items that
      // need a singleton page. An inner refusal only describes that page.
      const laid = flowPreview && result.isPreview === false ? inner.layout(flowInput) : result;
      return { pages, shown, result: { ...laid, isPreview: true } };
    }
    return { pages, shown, result };
  }

  // Arrivals preview on the page where `land` will pin them. Reordering an
  // incumbent changes order without writing its page.
  const ghost = preview?.insertId;
  const reorder = preview?.reorder === true && !preview.split;
  const pages = assignedPages(
    preview?.reorder === false ? items.filter((item) => item.id !== ghost) : items,
    cfg,
  );
  const shown = clampPage(state.page, pages.length);
  if (ghost !== undefined && !reorder) {
    const source = items.find((item) => item.id === ghost);
    const former = source ? assignedPage(source) : shown;
    if (former !== shown && preview?.reorder !== false)
      pages[former] = (pages[former] ?? []).filter((item) => item.id !== ghost);
    const onPage = new Set(pages[shown]);
    pages[shown] = items.filter((i) => i.id === ghost || onPage.has(i));
  }
  const onPage = pages[shown] ?? [];
  const localHidden =
    hidden && innerHidden(hidden, items, onPage, (item) => assignedPage(item) === shown);
  const input = {
    items: onPage,
    container: size,
    state: state.inner,
    options: innerOpts,
    ...(pointer ? { pointer } : {}),
    ...(localHidden?.length ? { hidden: localHidden } : {}),
  };
  const localIndex = input.items.findIndex((item) => item.id === ghost);
  const result = run(
    preview && localIndex >= 0
      ? { ...input, preview: { ...preview, insertIndex: localIndex } }
      : input,
  );
  if (reorder && localIndex < 0) return { pages, shown, result: { ...result, isPreview: true } };
  return { pages, shown, result };
}

const shift = (r: Rect, dy: number): Rect => (dy === 0 ? r : { ...r, y: r.y + dy });
function shiftInset(inset: StickyInset, leading: number, trailing: number): StickyInset {
  const dy = inset.trailingY ? trailing : leading;
  return dy === 0 || inset.y === undefined ? inset : { ...inset, y: inset.y + dy };
}

function switchers(
  count: number,
  shown: number,
  container: Size,
  cfg: PageConfig,
  placements: Iterable<Rect>,
  affordances: readonly Affordance[],
): Affordance[] {
  const bar = Math.min(barSize(cfg), container.h);
  if (bar === 0) return [];
  const y = cfg.barSide === 'top' ? 0 : container.h - bar;
  const w = container.w / count;
  const overlapsBar = (r: Rect) =>
    r.x < container.w && r.x + r.w > 0 && r.y < y + bar && r.y + r.h > y;
  let z = 0;
  for (const rect of placements) {
    if (overlapsBar(rect)) z = Math.max(z, Math.ceil(rect.z) + 1);
  }
  for (const affordance of affordances) {
    if (overlapsBar(affordance.rect)) {
      const depth = Math.ceil(affordance.rect.z);
      z = Math.max(z, (affordance.kind === 'click' ? depth : Math.max(1, depth)) + 1);
    }
  }
  return Array.from({ length: count }, (_, page) => {
    const meta: PageAffordanceMeta = { page, count, current: page === shown };
    return {
      id: `${PAGE_PREFIX}${page}`,
      kind: 'click',
      rect: { x: page * w, y, z, w, h: bar },
      name: `Page ${page + 1} of ${count}`,
      ...(meta.current ? { current: 'page' as const } : {}),
      meta,
    };
  });
}

function withPage<TInner>(state: PageState<TInner>, page: number): PageState<TInner> {
  if (page === state.page) return state;
  trace('layout', `page: ${state.page} → ${page}`);
  return { ...state, page };
}

/** `inner`'s float hook, below the bar and, under `mode: 'assigned'`, on the
 *  shown page, so a tab torn out over virtual desktops lands where it is seen. */
function pageFloat<TInner>(
  hook: FloatHook<TInner>,
  inner: LayoutStrategy<TInner, string, unknown>,
): FloatHook<PageState<TInner>> {
  const out: FloatHook<PageState<TInner>> = {
    keys: [...hook.keys, 'page'],
    place({ id, at, size, state, options, container, items, incumbent }) {
      const cfg = options as PageConfig;
      const area = container ? areaOf(container, cfg) : undefined;
      const dy = area?.dy ?? (cfg.barSide === 'top' ? barSize(cfg) : 0);
      const page =
        items || incumbent
          ? clampPage(state.page, assignedPageCount(items ?? [], cfg, incumbent))
          : state.page;
      const r = hook.place({
        id,
        at: { x: at.x, y: at.y - dy },
        ...(size ? { size } : {}),
        state: state.inner,
        options: innerOptions(options, inner),
        ...(area ? { container: area.size } : {}),
        ...(incumbent ? { incumbent } : {}),
        ...(items
          ? {
              items:
                cfg.mode === 'flowed' ? items : items.filter((item) => assignedPage(item) === page),
            }
          : {}),
      });
      const placement = cfg.mode === 'flowed' ? r.placement : { ...r.placement, page };
      return r.state === undefined
        ? { placement }
        : { placement, state: { ...state, inner: r.state } };
    },
  };
  const floats = hook.floats?.bind(hook);
  if (floats) out.floats = (item, options) => floats(item, innerOptions(options, inner));
  const hasImplicitPosition = hook.hasImplicitPosition?.bind(hook);
  if (hasImplicitPosition)
    out.hasImplicitPosition = (item, options) =>
      hasImplicitPosition(item, innerOptions(options, inner));
  const release = hook.release;
  if (release)
    out.release = ({ id, state }) => ({ ...state, inner: release({ id, state: state.inner }) });
  const replace = hook.replace;
  if (replace) {
    out.replace = ({ state, options, ...input }) => {
      const next = replace({ ...input, state: state.inner, options: innerOptions(options, inner) });
      return next === undefined ? undefined : { ...state, inner: next };
    };
  }
  return out;
}

/**
 * Shows one page of children at a time and hands that page to `inner`. A
 * child's page is its `placement.page` under `mode: 'assigned'` — virtual
 * desktops — or, under `mode: 'flowed'`, wherever `inner` ran out of room for
 * it — pagination. The page shown lives in state and changes through the
 * switcher affordances in `bar`, or through the `page` / `next` / `prev`
 * commands. `inner`'s config goes under `config.inner`.
 *
 * @group Strategies
 */
export function pageStrategy<TInner>(
  inner: LayoutStrategy<TInner, string, unknown>,
): LayoutStrategy<PageState<TInner>, string> {
  const initialInner = (items: LayoutItem[], options: Record<string, unknown>) =>
    inner.initialState?.(items, innerOptions(options, inner)) as TInner;

  /** The shown page's items, for the hooks that are handed every child. */
  const shownItems = (
    items: LayoutItem[],
    state: PageState<TInner>,
    options: Record<string, unknown>,
    container: Size | undefined,
  ) => {
    const cfg = options as PageConfig;
    if (cfg.mode !== 'flowed') return shownWithSource(items, cfg, state.page, undefined);
    // The wrapped arrival hook can run before the host measures its viewport.
    // Until then there is no flowed page to select.
    if (!container) return items;
    const { pages, shown } = paginate(
      inner,
      items,
      areaOf(container, options).size,
      state,
      options,
    );
    return pages[shown] ?? [];
  };

  /** Pins arrivals to the page that shows, under `mode: 'assigned'`. */
  const landOnShownPage = ({
    ids,
    promotedId,
    state,
    store,
    options,
    items,
  }: Parameters<NonNullable<LayoutStrategy<PageState<TInner>, string, unknown>['land']>>[0]) => {
    // A promoted child already carries this container's placement for the slot.
    const unassigned = ids.filter((id) => id !== promotedId);
    if (unassigned.length === 0) return state;
    const arriving = new Set<string>(unassigned);
    const staying = items.filter((i) => !arriving.has(i.id));
    const shown = assignedArrivalPage(staying, options, state);
    if (shown === undefined) return state;
    for (const id of unassigned) {
      if (store.getNodeTruth(id)?.membership?.placement.page === shown) continue;
      trace('layout', `page: ${id} landed on page ${shown}`);
      store.patchPlacement(id as NodeId, { page: shown });
    }
    return state;
  };

  // Written below rather than forwarded: under `flowed` a drop is a position in
  // the order, so neither a cell nor one page's capacity applies.
  const fwd = forwardInner<PageState<TInner>, TInner>(
    inner,
    {
      items: ({ items, options, container, state }) =>
        shownItems(
          items,
          state ?? { page: 0, inner: initialInner(items, options) },
          options,
          container,
        ),
      hidden: (hidden, { items, options, state }, shown) => {
        const cfg = options as PageConfig;
        if (cfg.mode !== 'flowed') {
          const page = clampPage(state?.page ?? 0, assignedPages(items, cfg).length);
          return innerHidden(hidden, items, shown, (item) => assignedPage(item) === page);
        }
        return flowedHidden(hidden, items, shown);
      },
      options: (options) => innerOptions(options, inner),
      writeOptions: (patch, options) => innerConfigPatch(patch, options, false),
      container: (c, o) => areaOf(c, o).size,
      point: (p, { container, options }) => ({ x: p.x, y: p.y - areaOf(container, options).dy }),
      viewport: (viewport, { container, options }) => {
        const { size } = areaOf(container, options);
        return { ...viewport, h: Math.max(0, viewport.h - (container.h - size.h)) };
      },
      affordance: (a, { container, options }) => ({
        ...a,
        rect: shift(a.rect, -areaOf(container, options).dy),
      }),
      owns: isOwn,
      scopedAffordances: true,
      state: { inner: (s) => s.inner, wrap: (s, next) => ({ ...s, inner: next }) },
    },
    ['canAccept', 'cellAt'],
  );

  const initialState = (
    items: LayoutItem[],
    options: Record<string, unknown> = {},
  ): PageState<TInner> => ({ page: 0, inner: initialInner(items, options) });

  const compose = (
    input: LayoutInput<PageState<TInner>>,
    run: RunInner<TInner>,
  ): LayoutResult<string> => {
    const { items, container, state, options, preview, pointer, hidden } = input;
    const cfg = options as PageConfig;
    const { size, dy } = areaOf(container, cfg);
    const trailing = container.h - size.h - dy;
    const safe = state ?? { page: 0, inner: initialInner(items, options) };
    const localPoint = (point: { x: number; y: number }) => ({ x: point.x, y: point.y - dy });
    const localPreview = preview ? { ...preview, cursor: localPoint(preview.cursor) } : undefined;
    const { pages, shown, result } = paginate(
      inner,
      items,
      size,
      safe,
      options,
      run,
      localPreview,
      pointer && localPoint(pointer),
      hidden,
    );

    // A rejected incoming child must not leave an empty page or a channel
    // entry. The layout-only path has no separate acceptance result, so a
    // candidate with neither an acknowledged preview nor a placement is
    // withheld by the wrapped strategy.
    if (
      preview?.reorder === false &&
      cfg.mode !== 'flowed' &&
      !preview.split &&
      (result.isPreview === false ||
        (!result.placements.has(preview.insertId) &&
          (result.isPreview !== true || result.unplaced?.includes(preview.insertId))))
    ) {
      const { preview: _rejected, ...current } = input;
      return {
        ...compose(
          { ...current, items: items.filter((item) => item.id !== preview.insertId) },
          run,
        ),
        isPreview: false,
      };
    }

    const placements = new Map<string, Rect>();
    for (const [id, rect] of result.placements) placements.set(id, shift(rect, dy));
    const affordances: Affordance[] = result.affordances.map((a) => {
      const sticky = a.sticky && shiftInset(a.sticky, dy, trailing);
      return scopedAffordance(
        dy === 0 && sticky === a.sticky
          ? a
          : { ...a, rect: shift(a.rect, dy), ...(sticky ? { sticky } : {}) },
        isOwn,
      );
    });
    affordances.push(
      ...switchers(pages.length, shown, container, cfg, placements.values(), affordances),
    );

    const unplaced = new Set(result.unplaced ?? []);
    const innerChannels =
      dy === 0 ? result.channels : mapChannelRects(result, (rect) => shift(rect, dy));
    const channels = new Map<string, Record<string, number>>();
    pages.forEach((page, k) => {
      for (const item of page) {
        if (k !== shown) unplaced.add(item.id);
        channels.set(item.id, { ...(k === shown ? innerChannels?.get(item.id) : {}), page: k });
      }
    });
    for (const id of placements.keys()) unplaced.delete(id);

    trace(
      'layout',
      `page: ${cfg.mode ?? 'assigned'} page ${shown + 1}/${pages.length}, ` +
        `${placements.size} placed, ${unplaced.size} withheld`,
    );
    const out: LayoutResult<string> = { ...result, placements, affordances, channels };
    if ((dy !== 0 || trailing !== 0) && result.sticky) {
      out.sticky = new Map(
        Array.from(result.sticky, ([id, inset]) => [id, shiftInset(inset, dy, trailing)]),
      );
    }
    if (result.overflow && (dy !== 0 || trailing !== 0)) {
      const { top, ...overflow } = result.overflow;
      const remainingTop = Math.max(0, (top ?? 0) - dy);
      overflow.h = Math.max(0, overflow.h - trailing);
      if (remainingTop > 0) out.overflow = { ...overflow, top: remainingTop };
      else if (overflow.w || overflow.h || overflow.left) out.overflow = overflow;
      else delete out.overflow;
    }
    delete out.unplaced;
    if (unplaced.size > 0) out.unplaced = [...unplaced];
    return out;
  };

  const strategy: LayoutStrategy<PageState<TInner>, string> = {
    name: `page(${inner.name})`,

    configSpec: {
      mode: PAGE_MODES,
      pages: 'number',
      bar: 'number',
      barSide: BAR_SIDES,
      inner: optionBagSpec(inner.configSpec),
    },
    configConflicts: nestedConfigConflicts(inner.configConflicts),

    initialState,

    shownChildren({ items, state, options, container }) {
      const cfg = options as PageConfig;
      const safe = state ?? initialState(items, options);
      const body = container ? areaOf(container, cfg).size : undefined;
      if (cfg.mode === 'flowed' && !body) return undefined;
      const paged =
        cfg.mode === 'flowed' && body ? paginate(inner, items, body, safe, options) : undefined;
      const shown = paged
        ? (paged.pages[paged.shown] ?? [])
        : shownWithSource(items, cfg, safe.page, undefined);
      const query = { items: shown, state: safe.inner, options: innerOptions(options, inner) };
      const ids = inner.shownChildren?.({ ...query, ...(body ? { container: body } : {}) });
      if (!body) return ids ?? shown.map(({ id }) => id);
      const result =
        paged?.result ?? (ids === undefined && inner.layout({ ...query, container: body }));
      return result
        ? (ids ?? shown.map(({ id }) => id)).filter((id) => result.placements.has(id))
        : ids;
    },

    layout: (input) => compose(input, (i) => inner.layout(i)),

    ...forwardPreview(inner, compose, initialState),

    ...fwd,

    reduce(state, event, context) {
      if (isOwn(event.affordanceId)) {
        if (event.kind !== 'click') return state;
        const to = Number(event.affordanceId.slice(PAGE_PREFIX.length));
        return Number.isInteger(to) ? withPage(state, to) : state;
      }
      return fwd.reduce ? fwd.reduce(state, event, context) : state;
    },

    command(state, cmd: StrategyCommand, context) {
      const { pages, shown } = paginate(
        inner,
        context.items,
        areaOf(context.container, context.options).size,
        state,
        context.options,
      );
      const last = pages.length - 1;
      if (cmd.type === 'next') return withPage(state, Math.min(shown + 1, last));
      if (cmd.type === 'prev') return withPage(state, Math.max(shown - 1, 0));
      if (cmd.type === 'page' && typeof cmd.to === 'number' && Number.isInteger(cmd.to)) {
        return withPage(state, clampPage(cmd.to, pages.length));
      }
      if (fwd.command) return fwd.command(state, cmd, context);
      trace('layout', `page: command ${JSON.stringify(cmd)} ignored`);
      return state;
    },

    land(ctx) {
      const next = landOnShownPage(ctx);
      if (!fwd.land) return next;
      const arrivals = new Set<string>(ctx.ids);
      const items = ctx.items.map((item) => {
        if (!arrivals.has(item.id)) return item;
        const placement = ctx.store.getNodeTruth(item.id as NodeId)?.membership?.placement;
        return placement ? { ...item, placement } : item;
      });
      return fwd.land({ ...ctx, items, state: next });
    },

    ...(inner.float ? { float: pageFloat(inner.float, inner) } : {}),

    ...(inner.canAccept
      ? {
          canAccept(items, options, context) {
            const cfg = options as PageConfig;
            if (cfg.mode === 'flowed') return true;
            const onPage = shownWithSource(
              items,
              cfg,
              context?.state?.page,
              context?.sourceId,
              context?.reorder,
            );
            const ok =
              inner.canAccept?.call(inner, onPage, innerOptions(options, inner), {
                ...(context?.state ? { state: context.state.inner } : {}),
                ...(context?.sourceId !== undefined ? { sourceId: context.sourceId } : {}),
                ...(context?.reorder !== undefined ? { reorder: context.reorder } : {}),
              }) ?? true;
            if (!ok) trace('layout', `page: page ${context?.state?.page ?? 0} is full`);
            return ok;
          },
        }
      : {}),

    ...(inner.cellAt
      ? {
          cellAt({ items, container, options, point, sourceId, insertItem, state, pointer }) {
            const cfg = options as PageConfig;
            if (cfg.mode === 'flowed') return undefined;
            const { size, dy } = areaOf(container, cfg);
            const y = point.y - dy;
            if (size.h < container.h && (y < 0 || (dy === 0 && y >= size.h && y < container.h)))
              return undefined;
            const shown = shownWithSource(items, cfg, state?.page, undefined);
            const incumbent = items.find((item) => item.id === sourceId);
            if (incumbent && !shown.includes(incumbent)) return undefined;
            const innerOpts = innerOptions(options, inner);
            return inner.cellAt?.call(inner, {
              items: shown,
              container: size,
              options:
                options.drop === undefined ? innerOpts : { ...innerOpts, drop: options.drop },
              point: { x: point.x, y },
              ...(sourceId !== undefined ? { sourceId } : {}),
              ...(insertItem ? { insertItem } : {}),
              ...(pointer ? { pointer: { x: pointer.x, y: pointer.y - dy } } : {}),
              state: state?.inner,
            });
          },
        }
      : {}),

    navigate(input) {
      if (!inner.navigate || (input.options as PageConfig).mode === 'flowed') return undefined;
      const from = input.items.find((i) => i.id === input.from);
      if (!from) return undefined;
      const page = assignedPage(from);
      return inner.navigate({
        ...input,
        items: input.items.filter((i) => assignedPage(i) === page),
        options: innerOptions(input.options, inner),
      });
    },
  };
  pageInners.set(strategy, inner);
  return strategy;
}
