import { readCount } from '../layout/capacity.js';
import { activeCaps } from '../layout/grid/dims.js';
import type { NodeHints, NodeId } from '../node.js';
import { isRecord, strategyOptions } from '../same-config.js';
import type { SplitSpacing } from '../split-fit.js';
import type { SplitStrict } from '../split-types.js';
import type { Store } from '../store/index.js';
import { trace } from '../trace.js';

/** Strip config for the requested split axis.
 *  `fill` defaults on: strip's own default is off, which sizes hintless
 *  children to zero — right for a toolbar, wrong for a split pane. */
export function stripConfig(
  axis: 'x' | 'y',
  extra?: Record<string, unknown>,
): Record<string, unknown> {
  return { fill: true, ...extra, axis };
}

export const strictHints = (strict: SplitStrict | undefined): NodeHints | undefined =>
  strict?.minSize ? { minSize: { ...strict.minSize } } : undefined;

/** Grid config with the caller's config merged over it; `cols` omitted when unset. */
export function gridConfig(
  cols: number | undefined,
  extra?: Record<string, unknown>,
): Record<string, unknown> {
  if (cols === undefined) return { ...extra };
  if (extra && Object.hasOwn(extra, 'cols') && !Object.is(extra.cols, cols))
    trace('store', `split: config.cols ${extra.cols} overrides cols ${cols}`);
  return { cols, ...extra };
}

/** A cap this split gives a grid supersedes a carried cap that the merged grid would read against it.
 *  One an explicit dimension overrides conflicts with nothing, so it stays. */
export function reconfiguredGridPatch(
  config: Record<string, unknown>,
  before: unknown,
): Record<string, unknown> {
  if (!isRecord(before)) return config;
  const merged = { ...before, ...config };
  const active = activeCaps(merged);
  if (readCount(merged.maxItems) === undefined) return config;
  if (readCount(config.maxItems) !== undefined) {
    const superseded = active.filter((key) => !Object.hasOwn(config, key));
    return { ...Object.fromEntries(superseded.map((key) => [key, undefined])), ...config };
  }
  return active.some((key) => Object.hasOwn(config, key))
    ? { maxItems: undefined, ...config }
    : config;
}

export function spacingOf(config: { gap?: unknown; padding?: unknown } | undefined): SplitSpacing {
  const finite = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : 0);
  return { gap: finite(config?.gap), padding: Math.max(0, finite(config?.padding)) };
}

export function actualAxis(config: Record<string, unknown>): 'x' | 'y' {
  return config.axis === undefined || config.axis === 'x' ? 'x' : 'y';
}

export const optionsOf = (store: Store, parentId: NodeId): Record<string, unknown> =>
  strategyOptions(store.truth.getNode(parentId)?.container?.config);
