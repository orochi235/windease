import type { LayoutDropCell } from '../layout-types.js';

/** Whether two cell drops land a pane in the same place: every field a drop is planned from. */
export function sameCell(a: LayoutDropCell | undefined, b: LayoutDropCell | undefined): boolean {
  return (
    a === b ||
    (a !== undefined &&
      b !== undefined &&
      a.col === b.col &&
      a.row === b.row &&
      a.priority === b.priority &&
      a.before === b.before &&
      a.flowBefore === b.flowBefore)
  );
}
