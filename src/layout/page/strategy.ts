import type {
  FloatHook,
  HiddenItem,
  LayoutItem,
  LayoutResult,
  LayoutStrategy,
  Size,
  StrategyCommand,
} from '../../layout-types.js';
import type { NodeId } from '../../node.js';
import type { LayoutPoint } from '../../space.js';
import { trace } from '../../trace.js';
import { optionBagSpec } from '../config-check.js';
import { FLOAT_DRAWN_SIZE, type SizedFloatHook } from '../floating.js';
import {
  forwardInner,
  innerHidden,
  innerStateFor,
  type LayoutInput,
  scopedAffordance,
} from '../forward.js';
import { carryPoint, carryResult, inward, outward } from '../frame-fields.js';
import { type GeometryHooks, GRID_CELLS } from '../geometry-hooks.js';
import { innerConfig, innerConfigPatch, nestedConfigConflicts } from '../inner-config.js';
import { wrapsContent } from '../pack.js';
import { withPreviewHidden, withPreviewItem } from '../preview-items.js';
import {
  areaOf,
  BAR_SIDES,
  barSize,
  innerOptions,
  PAGE_INNER,
  PAGE_MODES,
  type PageConfig,
  type PageState,
  pageBarHeight,
  pageFrame,
} from './config.js';
import {
  assignedArrivalPage,
  assignedPage,
  assignedPageCount,
  assignedPages,
  clampPage,
  flowedHidden,
  paginate,
  shownWithSource,
} from './paginate.js';
import { initialPageState, isOwn, PAGE_PREFIX, switchers, withPage } from './state.js';

/** `inner`'s float hook, below the bar and, under `mode: 'assigned'`, on the
 *  shown page, so a tab torn out over virtual desktops lands where it is seen. */
function pageFloat<TInner>(
  hook: FloatHook<TInner>,
  inner: LayoutStrategy<TInner, string, unknown>,
): FloatHook<PageState<TInner>> {
  const drawnSize = (hook as SizedFloatHook<TInner>)[FLOAT_DRAWN_SIZE];
  const out: SizedFloatHook<PageState<TInner>> = {
    ...(drawnSize
      ? {
          [FLOAT_DRAWN_SIZE]: (item, options, size, incoming) =>
            drawnSize(item, options && innerOptions(options, inner), size, incoming),
        }
      : {}),
    keys: [...hook.keys, 'page'],
    place({ id, at, size, state, options, container, items, incumbent, incoming, pointer }) {
      const cfg = options as PageConfig;
      const area = container ? areaOf(container, cfg) : undefined;
      const dy = area?.dy ?? (cfg.barSide === 'top' ? barSize(cfg) : 0);
      const page =
        items || incumbent
          ? clampPage(state.page, assignedPageCount(items ?? [], cfg, incumbent))
          : state.page;
      const localOptions = innerOptions(options, inner);
      const shown =
        items &&
        (cfg.mode === 'flowed' ? items : items.filter((item) => assignedPage(item) === page));
      const r = hook.place({
        id,
        at: { x: at.x, y: at.y - dy },
        ...(pointer ? { pointer: { x: pointer.x, y: pointer.y - dy } } : {}),
        ...(size ? { size } : {}),
        state: items ? innerStateFor(inner, state.inner, items, localOptions) : state.inner,
        options: localOptions,
        ...(area ? { container: area.size } : {}),
        ...(incumbent ? { incumbent } : {}),
        ...(incoming ? { incoming } : {}),
        ...(shown ? { items: shown } : {}),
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
  return out;
}

/** Reindex hidden slots when the visible row loses a child. */
function removeHiddenSlot(hidden: HiddenItem[], at: number): HiddenItem[] {
  return hidden.map((h) => (h.before > at ? { ...h, before: h.before - 1 } : h));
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
  /** The shown page's items, for the hooks that are handed every child. */
  const shownItems = (
    items: LayoutItem[],
    state: PageState<TInner>,
    options: Record<string, unknown>,
    container: Size | undefined,
    pointer?: LayoutPoint,
    hidden?: HiddenItem[],
  ) => {
    const cfg = options as PageConfig;
    if (cfg.mode !== 'flowed') return shownWithSource(items, cfg, state.page, undefined);
    // The wrapped arrival hook can run before the host measures its viewport.
    // Until then there is no flowed page to select.
    if (!container) return items;
    const { size, dy } = areaOf(container, options);
    const { pages, shown } = paginate(
      inner,
      items,
      size,
      state,
      options,
      undefined,
      pointer && { x: pointer.x, y: pointer.y - dy },
      hidden,
    );
    return pages[shown] ?? [];
  };

  /** The hidden children of the page holding `shown`. */
  const pageHidden = (
    hidden: HiddenItem[],
    items: LayoutItem[],
    shown: LayoutItem[],
    options: Record<string, unknown>,
    stored: number,
  ) => {
    const cfg = options as PageConfig;
    if (cfg.mode === 'flowed') return flowedHidden(hidden, items, shown);
    const page = clampPage(stored, assignedPages(items, cfg).length);
    return innerHidden(hidden, items, shown, (item) => assignedPage(item) === page);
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
      if (store.truth.getNode(id)?.membership?.placement.page === shown) continue;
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
      items: ({ items, options, container, state, pointer, hidden, renaming }) => {
        const from =
          renaming !== undefined && options.mode !== 'flowed'
            ? items.find((item) => item.id === renaming)
            : undefined;
        if (from) {
          const page = assignedPage(from);
          return items.filter((item) => assignedPage(item) === page);
        }
        return shownItems(
          items,
          state ?? initialPageState(inner, items, options),
          options,
          container,
          pointer,
          hidden,
        );
      },
      hidden: (hidden, { items, options, state, renaming }, shown) => {
        const from =
          renaming === undefined ? undefined : shown.find((item) => item.id === renaming);
        if (from && options.mode !== 'flowed') {
          const page = assignedPage(from);
          return innerHidden(hidden, items, shown, (item) => assignedPage(item) === page);
        }
        return pageHidden(hidden, items, shown, options, state?.page ?? 0);
      },
      options: (options) => innerOptions(options, inner),
      storedOptions: (options) => innerConfig(options, false),
      writeOptions: (patch, options) => innerConfigPatch(patch, options, false),
      container: (c, o) => areaOf(c, o).size,
      frame: pageFrame,
      owns: isOwn,
      scopedAffordances: true,
      state: { inner: (s) => s.inner, wrap: (s, next) => ({ ...s, inner: next }) },
    },
    ['canAccept', 'cellAt'],
  );

  const initialState = (
    items: LayoutItem[],
    options: Record<string, unknown> = {},
  ): PageState<TInner> => initialPageState(inner, items, options);

  const compose = (input: LayoutInput<PageState<TInner>>): LayoutResult<string> => {
    const { items, container, state, options, preview, pointer, hidden } = input;
    // Paging decides from the row the drop will leave, so an arrival the
    // caller left out of it goes in first.
    if (preview?.insertItem && !items.some((item) => item.id === preview.insertId)) {
      const spliced = withPreviewItem(items, preview);
      return compose({
        ...input,
        items: spliced,
        preview,
        ...(hidden && {
          hidden: withPreviewHidden(hidden, items, spliced, preview),
        }),
      });
    }
    const cfg = options as PageConfig;
    const { size } = areaOf(container, cfg);
    const frame = pageFrame(cfg, container);
    const into = inward(frame);
    const safe = state ?? initialPageState(inner, items, options);
    const localPreview = preview
      ? { ...preview, cursor: carryPoint(preview.cursor, into) }
      : undefined;
    const {
      pages,
      shown,
      result: local,
      trials,
      input: shownInput,
    } = paginate(
      inner,
      items,
      size,
      safe,
      options,
      localPreview,
      pointer && carryPoint(pointer, into),
      hidden,
    );

    // A rejected incoming child must not leave an empty page or a channel
    // entry. The layout-only path has no separate acceptance result, so a
    // candidate with neither an acknowledged preview nor a placement is
    // withheld by the wrapped strategy.
    if (
      preview?.reorder === false &&
      !preview.landed &&
      cfg.mode !== 'flowed' &&
      (local.isPreview === false ||
        (!local.placements.has(preview.insertId) &&
          (local.isPreview !== true || local.unplaced?.includes(preview.insertId))))
    ) {
      const { preview: _rejected, ...current } = input;
      const at = items.findIndex((item) => item.id === preview.insertId);
      return {
        ...compose({
          ...current,
          items: items.filter((_, index) => index !== at),
          ...(hidden && at >= 0 ? { hidden: removeHiddenSlot(hidden, at) } : {}),
        }),
        isPreview: false,
      };
    }

    const result = carryResult(local, outward(frame));
    const { placements } = result;
    const affordances = result.affordances.map((a) => scopedAffordance(a, isOwn));
    affordances.push(
      ...switchers(pages.length, shown, container, cfg, placements.values(), affordances),
    );

    const unplaced = new Set(result.unplaced ?? []);
    let withheld: Set<string> | undefined;
    const channels = new Map<string, Record<string, number>>();
    let widths: Map<string, number> | undefined;
    pages.forEach((page, k) => {
      let trial = trials?.[k];
      for (const item of page) {
        if (k !== shown) {
          unplaced.add(item.id);
          withheld ??= new Set(result.withheld);
          withheld.add(item.id);
          // Its height is measured now, so at the width its own page gives it.
          if (wrapsContent(item) && !item.collapse) {
            if (!trials && !trial) {
              trial = inner.layout({
                items: page,
                container: size,
                state: shownInput.state,
                options: shownInput.options,
              });
            }
            const rect = trial?.placements.get(item.id);
            const width = rect
              ? trial?.channels?.get(item.id)?.rotation === 90
                ? rect.h
                : rect.w
              : trial?.unplacedMeasureWidths?.get(item.id);
            if (width !== undefined) {
              widths ??= new Map(result.unplacedMeasureWidths);
              widths.set(item.id, width);
            }
          }
        }
        channels.set(item.id, { ...(k === shown ? result.channels?.get(item.id) : {}), page: k });
      }
    });
    for (const id of placements.keys()) unplaced.delete(id);

    trace(
      'layout',
      `page: ${cfg.mode ?? 'assigned'} page ${shown + 1}/${pages.length}, ` +
        `${placements.size} placed, ${unplaced.size} withheld`,
    );
    const out: LayoutResult<string> = {
      ...result,
      affordances,
      channels,
      pageMembers: result.pageMembers ?? new Set(pages[shown]?.map(({ id }) => id)),
    };
    if (withheld) out.withheld = withheld;
    delete out.unplaced;
    if (unplaced.size > 0) out.unplaced = [...unplaced];
    if (widths) out.unplacedMeasureWidths = widths;
    return out;
  };

  const cells = fwd[GRID_CELLS];
  const strategy: LayoutStrategy<PageState<TInner>, string> & GeometryHooks<PageState<TInner>> = {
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

    shownChildren({ items, state, options, container, pointer, hidden }) {
      const cfg = options as PageConfig;
      const safe = state ?? initialState(items, options);
      const area = container ? areaOf(container, cfg) : undefined;
      const body = area?.size;
      const localPointer = pointer && { x: pointer.x, y: pointer.y - (area?.dy ?? 0) };
      if (cfg.mode === 'flowed' && !body) return undefined;
      const paged =
        cfg.mode === 'flowed' && body
          ? paginate(inner, items, body, safe, options, undefined, localPointer, hidden)
          : undefined;
      const shown = paged
        ? (paged.pages[paged.shown] ?? [])
        : shownWithSource(items, cfg, safe.page, undefined);
      const localHidden = hidden && pageHidden(hidden, items, shown, options, safe.page);
      const localOptions = innerOptions(options, inner);
      const query = {
        items: shown,
        state: paged ? paged.input.state : innerStateFor(inner, safe.inner, items, localOptions),
        options: localOptions,
        ...(localPointer ? { pointer: localPointer } : {}),
        ...(localHidden?.length ? { hidden: localHidden } : {}),
      };
      const ids = inner.shownChildren?.({ ...query, ...(body ? { container: body } : {}) });
      if (!body) return ids ?? shown.map(({ id }) => id);
      const result =
        paged?.result ?? (ids === undefined && inner.layout({ ...query, container: body }));
      return result
        ? (ids ?? shown.map(({ id }) => id)).filter((id) => result.placements.has(id))
        : ids;
    },

    layout: compose,

    ...fwd,
    ...(cells
      ? { [GRID_CELLS]: (input) => (input.options.mode === 'flowed' ? undefined : cells(input)) }
      : {}),

    reduce(state, event, context) {
      if (isOwn(event.affordanceId)) {
        if (event.kind !== 'click') return state;
        const to = Number(event.affordanceId.slice(PAGE_PREFIX.length));
        return Number.isInteger(to) ? withPage(state, to) : state;
      }
      return fwd.reduce ? fwd.reduce(state, event, context) : state;
    },

    command(state, cmd: StrategyCommand, context) {
      const { size, dy } = areaOf(context.container, context.options);
      const { pointer, hidden } = context;
      const { pages, shown } = paginate(
        inner,
        context.items,
        size,
        state,
        context.options,
        undefined,
        pointer && { x: pointer.x, y: pointer.y - dy },
        hidden,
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
        const placement = ctx.store.truth.getNode(item.id as NodeId)?.membership?.placement;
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
            const localOptions = innerOptions(options, inner);
            const ok =
              inner.canAccept?.call(
                inner,
                onPage,
                localOptions,
                context && {
                  ...(context.state
                    ? { state: innerStateFor(inner, context.state.inner, items, localOptions) }
                    : {}),
                  ...(context?.sourceId !== undefined ? { sourceId: context.sourceId } : {}),
                  ...(context?.reorder !== undefined ? { reorder: context.reorder } : {}),
                },
              ) ?? true;
            if (!ok) trace('layout', `page: page ${context?.state?.page ?? 0} is full`);
            return ok;
          },
        }
      : {}),

    ...(inner.cellAt
      ? {
          cellAt({
            items,
            container,
            options,
            point,
            sourceId,
            insertItem,
            state,
            pointer,
            hidden,
            ...context
          }) {
            const cfg = options as PageConfig;
            const bar = pageBarHeight(cfg, container.h);
            const dy = cfg.barSide === 'top' ? bar : 0;
            const h = container.h - bar;
            const y = point.y - dy;
            if (h < container.h && (y < 0 || (dy === 0 && y >= h && y < container.h)))
              return undefined;
            if (cfg.mode === 'flowed') return null;
            const size = { w: container.w, h };
            const shown = shownWithSource(items, cfg, state?.page, undefined);
            const incumbent = items.find((item) => item.id === sourceId);
            if (incumbent && !shown.includes(incumbent)) return undefined;
            const localOptions = innerOptions(options, inner);
            return inner.cellAt?.call(inner, {
              ...context,
              items: shown,
              ...(hidden?.length
                ? { hidden: pageHidden(hidden, items, shown, options, state?.page ?? 0) }
                : {}),
              container: size,
              options: localOptions,
              point: { x: point.x, y },
              ...(sourceId !== undefined ? { sourceId } : {}),
              ...(insertItem ? { insertItem } : {}),
              ...(pointer ? { pointer: { x: pointer.x, y: pointer.y - dy } } : {}),
              state: innerStateFor(inner, state?.inner, items, localOptions),
            });
          },
        }
      : {}),

    navigate(input) {
      if (!inner.navigate) return undefined;
      const { items, options, container, pointer, state, hidden, from: id, ...rest } = input;
      const from = items.find((item) => item.id === id);
      if (!from) return undefined;
      const cfg = options as PageConfig;
      const size = container && areaOf(container, cfg).size;
      const localPointer =
        pointer && container ? carryPoint(pointer, inward(pageFrame(cfg, container))) : pointer;
      const pageState = state ?? initialState(items, options);
      let onPage: LayoutItem[] | undefined;
      const localOptions = innerOptions(options, inner);
      let localState: TInner;
      const page = assignedPage(from);
      if (cfg.mode === 'flowed') {
        if (!size) return undefined;
        const { pages, input: shownInput } = paginate(
          inner,
          items,
          size,
          pageState,
          options,
          undefined,
          localPointer,
          hidden,
        );
        onPage = pages.find((page) => page.includes(from));
        localState = shownInput.state;
      } else {
        onPage = items.filter((item) => assignedPage(item) === page);
        localState = innerStateFor(inner, pageState.inner, items, localOptions);
      }
      if (!onPage) return undefined;
      const localHidden =
        hidden &&
        (cfg.mode === 'flowed'
          ? flowedHidden(hidden, items, onPage)
          : innerHidden(hidden, items, onPage, (item) => assignedPage(item) === page));
      return inner.navigate({
        ...rest,
        from: id,
        ...(localHidden?.length ? { hidden: localHidden } : {}),
        items: onPage,
        options: localOptions,
        ...(size ? { container: size } : {}),
        ...(localPointer ? { pointer: localPointer } : {}),
        state: localState,
      });
    },
  };
  return Object.assign(strategy, { [PAGE_INNER]: inner });
}
