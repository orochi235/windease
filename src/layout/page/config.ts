import type { LayoutStrategy, Size } from '../../layout-types.js';
import { trace } from '../../trace.js';
import type { FrameSpec } from '../frame-fields.js';
import { forwardDropConfig, innerConfig, wrappedStrategy } from '../inner-config.js';

/** Where a child's page comes from: its own `placement.page`, or the order
 *  children fill pages in. */
export type PageMode = 'assigned' | 'flowed';

export const PAGE_MODES: readonly PageMode[] = ['assigned', 'flowed'];

export const BAR_SIDES = ['top', 'bottom'] as const;

export interface PageConfig {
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

/** Kept on the strategy itself, so a copy made by spreading one still pages. */
export const PAGE_INNER = Symbol('pageInner');

/** Whether this registered strategy owns page assignment for its arrivals. */
export function isPageStrategy(strategy: object | undefined): boolean {
  return strategy !== undefined && pageInnerStrategy(strategy) !== undefined;
}

/** @internal The inner option bag of a pager belongs to this strategy. */
export function pageInnerStrategy(strategy: object): object | undefined {
  return (strategy as { [PAGE_INNER]?: object })[PAGE_INNER];
}

/** @internal The strategy one layer inside a pager or any other built-in wrapper. */
export function innerLayer(strategy: object): object | undefined {
  return pageInnerStrategy(strategy) ?? wrappedStrategy(strategy)?.inner;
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
  const page = pageInnerStrategy(strategy);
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
  const outer = (options ?? {}) as Record<string, unknown>;
  const inner = forwardDropConfig(outer, innerConfig(outer, false));
  return strategy
    ? pageOptions(inner, strategy, (options as PageConfig | undefined)?.mode === 'flowed')
    : inner;
};

export function barSize(cfg: PageConfig): number {
  const bar = cfg.bar;
  return typeof bar === 'number' && Number.isFinite(bar) && bar > 0 ? bar : 0;
}

export function pageBarHeight(cfg: PageConfig, height: number): number {
  return Math.min(barSize(cfg), height);
}

/** The pager's frame around its inner strategy: the bar is a margin above or below. */
export function pageFrame(cfg: PageConfig, container: Size): FrameSpec {
  const { size, dy } = areaOf(container, cfg);
  return { inner: size, top: dy, bottom: container.h - size.h - dy };
}

/** The area `inner` lays out in, and how far down it starts. @internal */
export function areaOf(container: Size, cfg: PageConfig): { size: Size; dy: number } {
  const bar = pageBarHeight(cfg, container.h);
  return {
    size: { w: container.w, h: container.h - bar },
    dy: cfg.barSide === 'top' ? bar : 0,
  };
}
