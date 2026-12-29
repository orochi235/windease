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

/** A cap supplied by the split wins over a conflicting carried cap. When a dimension
 *  change alone activates a carried track cap, keep the previously effective maxItems.
 *  Track caps that the merged dimensions still override stay in the config. */
export function reconfiguredGridPatch(
  config: Record<string, unknown>,
  before: unknown,
): Record<string, unknown> {
  if (!isRecord(before)) return config;
  const merged = { ...before, ...config };
  const active = activeCaps(merged);
  if (readCount(merged.maxItems) === undefined) return config;
  const suppliedTracks = active.filter((key) => Object.hasOwn(config, key));
  if (readCount(config.maxItems) === undefined && suppliedTracks.length > 0) {
    return { maxItems: undefined, ...config };
  }
  const superseded = active.filter((key) => !Object.hasOwn(config, key));
  return { ...Object.fromEntries(superseded.map((key) => [key, undefined])), ...config };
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
