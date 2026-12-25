import { readCount } from '../layout/capacity.js';
import type { NodeHints, NodeId } from '../node.js';
import { isRecord, strategyOptions } from '../same-config.js';
import type { SplitSpacing } from '../split-fit.js';
import type { SplitStrict } from '../split-types.js';
import type { Store } from '../store/index.js';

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
  return cols === undefined ? { ...extra } : { cols, ...extra };
}

/** An explicit grid cap supersedes an incompatible cap carried by the root. */
export function reconfiguredGridPatch(
  config: Record<string, unknown>,
  before: unknown,
): Record<string, unknown> {
  if (!isRecord(before)) return config;
  if (readCount(config.maxItems) !== undefined) {
    return {
      ...('maxRows' in before ? { maxRows: undefined } : {}),
      ...('maxCols' in before ? { maxCols: undefined } : {}),
      ...config,
    };
  }
  if (
    'maxItems' in before &&
    (readCount(config.maxRows) !== undefined || readCount(config.maxCols) !== undefined)
  ) {
    return { maxItems: undefined, ...config };
  }
  return config;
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
