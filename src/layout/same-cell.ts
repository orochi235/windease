import type { LayoutDropCell } from '../layout-types.js';

/** Whether two cell drops land a pane in the same place: every field a drop is planned from. */
export function sameCell(a: LayoutDropCell | undefined, b: LayoutDropCell | undefined): boolean {
  if (a === b) return true;
  if (a === undefined || b === undefined) return false;
  if (a.flowBefore !== undefined || b.flowBefore !== undefined)
    return a.flowBefore === b.flowBefore;
  return a.col === b.col && a.row === b.row && a.priority === b.priority && a.before === b.before;
}
