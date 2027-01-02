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
  rects: readonly RectYBounds[],
  cursorMain: number,
  axis: 'y',
): number;
export function insertionIndexByMidpoint(
  rects: readonly RectXBounds[],
  cursorMain: number,
  axis: 'x',
): number;
export function insertionIndexByMidpoint(
  rects: readonly (RectXBounds & RectYBounds)[],
  cursorMain: number,
  axis: 'x' | 'y',
): number;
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

/** Match direct children, including chrome split across layers in the same root. */
export function directChildMatcher(container: Element): (element: Element) => boolean {
  const containerId = container.getAttribute('data-node-container');
  const scope = container.closest('[data-node-container-root]');
  return (element) => {
    const parent = element.parentElement;
    return (
      parent === container ||
      (containerId !== null &&
        parent?.getAttribute('data-node-container') === containerId &&
        parent.closest('[data-node-container-root]') === scope)
    );
  };
}

export function childElementsForContainer(container: Element): { id: string; element: Element }[] {
  const out: { id: string; element: Element }[] = [];
  const kids = container.querySelectorAll('[data-node]');
  const isDirectChild = directChildMatcher(container);
  for (const element of Array.from(kids)) {
    if (!isDirectChild(element)) continue;
    const id = element.getAttribute('data-node');
    if (id === null) continue;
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
 * Prefer the inline axis when adjacent children share a measured line.
 */
type AxisRect = Pick<DOMRect, 'x' | 'y'> &
  Partial<Pick<DOMRect, 'width' | 'height'>> & {
    w?: number;
    h?: number;
  };

export function axisFromRects(
  rects: readonly { rect: AxisRect }[],
  inline: 'x' | 'y' = 'x',
  blockFlow = false,
): 'x' | 'y' {
  const across = inline === 'x' ? 'y' : 'x';
  const extent = inline === 'x' ? 'w' : 'h';
  const crossExtent = across === 'x' ? 'w' : 'h';
  const length = extent === 'w' ? 'width' : 'height';
  const crossLength = crossExtent === 'w' ? 'width' : 'height';
  let first: AxisRect | undefined;
  let second: AxisRect | undefined;
  let previous: AxisRect | undefined;
  let firstOrigin: AxisRect | undefined;
  let secondOrigin: AxisRect | undefined;
  for (const { rect: b } of rects) {
    const bm = b[extent] ?? b[length];
    const bc = b[crossExtent] ?? b[crossLength];
    if ((bm !== undefined && bm <= 0) || (bc !== undefined && bc <= 0)) continue;
    if (!firstOrigin) firstOrigin = b;
    else secondOrigin ??= b;
    if (bm === undefined || bc === undefined) continue;
    const a = previous;
    previous = b;
    if (!a) {
      first = b;
      continue;
    }
    second ??= b;
    const am = a[extent] ?? a[length] ?? 0;
    const ac = a[crossExtent] ?? a[crossLength] ?? 0;
    const crossOverlap = Math.min(a[across] + ac, b[across] + bc) - Math.max(a[across], b[across]);
    if (crossOverlap <= 0) continue;
    const inlineOverlap = Math.min(a[inline] + am, b[inline] + bm) - Math.max(a[inline], b[inline]);
    if (inlineOverlap <= 0 || inlineOverlap / Math.min(am, bm) < crossOverlap / Math.min(ac, bc))
      return inline;
  }
  if (blockFlow) return across;
  const a = second ? first : firstOrigin;
  const b = second ?? secondOrigin;
  if (!a || !b) return 'y';
  const aw = a.w ?? a.width ?? 0;
  const ah = a.h ?? a.height ?? 0;
  const bw = b.w ?? b.width ?? 0;
  const bh = b.h ?? b.height ?? 0;
  if (aw > 0 && ah > 0 && bw > 0 && bh > 0) {
    const overlapX = Math.max(a.x, b.x) < Math.min(a.x + aw, b.x + bw);
    const overlapY = Math.max(a.y, b.y) < Math.min(a.y + ah, b.y + bh);
    if (overlapX !== overlapY) return overlapY ? 'x' : 'y';
  }
  return Math.abs(b.x - a.x) > Math.abs(b.y - a.y) ? 'x' : 'y';
}
