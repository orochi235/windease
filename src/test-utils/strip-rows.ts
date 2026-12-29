import type { LayoutItem } from '../layout-types.js';

/** A small seeded generator, so a failure names the row that broke. */
function random(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export type Row = {
  items: LayoutItem[];
  options: Record<string, unknown>;
  container: { w: number; h: number };
};

export function rowFor(seed: number): Row {
  const r = random(seed);
  const pick = <T>(xs: readonly T[]): T => xs[Math.floor(r() * xs.length)]!;
  const n = 2 + Math.floor(r() * 5);
  const items: LayoutItem[] = Array.from({ length: n }, (_, i) => {
    const kind = pick(['share', 'size', 'none'] as const);
    const min = r() < 0.5 ? Math.round(20 + r() * 120) : undefined;
    const max = r() < 0.3 ? Math.round((min ?? 0) + 40 + r() * 300) : undefined;
    const placement: Record<string, unknown> = {};
    if (kind === 'share') placement.share = { w: pick([0.125, 0.25, 0.5, 1, 2, 3, 4]) };
    if (kind === 'size') placement.size = { w: Math.round(40 + r() * 300) };
    if (r() < 0.1) placement.pinned = true;
    return {
      id: `p${i}`,
      ...(Object.keys(placement).length ? { placement } : {}),
      hints: {
        ...(min === undefined ? {} : { minSize: { w: min, h: 0 } }),
        ...(max === undefined ? {} : { maxSize: { w: max, h: 0 } }),
      },
      ...(r() < 0.1 ? { lock: { resize: true } } : {}),
    } as LayoutItem;
  });
  const options: Record<string, unknown> = {
    resizeMode: pick(['redistribute', 'neighbor']),
    justify: pick(['start', 'start', 'center', 'end', 'between']),
    overflowMode: pick(['squeeze', 'squeeze', 'scroll', 'unplaced', 'overlap']),
  };
  if (r() < 0.25) options.step = 8;
  if (r() < 0.3) options.gap = 4;
  return { items, options, container: { w: Math.round(300 + r() * 700), h: 400 } };
}
