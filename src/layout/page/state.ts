import type { Affordance, LayoutItem, LayoutStrategy, Rect, Size } from '../../layout-types.js';
import { trace } from '../../trace.js';
import type { LayoutInput } from '../forward.js';
import {
  areaOf,
  barSize,
  innerOptions,
  type PageAffordanceMeta,
  type PageConfig,
  type PageState,
} from './config.js';
import { paginate } from './paginate.js';

/** Affordance id prefix, so dispatch can route without knowing the inner strategy. */
export const PAGE_PREFIX = 'page:';

export const isOwn = (affordanceId: string) => affordanceId.startsWith(PAGE_PREFIX);

export function initialPageState<TInner>(
  inner: LayoutStrategy<TInner, string, unknown>,
  items: LayoutItem[],
  options: Record<string, unknown>,
): PageState<TInner> {
  return {
    page: 0,
    inner: inner.initialState?.(items, innerOptions(options, inner)) as TInner,
  };
}

/** What `pageStrategy(inner)` hands `inner` for the page it shows. @internal */
export function shownPageInput<TInner>(
  inner: LayoutStrategy<TInner, string, unknown>,
  { items, container, options, state, hidden }: LayoutInput<PageState<TInner> | undefined>,
): LayoutInput<TInner> {
  return paginate(
    inner,
    items,
    areaOf(container, options).size,
    state ?? initialPageState(inner, items, options),
    options,
    undefined,
    undefined,
    hidden,
  ).input;
}

export function switchers(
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
      const depth =
        affordance.paintDepth ??
        (affordance.kind === 'click' ? affordance.rect.z : Math.max(1, affordance.rect.z));
      z = Math.max(z, Math.ceil(depth) + 1);
    }
  }
  return Array.from({ length: count }, (_, page) => {
    const meta: PageAffordanceMeta = { page, count, current: page === shown };
    return {
      id: `${PAGE_PREFIX}${page}`,
      kind: 'click',
      rect: { x: page * w, y, z, w, h: bar },
      label: 'show',
      action: 'show-page',
      name: `Page ${page + 1} of ${count}`,
      ...(meta.current ? { current: 'page' as const } : {}),
      meta,
    };
  });
}

export function withPage<TInner>(state: PageState<TInner>, page: number): PageState<TInner> {
  if (page === state.page) return state;
  trace('layout', `page: ${state.page} → ${page}`);
  return { ...state, page };
}
