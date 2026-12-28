interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

const MARGIN = 40;
const STEP = 20;

/** Each match's box in `frame`'s own pixels, undoing the scale it is drawn at. */
export function boxesIn(frame: HTMLElement, selector: string): Box[] {
  const origin = frame.getBoundingClientRect();
  const scale = origin.width / frame.offsetWidth || 1;
  return [...frame.querySelectorAll(selector)].map((el) => {
    const r = el.getBoundingClientRect();
    return {
      x: (r.left - origin.left) / scale,
      y: (r.top - origin.top) / scale,
      w: r.width / scale,
      h: r.height / scale,
    };
  });
}

// Boxes measured through a scale can be a fraction of a pixel into their neighbor.
const overlaps = (a: Box, b: Box) =>
  a.x + a.w > b.x + 0.5 && b.x + b.w > a.x + 0.5 && a.y + a.h > b.y + 0.5 && b.y + b.h > a.y + 0.5;

/**
 * Where a pane of `size` opens inside `bounds`: the first spot clear of all of `avoid`, failing that
 * one clear of `controls`, which have to stay visible.
 */
export function openSpotFor(
  size: { w: number; h: number },
  bounds: { w: number; h: number },
  { avoid, controls }: { avoid: Box[]; controls: Box[] },
): { x: number; y: number } {
  const right = Math.max(0, bounds.w - size.w);
  const bottom = Math.max(0, bounds.h - size.h);
  const first = { x: Math.min(MARGIN, right), y: Math.min(MARGIN, bottom) };
  for (const taken of [avoid, controls]) {
    const clear = (x: number, y: number) => !taken.some((box) => overlaps({ x, y, ...size }, box));
    for (let y = first.y; y <= bottom; y += STEP) {
      for (let x = first.x; x <= right; x += STEP) {
        if (clear(x, y)) return { x, y };
      }
    }
    const xs = new Set([0, right]);
    const ys = new Set([0, bottom]);
    for (const box of taken) {
      for (const x of [box.x + box.w, box.x - size.w]) if (x >= 0 && x <= right) xs.add(x);
      for (const y of [box.y + box.h, box.y - size.h]) if (y >= 0 && y <= bottom) ys.add(y);
    }
    for (const y of ys) {
      for (const x of xs) if (clear(x, y)) return { x, y };
    }
  }
  return first;
}
