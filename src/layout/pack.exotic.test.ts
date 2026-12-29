import { describe, expect, it } from 'vitest';
import type { LayoutItem, LayoutResult, LayoutStrategy, Rect, Size } from '../layout-types.js';
import {
  dropped,
  EPS,
  malformedRects,
  outOfBounds,
  overlaps,
  runScenario,
  type Scenario,
} from '../nuts/invariants.js';
import { WIN31_ICONS } from '../nuts/overlap-scenarios/index.js';
import {
  ALL_PRESETS,
  ownStrategy,
  PACK_STRATEGIES,
  PACKERS,
  type PackerId,
  type PackStrategyId,
  packItemCount,
  packScenario,
} from '../nuts/pack-scenarios/index.js';
import type { Preset } from '../nuts/preset.js';
import { skylineStrategy } from './skyline.js';

const STRATEGIES: Record<PackStrategyId, LayoutStrategy<void, string>> = PACK_STRATEGIES;

it('counts mechanically declared root items and rejects non-packing strategy names', () => {
  const sample: Preset = {
    ...WIN31_ICONS,
    mechanics: { id: 'pack', strategy: 'column', children: [{ id: 'base' }] },
    data: { children: { pack: [{ id: 'extra' }] } },
  };
  expect(packItemCount(sample)).toBe(2);
  expect(() => ownStrategy(WIN31_ICONS)).toThrow(/not a pack strategy/);
});

it('keeps justified pallet rows within the bounded floor', () => {
  const pallets = preset('iso-20ft-eur-pallets');
  const { scenario, result } = run(pallets, 'justified');
  const floor = scenario.container.h;
  expect(extent(run(pallets, 'justified', plain).result.placements).bottom).toBeGreaterThan(floor);
  expect(extent(result.placements).bottom).toBeLessThanOrEqual(floor);
  expect(dropped(scenario.items, result)).toEqual([]);
});

const preset = (id: string): Preset => {
  const found = ALL_PRESETS.find((p) => p.id === id);
  if (!found) throw new Error(`no preset ${id}`);
  return found;
};

const sizeOf = (item: LayoutItem): Size | undefined => item.hints?.preferredSize;
const gapOf = (s: Scenario): number => (typeof s.options.gap === 'number' ? s.options.gap : 0);
const bounded = (s: Scenario): boolean => s.options.overflowMode === 'unplaced';

/** `s` packed in the order given, upright and unbounded, the setting the literature's bounds assume. */
const plain = (s: Scenario): Scenario => {
  const { sort: _s, rotate: _r, overflowMode: _o, ...options } = s.options;
  return { ...s, options };
};

function run(p: Preset, packer: PackStrategyId, patch?: (s: Scenario) => Scenario) {
  const base = packScenario(p, packer);
  const scenario = patch ? patch(base) : base;
  return { scenario, result: runScenario(STRATEGIES[packer], scenario) };
}

function extent(placements: Map<string, Rect>): { right: number; bottom: number; area: number } {
  let right = 0;
  let bottom = 0;
  let area = 0;
  for (const r of placements.values()) {
    right = Math.max(right, r.x + r.w);
    bottom = Math.max(bottom, r.y + r.h);
    area += r.w * r.h;
  }
  return { right, bottom, area };
}

/** Area placed over the placements' bounding box. */
function density(result: LayoutResult<string>): number {
  const { right, bottom, area } = extent(result.placements);
  return right > 0 && bottom > 0 ? area / (right * bottom) : 0;
}

/** `overlaps` from invariants, as a y-sorted sweep so thousands of rects stay cheap. */
function sweepOverlaps(placements: Map<string, Rect>, gap: number): string[] {
  const entries = [...placements.entries()]
    .filter(([, r]) => r.w > 0 && r.h > 0)
    .sort((a, b) => a[1].y - b[1].y);
  const found: string[] = [];
  for (let i = 0; i < entries.length; i++) {
    const [idA, a] = entries[i]!;
    for (let j = i + 1; j < entries.length; j++) {
      const [idB, b] = entries[j]!;
      if (a.y + a.h + gap <= b.y + EPS) break;
      if (a.z !== b.z) continue;
      const apart = a.x + a.w + gap <= b.x + EPS || b.x + b.w + gap <= a.x + EPS;
      if (!apart) found.push(`${idA}/${idB}`);
    }
  }
  return found;
}

const collisions = (placements: Map<string, Rect>, gap: number): string[] =>
  placements.size <= 1500 ? overlaps(placements, gap) : sweepOverlaps(placements, gap);

/** Ids grouped by row (shared `y`), rows top to bottom. */
function rows(result: LayoutResult<string>): string[][] {
  const byY = new Map<number, string[]>();
  for (const [id, r] of result.placements) byY.set(r.y, [...(byY.get(r.y) ?? []), id]);
  return [...byY.entries()].sort((a, b) => a[0] - b[0]).map(([, ids]) => ids);
}

describe.each(ALL_PRESETS.map((p) => [p.id, p] as const))('%s', (_id, p) => {
  describe.each(PACKERS)('%s', (packer) => {
    const { scenario, result } = run(p, packer);
    const gap = gapOf(scenario);
    const W = scenario.container.w;

    it('places every sized item once, sends the unsized to unplaced, and drops nothing', () => {
      expect(dropped(scenario.items, result)).toEqual([]);
      const unsized = scenario.items.filter((i) => !sizeOf(i)).map((i) => i.id);
      if (bounded(scenario)) {
        // A bin also sends what will not fit to unplaced, and places nothing outside itself.
        expect(result.unplaced ?? []).toEqual(expect.arrayContaining(unsized));
        expect(result.placements.size + (result.unplaced?.length ?? 0)).toBe(scenario.items.length);
        expect(outOfBounds(result.placements, scenario.container)).toEqual([]);
      } else {
        expect(result.unplaced ?? []).toEqual(unsized);
        expect(result.placements.size).toBe(scenario.items.length - unsized.length);
      }
      expect(malformedRects(result.placements)).toEqual([]);
    });

    it('keeps every pair at least the gap apart', () => {
      expect(collisions(result.placements, gap)).toEqual([]);
    });

    it('places every item at its own size, inside the width unless wider than it', () => {
      const wrong: string[] = [];
      for (const item of scenario.items) {
        const size = sizeOf(item);
        const rect = result.placements.get(item.id);
        if (!size || !rect) continue;
        const turned = result.channels?.get(item.id)?.rotation === 90;
        const [w, h] = turned ? [size.h, size.w] : [size.w, size.h];
        if (rect.w !== w || rect.h !== h) wrong.push(`${item.id} resized`);
        if (w > W ? rect.x !== 0 : rect.x + rect.w > W + EPS) wrong.push(`${item.id} at ${rect.x}`);
      }
      expect(wrong).toEqual([]);
      expect(
        outOfBounds(result.placements, {
          w: Number.POSITIVE_INFINITY,
          h: Number.POSITIVE_INFINITY,
        }),
      ).toEqual([]);
    });

    it('reports overflow as the far edges past the container, and nothing when none', () => {
      const { right, bottom } = extent(result.placements);
      const past = (edge: number, limit: number) => (edge > limit + EPS ? edge - limit : 0);
      const w = past(right, W);
      const h = past(bottom, scenario.container.h);
      if (w > 0 || h > 0) expect(result.overflow).toEqual({ w, h });
      else expect(result.overflow).toBeUndefined();
    });

    it('is deterministic', () => {
      expect(runScenario(STRATEGIES[packer], scenario)).toEqual(result);
    });
  });
});

describe('packing quality against the literature', () => {
  const allFit = (s: Scenario) => s.items.every((i) => (sizeOf(i)?.w ?? 0) <= s.container.w);

  // Coffman, Garey, Johnson & Tarjan (1980): next-fit decreasing height packs to
  // at most 2·A/W + h_max. A gap g is the same as packing (w+g)×(h+g) into W+g.
  describe.each(
    ALL_PRESETS.filter((p) => allFit(packScenario(p, 'shelf'))).map((p) => [p.id, p] as const),
  )('shelf sorted tallest first stays within the NFDH bound: %s', (_id, p) => {
    it('height + gap ≤ 2·A/(W+gap) + h_max + gap', () => {
      const { scenario, result } = run(p, 'shelf', (s) => ({
        ...plain(s),
        items: [...s.items].sort((a, b) => (sizeOf(b)?.h ?? 0) - (sizeOf(a)?.h ?? 0)),
      }));
      const g = gapOf(scenario);
      let area = 0;
      let hMax = 0;
      for (const r of result.placements.values()) {
        area += (r.w + g) * (r.h + g);
        hMax = Math.max(hMax, r.h);
      }
      const { bottom } = extent(result.placements);
      expect(bottom + g).toBeLessThanOrEqual(
        (2 * area) / (scenario.container.w + g) + hMax + g + EPS,
      );
    });
  });

  /** Column count and whether every item fits one column, the way columnStrategy derives both. */
  function columns(s: Scenario): { count: number; single: boolean } {
    const g = gapOf(s);
    const widths = s.items.map((i) => sizeOf(i)?.w).filter((w): w is number => w !== undefined);
    const cw =
      typeof s.options.columnWidth === 'number' ? s.options.columnWidth : Math.min(...widths);
    return {
      count: Math.max(1, Math.floor((s.container.w + g) / (cw + g))),
      single: widths.every((w) => w <= cw),
    };
  }

  // Graham (1966) list scheduling: greedy shortest-column finishes by Σ(h+g)/m + h_max.
  describe.each(
    ALL_PRESETS.filter((p) => columns(packScenario(p, 'column')).single).map(
      (p) => [p.id, p] as const,
    ),
  )('masonry with single-column items stays within Graham’s bound: %s', (_id, p) => {
    it('height ≤ Σ(h+gap)/columns + h_max', () => {
      const { scenario, result } = run(p, 'column', plain);
      const g = gapOf(scenario);
      let total = 0;
      let hMax = 0;
      for (const r of result.placements.values()) {
        total += r.h + g;
        hMax = Math.max(hMax, r.h);
      }
      const { bottom } = extent(result.placements);
      expect(bottom).toBeLessThanOrEqual(total / columns(scenario).count + hMax + EPS);
    });
  });

  it.each([
    'texturepacker-pow2-sheet',
    'kenney-sprite-sheet',
    'flat-pack-van-floor',
    'staircase-widths',
    'google-keep-notes',
    'ten-thousand-thumbnails',
  ])('skyline packs %s at least as densely as shelf', (id) => {
    expect(density(run(preset(id), 'skyline').result)).toBeGreaterThanOrEqual(
      density(run(preset(id), 'shelf').result),
    );
  });

  it('skyline leaves under 3% empty within the placed sprites’ bounds', () => {
    expect(density(run(preset('texturepacker-pow2-sheet'), 'skyline').result)).toBeGreaterThan(
      0.97,
    );
  });

  it('skyline packs stb’s atlas in rect_height_compare order: the strip, then widest among equal heights', () => {
    // Every other tile widened to 8×4, so only the width tiebreak orders the tiles.
    const { scenario, result } = run(preset('stb-strip-among-tiles'), 'skyline', (s) => ({
      ...s,
      items: s.items.map((item, i) =>
        item.hints?.preferredSize?.h === 4 && i % 2 === 0
          ? { ...item, hints: { ...item.hints, preferredSize: { w: 8, h: 4 } } }
          : item,
      ),
    }));
    const reading = [...result.placements.entries()]
      .sort(([, a], [, b]) => a.y - b.y || a.x - b.x)
      .map(([, r]) => r.w);
    const strip = scenario.container.w;
    const wide = reading.filter((w) => w === 8).length;
    expect(reading[0]).toBe(strip);
    expect(reading.slice(1, 1 + wide).every((w) => w === 8)).toBe(true);
    expect(reading.slice(1 + wide).every((w) => w === 4)).toBe(true);
    expect(result.unplaced).toBeUndefined();
  });

  it('shelf packs a feed shorter when the caller sorts it tallest first', () => {
    const p = preset('ascending-heights');
    const asGiven = extent(run(p, 'shelf').result.placements).bottom;
    const sorted = extent(
      run(p, 'shelf', (s) => ({ ...s, items: [...s.items].reverse() })).result.placements,
    ).bottom;
    expect(sorted).toBeLessThan(asGiven);
  });
});

describe('real layouts, packer by packer', () => {
  it.each(PACKERS)(
    '%s clamps the full-bleed Pinterest module to x 0, above nothing that came before',
    (packer) => {
      const { scenario, result } = run(preset('pinterest-home-feed'), packer);
      const ids = scenario.items.map((i) => i.id);
      const wideId = ids[9]!;
      const wide = result.placements.get(wideId)!;
      expect(wide.x).toBe(0);
      expect(result.overflow?.w).toBe(1200 - 1020);
      for (const id of ids.slice(0, 9)) {
        const r = result.placements.get(id)!;
        expect(r.y + r.h + 16).toBeLessThanOrEqual(wide.y);
      }
    },
  );

  it('masonry centers Pinterest’s four columns in the 28px they leave, and puts every pin after the full-bleed module below it', () => {
    const { scenario, result } = run(preset('pinterest-home-feed'), 'column');
    const ids = scenario.items.map((i) => i.id);
    const wide = result.placements.get(ids[9]!)!;
    const xs = new Set(ids.filter((_, i) => i !== 9).map((id) => result.placements.get(id)!.x));
    expect([...xs].sort((a, b) => a - b)).toEqual([14, 266, 518, 770]);
    expect(wide.x).toBe(0);
    for (const id of ids.slice(10))
      expect(result.placements.get(id)!.y).toBeGreaterThanOrEqual(wide.y + wide.h + 16);
  });

  it('masonry keeps Pinterest’s two columns centered in a 600px pane', () => {
    const { result } = run(preset('pinterest-home-feed'), 'column', (s) => ({
      ...s,
      container: { ...s.container, w: 600 },
    }));
    const xs = new Set([...result.placements.values()].filter((r) => r.w <= 236).map((r) => r.x));
    expect([...xs].sort((a, b) => a - b)).toEqual([56, 308]);
  });

  it('masonry uses three Unsplash columns on a wide screen and one at 600px', () => {
    const columns = (w: number) => {
      const { result } = run(preset('unsplash-three-column'), 'column', (s) => ({
        ...s,
        container: { ...s.container, w },
      }));
      return [...new Set([...result.placements.values()].map((r) => r.x))].sort((a, b) => a - b);
    };
    expect(columns(1296)).toEqual([0, 440, 880]);
    expect(columns(1500)).toEqual([0, 440, 880]);
    expect(columns(600)).toEqual([0]);
  });

  it.each(PACKERS)('%s gives every too-wide newspaper module its own row at x 0', (packer) => {
    const { scenario, result } = run(preset('newspaper-front-on-phone'), packer);
    const gap = gapOf(scenario);
    for (const [id, r] of result.placements) {
      if (r.w <= scenario.container.w) continue;
      expect(r.x).toBe(0);
      for (const [other, o] of result.placements) {
        if (other === id) continue;
        const sharesBand = o.y < r.y + r.h + gap && r.y < o.y + o.h + gap;
        expect(sharesBand, `${other} beside ${id}`).toBe(false);
      }
    }
    expect(result.overflow?.w).toBe(970 - 375);
  });

  it('justifies Flickr’s rows to the width, none past 400px, the widow row left at 320', () => {
    const { scenario, result } = run(preset('flickr-justified-rows'), 'justified');
    const byRow = rows(result);
    const rect = (id: string) => result.placements.get(id)!;
    expect(result.placements.size).toBe(40);
    for (const [r, ids] of byRow.entries()) {
      const first = rect(ids[0]!);
      const last = rect(ids.at(-1)!);
      expect(first.x).toBe(0);
      if (r < byRow.length - 1) {
        expect(last.x + last.w).toBeCloseTo(scenario.container.w, 6);
        expect(first.h).toBeLessThanOrEqual(400);
      } else {
        expect(first.h).toBe(320);
        expect(last.x + last.w).toBeLessThan(scenario.container.w);
      }
    }
    for (const item of scenario.items) {
      const r = rect(item.id);
      expect(r.w / r.h, item.id).toBeCloseTo(item.hints!.aspect!, 6);
    }
    expect(result.overflow?.w ?? 0).toBe(0);
  });

  it('brings Flickr’s rows nearer the 240px floor than breaking by deviation alone', () => {
    const shortfall = (result: LayoutResult<string>) =>
      rows(result)
        .slice(0, -1)
        .map((ids) => result.placements.get(ids[0]!)!.h)
        .reduce((sum, h) => sum + Math.max(0, 240 - h) ** 2, 0);
    const floored = run(preset('flickr-justified-rows'), 'justified').result;
    const unfloored = run(preset('flickr-justified-rows'), 'justified', (s) => {
      const { minRowHeight: _, ...options } = s.options;
      return { ...s, options };
    }).result;
    // These 40 photos admit no breaks with every row in 240–400, so the floor narrows the miss.
    expect(shortfall(floored)).toBeGreaterThan(0);
    expect(shortfall(floored)).toBeLessThan(shortfall(unfloored));
  });

  it('shelf, the fallback without justified rows, leaves Flickr’s rows ragged on the right', () => {
    const { scenario, result } = run(preset('flickr-justified-rows'), 'shelf');
    const byRow = rows(result);
    const last = (ids: string[]) => result.placements.get(ids.at(-1)!)!;
    const slack = byRow
      .slice(0, -1)
      .reduce((sum, ids) => sum + scenario.container.w - (last(ids).x + last(ids).w), 0);
    expect(slack).toBeGreaterThan(0);
  });

  it('gives the 12:1 Google Photos panorama a row of its own, scaled down to the width', () => {
    const { scenario, result } = run(preset('google-photos-panoramas'), 'justified');
    const panoId = scenario.items[20]!.id;
    const pano = result.placements.get(panoId)!;
    expect(pano.x).toBe(0);
    expect(pano.w).toBeCloseTo(1280, 6);
    expect(pano.h).toBeCloseTo(1280 / 12, 6);
    const byRow = rows(result);
    expect(byRow.find((ids) => ids.includes(panoId))).toEqual([panoId]);
    for (const ids of byRow.slice(0, -1)) {
      const r = result.placements.get(ids.at(-1)!)!;
      expect(r.x + r.w).toBeCloseTo(1280, 6);
    }
    expect(result.overflow?.w ?? 0).toBe(0);
  });

  it.each(PACKERS)('%s gives the 12:1 Google Photos panorama a row of its own at x 0', (packer) => {
    const { scenario, result } = run(preset('google-photos-panoramas'), packer);
    const pano = result.placements.get(scenario.items[20]!.id)!;
    expect(pano).toMatchObject({ x: 0, w: 2160 });
    for (const [id, o] of result.placements) {
      if (id === scenario.items[20]!.id) continue;
      expect(o.y + o.h + 4 <= pano.y || pano.y + pano.h + 4 <= o.y, id).toBe(true);
    }
    expect(result.overflow?.w).toBe(2160 - 1280);
  });

  const upright = (s: Scenario): Scenario => ({ ...s, options: { ...s.options, rotate: false } });

  it.each(PACKERS)(
    '%s, upright, loads 8 EUR pallets into a 20ft container and 20 ISO pallets into a 40ft one and leaves the rest on the dock',
    (packer) => {
      for (const [id, fit] of [
        ['iso-20ft-eur-pallets', 8],
        ['iso-40ft-industrial-pallets', 20],
      ] as const) {
        const { scenario, result } = run(preset(id), packer, upright);
        expect(result.placements.size, id).toBe(fit);
        expect(result.unplaced ?? [], id).toHaveLength(scenario.items.length - fit);
        expect(result.overflow, id).toBeUndefined();
      }
    },
  );

  it('skyline turning pallets loads all 11 EUR, a lengthwise row of 4 beside a turned row of 7, and all 22 ISO', () => {
    const eur = run(preset('iso-20ft-eur-pallets'), 'skyline').result;
    expect(eur.placements.size).toBe(11);
    expect(eur.unplaced).toBeUndefined();
    const turned = [...eur.channels!.values()].filter((c) => c.rotation === 90);
    expect(turned).toHaveLength(7);
    const iso = run(preset('iso-40ft-industrial-pallets'), 'skyline').result;
    expect(iso.placements.size).toBe(22);
    expect(iso.unplaced).toBeUndefined();
  });

  it('shelf and masonry gain at most one pallet by turning, where skyline gains three', () => {
    const loaded = (id: string, packer: PackerId) => run(preset(id), packer).result.placements.size;
    // Shelf turns only the ninth EUR pallet, into the 110cm left at the back; masonry turning every
    // pallet to keep its tallest column low would load 7 and 12, so it packs them upright.
    expect(loaded('iso-20ft-eur-pallets', 'shelf')).toBe(9);
    expect(loaded('iso-20ft-eur-pallets', 'column')).toBe(8);
    expect(loaded('iso-40ft-industrial-pallets', 'shelf')).toBe(20);
    expect(loaded('iso-40ft-industrial-pallets', 'column')).toBe(20);
  });

  it('skyline keeps the van’s flat-pack boxes upright, loading 7 of 14 where turning two loads 5', () => {
    const { result } = run(preset('flat-pack-van-floor'), 'skyline');
    expect(result.placements.size).toBe(7);
    expect([...result.channels!.values()]).toEqual(Array(7).fill({ rotation: 0 }));
  });

  const bin = (s: Scenario): Scenario => ({
    ...s,
    options: { ...s.options, rotate: true, overflowMode: 'unplaced' },
  });

  it.each(PACKERS)('%s loads no fewer boxes of any preset into a bin by turning them', (packer) => {
    const fewer = ALL_PRESETS.filter((p) => {
      const turned = run(p, packer, bin).result.placements.size;
      return turned < run(p, packer, (s) => upright(bin(s))).result.placements.size;
    });
    expect(fewer.map((p) => p.id)).toEqual([]);
  });

  it.each(PACKERS)('%s fits ten 76.8px Explorer tiles in a 768px row', (packer) => {
    const { scenario, result } = run(preset('explorer-icons-125pct'), packer);
    const first = scenario.items.slice(0, 10).map((i) => result.placements.get(i.id)!);
    expect(first.every((r) => r.y === 0)).toBe(true);
  });

  it('agrees across all three packers on a grid of identical icons', () => {
    const [shelf, skyline, column] = PACKERS.map(
      (k) => run(preset('identical-squares'), k).result.placements,
    );
    expect(skyline).toEqual(shelf);
    expect(column).toEqual(shelf);
    expect(rows({ placements: shelf!, affordances: [] })[0]).toHaveLength(14);
  });

  it.each(PACKERS)(
    '%s puts n per row when n·w + (n−1)·gap is the width, and n−1 at one pixel more',
    (packer) => {
      const perRow = (id: string) => rows(run(preset(id), packer).result).map((r) => r.length);
      expect(perRow('width-plus-gap-fits')).toEqual([4, 4, 4]);
      expect(perRow('width-plus-gap-one-over')).toEqual([3, 3, 3, 3]);
    },
  );

  it.each(PACKERS)('%s stacks full-width rows one per row with no width overflow', (packer) => {
    const { result } = run(preset('exact-container-width'), packer);
    expect(rows(result).every((r) => r.length === 1)).toBe(true);
    expect(result.overflow?.w ?? 0).toBe(0);
  });

  it.each(PACKERS)('%s sets the pitch by the gap when the gap dwarfs the items', (packer) => {
    const { result } = run(preset('gap-dominates'), packer);
    expect([...result.placements.values()].every((r) => r.x % 80 === 0 && r.y % 80 === 0)).toBe(
      true,
    );
    expect(rows(result)[0]).toHaveLength(5);
  });

  it.each(PACKERS)(
    '%s lays out the sized tiles the same with or without the not-yet-measured ones',
    (packer) => {
      const withPending = run(preset('masonry-images-loading'), packer).result;
      const settled = run(preset('masonry-images-loading'), packer, (s) => ({
        ...s,
        items: s.items.filter((i) => sizeOf(i)),
      })).result;
      expect(withPending.placements).toEqual(settled.placements);
      expect(withPending.unplaced).toHaveLength(10);
    },
  );

  it.each(PACKERS)('%s stands 300 one-pixel needles side by side', (packer) => {
    const { result } = run(preset('vertical-needles'), packer);
    expect(rows(result).map((r) => r.length)).toEqual([300, 100]);
  });

  it.each(PACKERS)(
    '%s gives every 10000px needle the left edge and never tucks a dot under one',
    (packer) => {
      const { scenario, result } = run(preset('horizontal-needles'), packer);
      const needles = scenario.items
        .filter((_, i) => i % 2 === 0)
        .map((i) => result.placements.get(i.id)!);
      expect(needles.every((r) => r.x === 0)).toBe(true);
      expect(result.overflow?.w).toBe(10000 - 800);
    },
  );

  it('masonry runs one column when the pane is narrower than a pin', () => {
    const { result } = run(preset('narrower-than-a-pin'), 'column');
    expect([...result.placements.values()].every((r) => r.x === 0)).toBe(true);
    expect(result.overflow?.w).toBe(36);
  });

  it.each(PACKERS)('%s packs 10,000 thumbnails inside a generous 2s budget', (packer) => {
    const scenario = packScenario(preset('ten-thousand-thumbnails'), packer);
    const start = performance.now();
    runScenario(STRATEGIES[packer], scenario);
    expect(performance.now() - start).toBeLessThan(2000);
  });

  it('skyline stacks every staircase item on the last, so each adds an outline segment', () => {
    const { scenario, result } = run(preset('staircase-widths'), 'skyline');
    let bottom = 0;
    let right = scenario.container.w + 1;
    for (const { id } of scenario.items) {
      const r = result.placements.get(id)!;
      expect([r.x, r.y], id).toEqual([0, bottom]);
      expect(r.x + r.w, id).toBeLessThan(right);
      bottom = r.y + r.h;
      right = r.x + r.w;
    }
  });

  it('skyline walks the staircase outline inside a 250ms budget', () => {
    const scenario = packScenario(preset('staircase-widths'), 'skyline');
    const start = performance.now();
    runScenario(skylineStrategy, scenario);
    expect(performance.now() - start).toBeLessThan(250);
  });
});

describe('glyph atlas order stability', () => {
  const atlas = preset('msdf-ascii-glyph-atlas');
  const k = 40;
  const bump =
    (dw: number, dh: number, index = k) =>
    (s: Scenario): Scenario => ({
      ...s,
      items: s.items.map((item, i) => {
        const size = sizeOf(item);
        return i === index && size
          ? { ...item, hints: { preferredSize: { w: size.w + dw, h: size.h + dh } } }
          : item;
      }),
    });
  const moved = (a: LayoutResult<string>, b: LayoutResult<string>, ids: string[]) =>
    ids.filter((id) => {
      const p = a.placements.get(id)!;
      const q = b.placements.get(id)!;
      return p.x !== q.x || p.y !== q.y;
    });

  it.each(PACKERS)('%s leaves every glyph before a 1px-taller one where it was', (packer) => {
    const before = run(atlas, packer);
    const after = run(atlas, packer, bump(0, 1));
    const ids = before.scenario.items.map((i) => i.id);
    expect(moved(before.result, after.result, ids.slice(0, k))).toEqual([]);
  });

  it('shelf moves no glyph sideways, and no row down more than 1px, when one glyph grows 1px taller', () => {
    const before = run(atlas, 'shelf').result;
    const after = run(atlas, 'shelf', bump(0, 1)).result;
    for (const [id, p] of before.placements) {
      const q = after.placements.get(id)!;
      expect(q.x).toBe(p.x);
      expect(q.y - p.y).toBeGreaterThanOrEqual(0);
      expect(q.y - p.y).toBeLessThanOrEqual(1);
    }
  });

  it('masonry re-columns the whole atlas, earlier glyphs included, when the narrowest glyph narrows 1px', () => {
    const before = run(atlas, 'column');
    const widths = before.scenario.items.map((i) => sizeOf(i)!.w);
    const narrowest = widths.lastIndexOf(Math.min(...widths));
    const after = run(atlas, 'column', bump(-1, 0, narrowest));
    const ids = before.scenario.items.map((i) => i.id);
    // The default column width is the narrowest item's, so this is by design — not a bug.
    expect(moved(before.result, after.result, ids.slice(0, narrowest)).length).toBeGreaterThan(0);
  });

  it('masonry spends half the CJK atlas on 1px overhangs until the column width is set to the widest glyph', () => {
    const p = preset('troika-cjk-glyph-atlas');
    expect(density(run(p, 'column').result)).toBeLessThan(0.6);
    const fixed = run(p, 'column', (s) => ({ ...s, options: { ...s.options, columnWidth: 35 } }));
    expect(density(fixed.result)).toBeGreaterThan(0.85);
  });
});

describe('float drift at the width boundary', () => {
  /** Widths/gaps where n equal items fill the width exactly, and the packer wrapped the last one. */
  function wrapsAnExactRow(packer: PackerId): string[] {
    const bad: string[] = [];
    for (const W of [100, 375, 1000, 1366]) {
      for (const gap of [0, 3, 10]) {
        for (let n = 2; n <= 24; n++) {
          const w = (W - (n - 1) * gap) / n;
          if (w <= 0) continue;
          const items = Array.from({ length: n }, (_, i) => ({
            id: `t${i}`,
            hints: { preferredSize: { w, h: 10 } },
          }));
          const result = runScenario(STRATEGIES[packer], {
            items,
            container: { w: W, h: 100 },
            options: { gap },
          });
          if (rows(result).length !== 1) bad.push(`W${W} gap${gap} n${n}`);
        }
      }
    }
    return bad;
  }

  it('shelf keeps six tiles of width 100/6 on one row', () => {
    expect(rows(run(preset('equal-sixths'), 'shelf').result)).toHaveLength(1);
  });

  it('skyline keeps six tiles of width 100/6 on one row', () => {
    expect(rows(run(preset('equal-sixths'), 'skyline').result)).toHaveLength(1);
  });

  it('masonry keeps six tiles of width 100/6 on one row', () => {
    expect(rows(run(preset('equal-sixths'), 'column').result)).toHaveLength(1);
  });

  it.each(PACKERS)(
    '%s keeps n tiles of (W − (n−1)·gap)/n on one row for every W, gap and n',
    (packer) => {
      expect(wrapsAnExactRow(packer)).toEqual([]);
    },
  );
});

describe.runIf(process.env.EXOTIC_DENSITY)('density table', () => {
  const variants: [string, Record<string, unknown>][] = [
    ['as given', {}],
    ['sort: height', { sort: 'height' }],
    ['sort: area', { sort: 'area' }],
    ['rotate', { rotate: true }],
    ['sort: height, rotate', { sort: 'height', rotate: true }],
    ['sort: max-side, rotate', { sort: 'max-side', rotate: true }],
  ];

  it.each(variants)('prints fill %% per preset and packer, %s', (label, extra) => {
    const heads = [...PACKERS, 'own'].map((k) => k.padStart(9)).join('');
    const lines = [`${label.padEnd(30)}${heads}${'placed'.padStart(13)}  own strategy`];
    for (const p of ALL_PRESETS) {
      const own = ownStrategy(p);
      const results = [...PACKERS, own].map(
        (k) => run(p, k, (s) => ({ ...s, options: { ...s.options, ...extra } })).result,
      );
      const cells = results.map((r) => (density(r) * 100).toFixed(1).padStart(9));
      const count = `${results.at(-1)!.placements.size}/${packScenario(p, own).items.length}`;
      lines.push(`${p.id.padEnd(30)}${cells.join('')}${count.padStart(13)}  ${own}`);
    }
    process.stderr.write(`\n${lines.join('\n')}\n`);
  });
});
