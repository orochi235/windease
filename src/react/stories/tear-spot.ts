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
 * one clear of `controls`. If necessary, reduce the pane to make room for those controls.
 */
export function openSpotFor(
  size: { w: number; h: number },
  bounds: { w: number; h: number },
  { avoid, controls }: { avoid: Box[]; controls: Box[] },
  minimum: { w: number; h: number },
): Box | undefined {
  const right = Math.max(0, bounds.w - size.w);
  const bottom = Math.max(0, bounds.h - size.h);
  const first = { x: Math.min(MARGIN, right), y: Math.min(MARGIN, bottom) };
  for (const taken of [avoid, controls]) {
    const clear = (x: number, y: number) => !taken.some((box) => overlaps({ x, y, ...size }, box));
    for (let y = first.y; y <= bottom; y += STEP) {
      for (let x = first.x; x <= right; x += STEP) {
        if (clear(x, y)) return { x, y, ...size };
      }
    }
    const xs = new Set([0, right]);
    const ys = new Set([0, bottom]);
    for (const box of taken) {
      for (const x of [box.x + box.w, box.x - size.w]) if (x >= 0 && x <= right) xs.add(x);
      for (const y of [box.y + box.h, box.y - size.h]) if (y >= 0 && y <= bottom) ys.add(y);
    }
    for (const y of ys) {
      for (const x of xs) if (clear(x, y)) return { x, y, ...size };
    }
  }
  // A maximal empty rectangle ends at the studio boundary or at a control.
  const lefts = [0, ...controls.map((box) => box.x + box.w)];
  const rights = [bounds.w, ...controls.map((box) => box.x)];
  const tops = [0, ...controls.map((box) => box.y + box.h)];
  const bottoms = [bounds.h, ...controls.map((box) => box.y)];
  let best: Box | undefined;
  for (const x of lefts) {
    for (const edge of rights) {
      const w = Math.min(size.w, edge - x);
      if (w < minimum.w) continue;
      for (const y of tops) {
        for (const bottomEdge of bottoms) {
          const h = Math.min(size.h, bottomEdge - y);
          if (h < minimum.h || (best && w * h <= best.w * best.h)) continue;
          const box = { x, y, w, h };
          if (!controls.some((control) => overlaps(box, control))) best = box;
        }
      }
    }
  }
  return best;
}
