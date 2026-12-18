import type { ScreenPoint } from '../../space.js';
import { trace } from '../../trace.js';
import { type DropIntent, SKIP_SPLIT_PREVIEW } from '../dropIntent.js';
import type { DragState, DropCandidate } from './types.js';

function sameIntent(a: DropIntent | undefined, b: DropIntent | undefined): boolean {
  if (a === b) return true;
  if (!a || !b) return false;
  if (a.kind !== b.kind) return false;
  if (a.kind === 'reject') return true;
  if (a.kind === 'insert' && b.kind === 'insert') return a.index === b.index;
  if (a.kind === 'cell' && b.kind === 'cell') {
    return (
      a.cell.col === b.cell.col &&
      a.cell.row === b.cell.row &&
      a.cell.priority === b.cell.priority &&
      a.cell.before === b.cell.before &&
      a.cell.flowBefore === b.cell.flowBefore
    );
  }
  if (a.kind === 'stack' && b.kind === 'stack') return a.ontoId === b.ontoId;
  if (a.kind === 'split' && b.kind === 'split') {
    return (
      a.ontoId === b.ontoId &&
      a.edge === b.edge &&
      a.axis === b.axis &&
      a[SKIP_SPLIT_PREVIEW] === b[SKIP_SPLIT_PREVIEW]
    );
  }
  return false;
}

function sameHover(a: DragState['hover'], b: DragState['hover']): boolean {
  if (a === b) return true;
  if (!a || !b) return false;
  return a.accepted === b.accepted && sameCandidate(a, b);
}

export function sameCandidate(a: DropCandidate, b: DropCandidate): boolean {
  return (
    a.targetId === b.targetId &&
    a.insertIndex === b.insertIndex &&
    (a.insertOrder === b.insertOrder ||
      (a.insertOrder?.length === b.insertOrder?.length &&
        a.insertOrder?.every((id, i) => b.insertOrder?.[i] === id) === true)) &&
    a.tear === b.tear &&
    sameIntent(a.intent, b.intent)
  );
}

/** `active` with `hover` and `cursor` applied, or null when neither changed.
 *  The hover is copied down to its public fields, dropping a candidate's
 *  `asked`. */
export function withHover(
  active: DragState,
  hover: NonNullable<DragState['hover']> | null,
  cursor: ScreenPoint,
): DragState | null {
  const intent = hover?.intent;
  const next: DragState['hover'] = hover
    ? {
        targetId: hover.targetId,
        accepted: hover.accepted,
        ...(hover.insertIndex !== undefined ? { insertIndex: hover.insertIndex } : {}),
        ...(hover.insertOrder ? { insertOrder: [...hover.insertOrder] } : {}),
        ...(intent?.kind === 'cell'
          ? { intent: { ...intent, cell: { ...intent.cell } } }
          : intent && { intent: { ...intent } }),
        ...(hover.tear ? { tear: true as const } : {}),
      }
    : null;
  const cursorChanged = active.cursor.x !== cursor.x || active.cursor.y !== cursor.y;
  if (sameHover(active.hover, next) && !cursorChanged) return null;
  return { ...active, cursor: { ...cursor }, hover: next };
}

export function traceHover(
  previous: DragState['hover'],
  next: DragState['hover'],
  cursor: ScreenPoint,
): void {
  if (next) {
    const prevDesc = previous ? `${previous.targetId}` : 'none';
    trace(
      'dnd',
      `hover: ${prevDesc} → target=${next.targetId} accepted=${next.accepted} insertIndex=${next.insertIndex ?? '-'}${next.tear ? ' tear' : ''} cursor=(${cursor.x},${cursor.y})`,
    );
  } else if (previous) {
    trace(
      'dnd',
      `hover: ${previous.targetId} → none (cursor outside all targets, now (${cursor.x},${cursor.y}))`,
    );
  }
}
