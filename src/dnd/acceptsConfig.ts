import type { AcceptsConfig } from '../container-config.js';
import type { NodeId } from '../node.js';
import { isTraceEnabled } from '../trace.js';
import { traceReject } from './reject-trace.js';

/** What {@link acceptsConfigAdmits} judges one drop by. */
export interface AcceptsConfigInput {
  traced: Set<string> | undefined;
  targetId: NodeId;
  draggingId: NodeId;
  /** The source's `node.kind` before the drop, whose landing can change it. */
  sourceKind: string | undefined;
  /** The target's `container.config.accepts`, unvalidated. */
  accepts: unknown;
  /** The source already sits in the target, so the drop adds no child. */
  withinParent: boolean;
  /** How many children the target held before the drop, read where `max` was set. */
  countBefore: number | undefined;
  /** How many children the target would hold, built only if `max` asks. */
  prospectiveCount: () => number;
  tear: boolean;
}

/** The cap a `config.accepts` value sets, if it sets one. */
export function acceptsMax(accepts: unknown): number | undefined {
  if (typeof accepts !== 'object' || accepts === null) return undefined;
  const { max } = accepts as Exclude<AcceptsConfig, false | 'tear'>;
  return typeof max === 'number' ? max : undefined;
}

/** Whether the target's `config.accepts` admits this drop. `max` counts the
 *  same list `canAccept` sees and refuses only growth, so a drop that wraps a
 *  child passes in a container already over it. */
export function acceptsConfigAdmits({
  traced,
  targetId,
  draggingId,
  sourceKind: kind,
  accepts,
  withinParent,
  countBefore,
  prospectiveCount,
  tear,
}: AcceptsConfigInput): boolean {
  if (accepts === undefined || accepts === null) return true;
  if (accepts === false) {
    traceReject(traced, targetId, `accepts: false`);
    return false;
  }
  if (accepts === 'tear') {
    if (!tear) traceReject(traced, targetId, `accepts: 'tear', not a tear`);
    return tear;
  }
  if (typeof accepts !== 'object') return true;
  const { kinds } = accepts as Exclude<AcceptsConfig, false | 'tear'>;
  if (Array.isArray(kinds)) {
    if (kind === undefined || !kinds.includes(kind)) {
      if (isTraceEnabled('dnd'))
        traceReject(
          traced,
          targetId,
          `accepts.kinds [${kinds.join(', ')}] has no '${kind ?? '(none)'}' for ${draggingId}`,
        );
      return false;
    }
  }
  const max = acceptsMax(accepts);
  if (max !== undefined && !withinParent) {
    const count = prospectiveCount();
    if (count > max && (countBefore === undefined || count > countBefore)) {
      traceReject(traced, targetId, `accepts.max: ${count} > ${max}`);
      return false;
    }
  }
  return true;
}
