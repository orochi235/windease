import type { AcceptsConfig } from '../container-config.js';
import type { NodeId } from '../node.js';
import type { Store } from '../store/index.js';
import { isTraceEnabled } from '../trace.js';
import { traceReject } from './reject-trace.js';

const allowedKinds = new WeakMap<readonly string[], ReadonlySet<string>>();

function permitsKind(kinds: readonly string[], kind: string): boolean {
  let allowed = allowedKinds.get(kinds);
  if (!allowed) {
    allowed = new Set(kinds);
    allowedKinds.set(kinds, allowed);
  }
  return allowed.has(kind);
}

/** What {@link acceptsConfigAdmits} judges one drop by. */
export interface AcceptsConfigInput {
  traced: Set<string> | undefined;
  store: Store;
  targetId: NodeId;
  draggingId: NodeId;
  /** The target's `container.config.accepts`, unvalidated. */
  accepts: unknown;
  /** The source already sits in the target, so the drop adds no child. */
  withinParent: boolean;
  /** How many children the target would hold, built only if `max` asks. */
  prospectiveCount: () => number;
  tear: boolean;
}

/** Whether the target's `config.accepts` admits this drop. `max` counts the
 *  same list `canAccept` sees, so a drop that wraps a child adds nothing. */
export function acceptsConfigAdmits({
  traced,
  store,
  targetId,
  draggingId,
  accepts,
  withinParent,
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
    const kind = store.getNodeTruth(draggingId)?.kind;
    if (kind === undefined || !permitsKind(kinds, kind)) {
      if (isTraceEnabled('dnd'))
        traceReject(
          traced,
          targetId,
          `accepts.kinds [${kinds.join(', ')}] has no '${kind ?? '(none)'}' for ${draggingId}`,
        );
      return false;
    }
  }
  if (typeof max === 'number' && !withinParent) {
    const count = prospectiveCount();
    if (count > max) {
      traceReject(traced, targetId, `accepts.max: ${count} > ${max}`);
      return false;
    }
  }
  return true;
}
