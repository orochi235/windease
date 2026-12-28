import type { AcceptsConfig } from '../container-config.js';
import type { NodeId } from '../node.js';
import type { Store } from '../store/index.js';
import { isTraceEnabled } from '../trace.js';
import { traceReject } from './reject-trace.js';

/** What {@link acceptsConfigAdmits} judges one drop by. */
export interface AcceptsConfigInput {
  traced: Set<string> | undefined;
  store: Store;
  targetId: NodeId;
  draggingId: NodeId;
  /** The target's `container.config.accepts`, unvalidated. */
  accepts: unknown;
  /** How many children the target held before the drop. `max` refuses only a drop that adds one. */
  countBefore: number | undefined;
  /** How many children the target would hold, built only if `max` asks. */
  prospectiveCount: () => number;
  tear: boolean;
}

/** Whether the target's `config.accepts` admits this drop. `max` counts the
 *  same list `canAccept` sees, so a drop that wraps a child adds nothing, and one that leaves the
 *  target no fuller than it was passes even over the limit. */
export function acceptsConfigAdmits({
  traced,
  store,
  targetId,
  draggingId,
  accepts,
  countBefore = 0,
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
  const { kinds, max } = accepts as Exclude<AcceptsConfig, false | 'tear'>;
  if (Array.isArray(kinds)) {
    const kind = store.truth.getNode(draggingId)?.kind;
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
  if (typeof max === 'number') {
    const count = prospectiveCount();
    if (count > max && count > countBefore) {
      traceReject(traced, targetId, `accepts.max: ${count} > ${max}`);
      return false;
    }
  }
  return true;
}
