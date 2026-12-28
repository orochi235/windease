import type {
  HiddenItem,
  LayoutItem,
  LayoutPreview,
  LayoutResult,
  LayoutStrategy,
  Size,
} from '../../layout-types.js';
import { trace } from '../../trace.js';
import { readCount } from '../capacity.js';
import { isPlainObject } from '../config-check.js';
import { innerHidden, type LayoutInput } from '../forward.js';
import { innerConfig, wrappedStrategy } from '../inner-config.js';
import { type PackRule, packRuleOf } from '../pack.js';
import { placementOf } from '../placement-of.js';
import { innerOptions, type PageConfig, type PageState } from './config.js';

export function assignedPage(item: LayoutItem): number {
  const page = placementOf(item).page;
  if (page === undefined) return 0;
  if (typeof page === 'number' && Number.isInteger(page) && page >= 0) return page;
  trace('layout', `page: ${item.id} has page ${JSON.stringify(page)}, shown on page 0`);
  return 0;
}

interface Paged<TInner> {
  /** Each page's items, in item order. */
  pages: LayoutItem[][];
  /** The page shown: the stored page, clamped to the pages there are. */
  shown: number;
  /** What `inner` is handed for the shown page, before any preview. */
  input: LayoutInput<TInner>;
  /** `inner`'s result for the shown page. */
  result: LayoutResult<string>;
  /** The trial that settled each page, under `mode: 'flowed'`. */
  trials?: (LayoutResult<string> | undefined)[];
}

export function clampPage(page: number, count: number): number {
  const p = Number.isInteger(page) ? page : 0;
  return Math.max(0, Math.min(p, count - 1));
}

export function assignedPageCount(
  items: readonly LayoutItem[],
  cfg: PageConfig,
  incumbent?: LayoutItem,
) {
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

/** Items sent to the inner strategy on an assigned page, without laying it out. */
export function assignedPageItems(
  items: LayoutItem[],
  options: Record<string, unknown>,
  state: unknown,
): LayoutItem[] {
  const shown = assignedArrivalPage(items, options, state);
  return shown === undefined ? items : items.filter((item) => assignedPage(item) === shown);
}

/** Each page's items under `mode: 'assigned'`, with no layout run. */
export function assignedPages(items: LayoutItem[], cfg: PageConfig): LayoutItem[][] {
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
export function shownWithSource(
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

export function flowedHidden(hidden: HiddenItem[], items: LayoutItem[], shown: LayoutItem[]) {
  const ids = new Set(shown.map(({ id }) => id));
  return innerHidden(hidden, items, shown, ({ before }) => {
    const neighbor = items[before] ?? items[before - 1];
    return !neighbor || ids.has(neighbor.id);
  });
}

/** The packing rule of the strategy at the bottom of `strategy`'s wrappers. */
export function innermostPackRule(strategy: object): PackRule | undefined {
  let at: object | undefined = strategy;
  while (at) {
    const rule = packRuleOf(at);
    if (rule) return rule;
    at = wrappedStrategy(at)?.inner;
  }
  return undefined;
}

/** Resolve the rule before projecting any items. A function rule sees one
 *  projected list for the whole pagination, with a cursor into that list. */
function refusalRule(
  strategy: object,
  items: LayoutItem[],
  container: Size,
  options: Record<string, unknown>,
): (start: number) => number {
  let at = strategy;
  let opts = options;
  const project: ((items: LayoutItem[]) => LayoutItem[])[] = [];
  while (true) {
    const rule = packRuleOf(at);
    if (rule === 'own-size') return () => 0;
    if (rule) {
      if (!project.length) return (start) => rule(items, start, container, opts) ?? 2;
      const own = project.reduce((row, apply) => apply(row), items);
      const positions: number[] = [];
      let cursor = 0;
      for (const item of own) {
        while (items[cursor]?.id !== item.id) cursor++;
        positions.push(cursor++);
      }
      let first = 0;
      return (start) => {
        while (first < positions.length && positions[first]! < start) first++;
        const length = rule(own, first, container, opts);
        if (length === undefined) return 2;
        if (length === 0) return 0;
        return Math.max(2, positions[first + length - 1]! - start + 1);
      };
    }
    const wrapper = wrappedStrategy(at);
    if (!wrapper) return () => 2;
    const forward = wrapper.items;
    if (forward) {
      const outer = opts;
      project.push((row) => forward(row, outer));
    }
    if (wrapper.options === 'flat') opts = innerConfig(opts, true);
    at = wrapper.inner;
  }
}

/** Find a fitting prefix followed by a rejected prefix, or the end of the list.
 *  `afterRefusal` names the next length to try when the first item does not fit
 *  alone, which can skip lengths only where it is the shortest that fits. */
function flowedPageLength(
  remaining: number,
  fits: (length: number) => boolean,
  afterRefusal: () => number,
): number {
  let accepted = 0;
  let probe = 1;
  while (true) {
    if (fits(probe)) {
      accepted = probe;
    } else if (accepted !== 0) {
      let rejected = probe;
      while (rejected - accepted > 1) {
        const middle = accepted + Math.floor((rejected - accepted) / 2);
        if (fits(middle)) accepted = middle;
        else rejected = middle;
      }
      return accepted;
    }
    if (probe === remaining) return accepted;
    if (accepted === 0) {
      // Until one fits, refusals do not bound the next possible fit. Only a
      // packing rule can rule out a range of prefix lengths up front.
      probe = probe === 1 ? afterRefusal() : probe + 1;
      if (probe === 0) return 0;
    } else {
      probe = Math.min(remaining, probe * 2);
    }
  }
}

export function paginate<TInner>(
  inner: LayoutStrategy<TInner, string, unknown>,
  items: LayoutItem[],
  size: Size,
  state: PageState<TInner>,
  options: Record<string, unknown>,
  preview?: LayoutPreview,
  pointer?: { x: number; y: number },
  hidden?: HiddenItem[],
): Paged<TInner> {
  const cfg = options as PageConfig;
  const innerOpts = innerOptions(options, inner);
  if (cfg.mode === 'flowed') {
    const pages: LayoutItem[][] = [];
    const trials: (LayoutResult<string> | undefined)[] = [];
    let trial: LayoutResult<string> | undefined;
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
      const fitted = !result.unplaced?.length;
      if (fitted || prefix.length === 1) trial = result;
      return fitted;
    };
    let refuse: ReturnType<typeof refusalRule> | undefined;
    let start = 0;
    while (start < flowed.length) {
      const length = flowedPageLength(
        flowed.length - start,
        (count) => fits(flowed.slice(start, start + count)),
        () => {
          refuse ??= refusalRule(inner, flowed, size, innerOpts);
          return refuse(start);
        },
      );
      if (length === 0) {
        trace(
          'layout',
          `page: ${flowed[start]?.id} fits no page, given page ${pages.length} alone`,
        );
      }
      const end = start + Math.max(1, length);
      pages.push(flowed.slice(start, end));
      trials.push(trial);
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
            ...(preview.landed ? { landed: preview.landed } : {}),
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
    const result = inner.layout(flowPreview ? { ...flowInput, preview: flowPreview } : flowInput);
    if (preview && !preview.split) {
      // Flowed drops add to the ordered page sequence, including items that
      // need a singleton page. An inner refusal only describes that page.
      const laid = flowPreview && result.isPreview === false ? inner.layout(flowInput) : result;
      return { pages, shown, input: flowInput, result: { ...laid, isPreview: true }, trials };
    }
    return { pages, shown, input: flowInput, result, trials };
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
  const result = inner.layout(
    preview && localIndex >= 0
      ? { ...input, preview: { ...preview, insertIndex: localIndex } }
      : input,
  );
  if (reorder && localIndex < 0)
    return { pages, shown, input, result: { ...result, isPreview: true } };
  return { pages, shown, input, result };
}
