export interface RectYBounds {
  top: number;
  bottom: number;
}
export interface RectXBounds {
  left: number;
  right: number;
}

/**
 * Compute a 0-based insertion index based on which child midpoint the cursor
 * has passed along the main axis. The returned value is in [0, rects.length].
 *
 * Each rectangle needs `top` and `bottom` for `axis: 'y'`, or `left` and
 * `right` for `axis: 'x'`.
 */
export function insertionIndexByMidpoint(
  rects: ReadonlyArray<RectYBounds | RectXBounds>,
  cursorMain: number,
  axis: 'x' | 'y',
): number {
  if (rects.length === 0) return 0;
  for (let i = 0; i < rects.length; i++) {
    const r = rects[i]!;
    const mid =
      axis === 'y'
        ? ((r as RectYBounds).top + (r as RectYBounds).bottom) / 2
        : ((r as RectXBounds).left + (r as RectXBounds).right) / 2;
    if (cursorMain < mid) return i;
  }
  return rects.length;
}

export function childElementsForContainer(container: Element): { id: string; element: Element }[] {
  const out: { id: string; element: Element }[] = [];
  const kids = container.querySelectorAll('[data-node]');
  const containerId = container.getAttribute('data-node-container');
  for (const element of Array.from(kids)) {
    // Windease can split its direct chrome children across DOM layers.
    const parent = element.parentElement;
    if (
      parent !== container &&
      (containerId === null || parent?.getAttribute('data-node-container') !== containerId)
    )
      continue;
    const id = element.getAttribute('data-node');
    if (!id) continue;
    out.push({ id, element });
  }
  return out;
}

/**
 * DOMRects (in viewport coords) for each direct child carrying a
 * `data-node` attribute, in DOM order.
 */
export function childRectsForContainer(container: Element): { id: string; rect: DOMRect }[] {
  return childElementsForContainer(container).map(({ id, element }) => ({
    id,
    rect: element.getBoundingClientRect(),
  }));
}

/**
 * Which axis a row of measured children runs along, for a container whose
 * arrangement is CSS's rather than a strategy's and so declares no `axis`.
 * Compares the first two children: a wrapping grid reads as `'x'`, which is
 * what its first row does.
 */
export function axisFromRects(rects: readonly { rect: Pick<DOMRect, 'x' | 'y'> }[]): 'x' | 'y' {
  const a = rects[0]?.rect;
  const b = rects[1]?.rect;
  if (!a || !b) return 'y';
  return Math.abs(b.x - a.x) > Math.abs(b.y - a.y) ? 'x' : 'y';
}
