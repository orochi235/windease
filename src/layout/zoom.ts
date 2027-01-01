import type { HiddenItem, LayoutItem, LayoutResult, Rect, Size } from '../layout-types.js';
import { trace } from '../trace.js';

/** The open child `zoom` names, when it names one of `items`. */
export function zoomedOf(items: LayoutItem[], zoom: unknown): LayoutItem | undefined {
  if (typeof zoom !== 'string') return undefined;
  const hit = items.find((it) => it.id === zoom);
  if (!hit) trace('layout', `zoom: ${zoom} is not a visible child; laying out unzoomed`);
  if (hit?.collapse !== undefined) {
    trace('layout', `zoom: ${zoom} is collapsed; laying out unzoomed`);
    return undefined;
  }
  return hit;
}

/** Transfer zoom only when the outgoing slot belongs to a visible, open child. */
export function renamedZoom(
  items: LayoutItem[],
  options: Record<string, unknown>,
  from: string,
  to: string,
  hidden: HiddenItem[] | undefined,
): { zoom?: string } {
  if (options.zoom !== from || hidden?.some(({ id }) => id === from)) return {};
  const outgoing = items.find(({ id }) => id === from);
  return outgoing && outgoing.collapse === undefined ? { zoom: to } : {};
}

/** Center an empty padded axis when there is no room for both insets. */
export function fittedInset(inset: number, extent: number): number {
  return Math.min(inset, extent / 2);
}

/** `zoomed` over `inset`, every other item withheld. Shared by strip and stack. */
export function zoomLayout(
  items: LayoutItem[],
  zoomed: LayoutItem,
  container: Size,
  inset: number,
  decorate: (rect: Rect) => Rect = (rect) => rect,
): LayoutResult<string> {
  const x = fittedInset(inset, container.w);
  const y = fittedInset(inset, container.h);
  const placements = new Map<string, Rect>([
    [
      zoomed.id,
      decorate({
        x,
        y,
        z: 0,
        w: Math.max(0, container.w - 2 * x),
        h: Math.max(0, container.h - 2 * y),
      }),
    ],
  ]);
  const result: LayoutResult<string> = { placements, affordances: [] };
  const unplaced = items.filter((it) => it !== zoomed).map((it) => it.id);
  if (unplaced.length > 0) {
    result.unplaced = unplaced;
    result.withheld = new Set(unplaced);
  }
  trace('layout', `zoom: ${zoomed.id} fills, ${unplaced.length} withheld`);
  return result;
}
