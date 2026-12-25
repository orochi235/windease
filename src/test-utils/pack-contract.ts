import { describe, expect, it } from 'vitest';
import { packGap } from '../layout/pack.js';
import type { LayoutItem, LayoutResult, LayoutStrategy, Rect, Size } from '../layout-types.js';

export function runPack(
  strategy: LayoutStrategy<void, string>,
  items: LayoutItem[],
  container: Size,
  options: Record<string, unknown> = {},
): LayoutResult<string> {
  return strategy.layout({ items, container, state: undefined as void, options });
}

export const sized = (id: string, w: number, h: number): LayoutItem => ({
  id,
  hints: { preferredSize: { w, h } },
});

/** Boxes of varied sizes, identical on every call. */
export function assortedBoxes(count: number): LayoutItem[] {
  let seed = 7;
  const next = (lo: number, hi: number) => {
    seed = (seed * 48271) % 2147483647;
    return lo + (seed % (hi - lo + 1));
  };
  return Array.from({ length: count }, (_, i) => sized(`box-${i}`, next(20, 140), next(20, 160)));
}

// Allow for floating-point drift independently of the packer's fit check.
const EDGE_TOLERANCE = 1e-6;

function within(end: number, limit: number): boolean {
  return end - limit <= EDGE_TOLERANCE;
}

function apart(a: Rect, b: Rect, gap: number): boolean {
  return (
    within(a.x + a.w + gap, b.x) ||
    within(b.x + b.w + gap, a.x) ||
    within(a.y + a.h + gap, b.y) ||
    within(b.y + b.h + gap, a.y)
  );
}

/** Pairs of ids placed closer than `gap` — overlapping, at `gap` 0. */
function crowded(placements: Map<string, Rect>, gap: number): string[] {
  const entries = [...placements.entries()];
  const found: string[] = [];
  for (let i = 0; i < entries.length; i++) {
    for (let j = i + 1; j < entries.length; j++) {
      const [idA, a] = entries[i]!;
      const [idB, b] = entries[j]!;
      if (!apart(a, b, gap)) found.push(`${idA}/${idB}`);
    }
  }
  return found;
}

function expectSameLayout(actual: LayoutResult<string>, expected: LayoutResult<string>): void {
  expect(actual).toEqual(expected);
  expect([...actual.placements.keys()]).toEqual([...expected.placements.keys()]);
}

function expectReadingOrder(result: LayoutResult<string>, ids: string[]): void {
  const ordered = [...result.placements].sort(([, a], [, b]) => a.y - b.y || a.x - b.x);
  expect(ordered.map(([id]) => id)).toEqual(ids);
}

function expectOwnShape(rect: Rect, own: Size, scales: boolean): void {
  if (scales) {
    expect(rect.w).toBeGreaterThan(0);
    expect(rect.h).toBeGreaterThan(0);
    expect(rect.w / rect.h).toBeCloseTo(own.w / own.h, 9);
  } else {
    expect({ w: rect.w, h: rect.h }).toEqual(own);
  }
}

function expectBoundedLayout(
  result: LayoutResult<string>,
  items: LayoutItem[],
  bin: Size,
  gap: number,
  scales: boolean,
): void {
  expect(result.overflow).toBeUndefined();
  expect(crowded(result.placements, gap)).toEqual([]);
  const sizes = new Map(items.map(({ id, hints }) => [id, hints?.preferredSize]));
  for (const [id, rect] of result.placements) {
    expect(rect.x).toBeGreaterThanOrEqual(0);
    expect(rect.y).toBeGreaterThanOrEqual(0);
    expect(within(rect.x + rect.w, bin.w)).toBe(true);
    expect(within(rect.y + rect.h, bin.h)).toBe(true);
    const own = sizes.get(id);
    expect(own).toBeDefined();
    const { w, h } = own!;
    expectOwnShape(
      rect,
      result.channels?.get(id)?.rotation === 90 ? { w: h, h: w } : { w, h },
      scales,
    );
  }
}

export interface PackContractOptions {
  /**
   * The packer resizes items, keeping each one's aspect instead of its size.
   * Size checks use aspect, and oversized items may shrink to fit.
   */
  scales?: boolean;
  /**
   * The packer may place items out of the order given — sorted, turned, or
   * skipped past for a later one that fits a bounded bin. False for a packer
   * that keeps a stream's order, like justified rows, to skip rotation, sorting,
   * and bounded skip-ahead clauses.
   */
  rearranges?: boolean;
  /** The packer implements `overflowMode: 'unplaced'`. Defaults to true. */
  bounded?: boolean;
}

/** What every packing strategy promises, whatever its algorithm. */
export function describePackContract(
  strategy: LayoutStrategy<void, string>,
  { scales = false, rearranges = true, bounded = true }: PackContractOptions = {},
): void {
  describe(`${strategy.name}Strategy packing contract`, () => {
    const container = { w: 400, h: 300 };
    const boxes = assortedBoxes(40);
    // A candidate can mutate its inputs without changing another case's fixture.
    const pack = (items: LayoutItem[], bin: Size, options?: Record<string, unknown>) => {
      const fixture = structuredClone(items);
      const viewport = { ...bin };
      const settings = structuredClone(options ?? {});
      const result = runPack(strategy, fixture, viewport, settings);
      expect(fixture).toStrictEqual(items);
      expect(viewport).toStrictEqual(bin);
      expect(settings).toStrictEqual(options ?? {});
      if (options?.overflowMode === 'unplaced') {
        expectBoundedLayout(result, items, bin, packGap(options), scales);
      }
      return structuredClone(result);
    };

    for (const gap of [0, 8]) {
      it(`keeps every pair of placements at least gap ${gap} apart`, () => {
        const { placements } = pack(boxes, container, { gap });
        expect([...placements.keys()]).toEqual(boxes.map(({ id }) => id));
        expect(crowded(placements, gap)).toEqual([]);
      });

      it(`places every box at its own ${scales ? 'aspect' : 'size'} inside the width, gap ${gap}`, () => {
        const { placements } = pack(boxes, container, { gap });
        for (const box of boxes) {
          const rect = placements.get(box.id)!;
          const own = box.hints!.preferredSize!;
          expectOwnShape(rect, own, scales);
          expect(rect.x).toBeGreaterThanOrEqual(0);
          expect(rect.y).toBeGreaterThanOrEqual(0);
          expect(within(rect.x + rect.w, container.w)).toBe(true);
        }
      });
    }

    if (scales)
      it('shrinks an item wider than the container to the width, with no width overflow', () => {
        const items = [sized('a', 100, 50), sized('wide', 500, 40), sized('b', 100, 50)];
        const result = pack(items, { w: 400, h: 1000 }, { gap: 8 });
        expect([...result.placements.keys()].sort()).toEqual(items.map(({ id }) => id).sort());
        const wide = result.placements.get('wide')!;
        expect(wide.w).toBeCloseTo(400, 9);
        expect(wide.x).toBeGreaterThanOrEqual(0);
        expect(within(wide.x + wide.w, 400)).toBe(true);
        expect(wide.w / wide.h).toBeCloseTo(500 / 40, 9);
        expect(result.overflow?.w ?? 0).toBe(0);
        expect(crowded(result.placements, 8)).toEqual([]);
      });
    else
      it('places an item wider than the container at the left edge and reports width overflow', () => {
        const items = [sized('a', 100, 50), sized('wide', 500, 40), sized('b', 100, 50)];
        const result = pack(items, { w: 400, h: 1000 }, { gap: 8 });
        expect(result.unplaced ?? []).toEqual([]);
        expect([...result.placements.keys()]).toEqual(items.map(({ id }) => id));
        expect(result.placements.get('wide')).toMatchObject({ x: 0, w: 500, h: 40 });
        expect(result.overflow).toEqual({ w: 100, h: 0 });
        expect(crowded(result.placements, 8)).toEqual([]);
        for (const id of ['a', 'b']) {
          const rect = result.placements.get(id)!;
          expectOwnShape(rect, { w: 100, h: 50 }, false);
          expect(within(rect.x + rect.w, 400)).toBe(true);
        }
      });

    it('keeps a row that fills the width exactly on one row despite float drift', () => {
      // Six sixths of 100 sum to 100.00000000000001.
      const items = Array.from({ length: 6 }, (_, i) => sized(`t${i}`, 100 / 6, 10));
      const result = pack(items, { w: 100, h: 10 });
      expect([...result.placements.keys()]).toEqual(items.map((item) => item.id));
      expect(new Set([...result.placements.values()].map((r) => r.y))).toEqual(new Set([0]));
      expect(result.unplaced).toBeUndefined();
      expect(result.overflow).toBeUndefined();
    });

    it('returns the same layout on every call', () => {
      const first = pack(boxes, container, { gap: 6 });
      const second = pack(boxes, container, { gap: 6 });
      expectSameLayout(second, first);
    });

    it('sends items with no usable size to unplaced', () => {
      const items: LayoutItem[] = [
        { id: 'bare' },
        sized('ok', 50, 50),
        sized('flat', 40, 0),
        { id: 'negative', natural: { w: -1, h: 10 } },
      ];
      const result = pack(items, container);
      expect([...result.placements.keys()]).toEqual(['ok']);
      expect(result.unplaced).toEqual(['bare', 'flat', 'negative']);
    });

    it('prefers the measured size over the preferred one', () => {
      const item: LayoutItem = {
        id: 'm',
        natural: { w: 30, h: 20 },
        hints: { preferredSize: { w: 90, h: 90 } },
      };
      const rect = pack([item], container).placements.get('m')!;
      if (scales) expect(rect.w / rect.h).toBeCloseTo(1.5, 9);
      else expect(rect).toMatchObject({ w: 30, h: 20 });
    });

    it('packs past the container height, reporting overflow only when it does', () => {
      const tall = pack(boxes, { w: 400, h: 100_000 }, { gap: 4 });
      expect(tall.overflow).toBeUndefined();
      const placements = structuredClone([...tall.placements]);

      const short = pack(boxes, { w: 400, h: 50 }, { gap: 4 });
      expect([...short.placements]).toEqual(placements);
      const bottom = Math.max(...[...short.placements.values()].map((r) => r.y + r.h));
      expect(short.overflow).toEqual({ w: 0, h: bottom - 50 });
    });

    it('emits every rect at z 0, with no affordances and no unplaced when all fit', () => {
      const result = pack(boxes, container);
      expect(result.placements.size).toBe(boxes.length);
      expect([...result.placements.values()].every((r) => r.z === 0)).toBe(true);
      expect(result.affordances).toEqual([]);
      expect(result.unplaced).toBeUndefined();
    });

    it('places nothing for no items', () => {
      expect(pack([], container)).toEqual({ placements: new Map(), affordances: [] });
    });

    it('lays out in the order given under sort none, the default', () => {
      const items = [sized('short', 60, 10), sized('tall', 60, 80), sized('mid', 60, 35)];
      const result = pack(items, container);
      expect(result.placements.get('short')).toMatchObject({ x: 0, y: 0 });
      expectReadingOrder(result, ['short', 'tall', 'mid']);
      if (rearranges) expectSameLayout(pack(items, container, { sort: 'none' }), result);
    });

    const rearranging = rearranges ? describe : describe.skip;
    const boundedPacking = bounded ? describe : describe.skip;

    it("lays out under 'scroll' as the default does", () => {
      const defaultLayout = pack(boxes, container, { gap: 6 });
      expectSameLayout(pack(boxes, container, { gap: 6, overflowMode: 'scroll' }), defaultLayout);
    });

    boundedPacking("overflowMode 'unplaced'", () => {
      const bin = { w: 400, h: 300 };
      const bounded = { gap: 6, overflowMode: 'unplaced' };

      it('keeps every placement inside the container and reports no overflow', () => {
        const result = pack(boxes, bin, bounded);
        expect(result.placements.size).toBeGreaterThan(0);
        if (!scales) expect(result.unplaced?.length ?? 0).toBeGreaterThan(0);
      });

      it('lists every id once, placed or unplaced, each in input order', () => {
        const items = [boxes[0]!, { id: 'bare' }, ...boxes.slice(1)];
        const order = items.map((i) => i.id);
        const result = pack(items, bin, bounded);
        const placed = [...result.placements.keys()];
        const unplaced = result.unplaced ?? [];
        expect(result.placements.has(order[0]!)).toBe(true);
        expect([...placed, ...unplaced].sort()).toEqual([...order].sort());
        expect(placed).toEqual(order.filter((id) => result.placements.has(id)));
        expect(unplaced).toEqual(order.filter((id) => !result.placements.has(id)));
        if (!rearranges) {
          const usable = order.filter((id) => id !== 'bare');
          expect(placed).toEqual(usable.slice(0, placed.length));
        }
      });

      (!rearranges ? it : it.skip)('keeps every fitting item of a multirow prefix', () => {
        const items = ['a', 'b', 'c'].map((id) => sized(id, 100, 50));
        // A gap as wide as the viewport forces one item per row.
        const result = pack(items, { w: 100, h: 200 }, { ...bounded, gap: 100 });
        expect([...result.placements.keys()]).toEqual(['a', 'b']);
        expect(result.unplaced).toEqual(['c']);
      });

      it('lays out as the default does when everything fits', () => {
        const roomy = { w: 400, h: 100_000 };
        const unbounded = pack(boxes, roomy, { gap: 6 });
        expectSameLayout(pack(boxes, roomy, bounded), unbounded);
      });

      (scales ? it.skip : it)(
        'sends an item taller or wider than the container to unplaced, even the first',
        () => {
          const items = [sized('tall', 50, 120), sized('wide', 120, 50), sized('ok', 50, 50)];
          const result = pack(items, { w: 100, h: 100 }, bounded);
          expect([...result.placements.keys()]).toEqual(rearranges ? ['ok'] : []);
          if (rearranges) expect(result.placements.get('ok')).toMatchObject({ x: 0, y: 0 });
          expect(result.unplaced).toEqual(rearranges ? ['tall', 'wide'] : ['tall', 'wide', 'ok']);
        },
      );

      (rearranges && !scales ? it : it.skip)(
        'still places a later item that fits where an earlier one did not',
        () => {
          const items = [sized('a', 100, 60), sized('b', 100, 60), sized('c', 100, 30)];
          const result = pack(items, { w: 100, h: 100 }, { overflowMode: 'unplaced' });
          expect(result.placements.get('c')).toMatchObject({ x: 0, y: 60 });
          expect(result.unplaced).toEqual(['b']);
        },
      );
    });

    rearranging('rotate', () => {
      const rotated = () => pack(boxes, container, { gap: 8, rotate: true });

      it('preserves each box’s shape upright or turned, and says which in channels', () => {
        const result = rotated();
        expect([...result.placements.keys()]).toEqual(boxes.map(({ id }) => id));
        expect(result.unplaced ?? []).toEqual([]);
        for (const box of boxes) {
          const { w, h } = box.hints!.preferredSize!;
          const rect = result.placements.get(box.id)!;
          const rotation = result.channels?.get(box.id)?.rotation;
          expect([0, 90]).toContain(rotation);
          if (rotation === 90) expectOwnShape(rect, { w: h, h: w }, scales);
          else expectOwnShape(rect, { w, h }, scales);
        }
        expect(result.channels?.size).toBe(boxes.length);
      });

      it('keeps every pair gap apart and every box inside the width', () => {
        const result = rotated();
        expect(crowded(result.placements, 8)).toEqual([]);
        for (const rect of result.placements.values()) {
          expect(rect.x).toBeGreaterThanOrEqual(0);
          expect(rect.y).toBeGreaterThanOrEqual(0);
          expect(within(rect.x + rect.w, container.w)).toBe(true);
        }
      });

      it('keeps squares upright', () => {
        const squares = Array.from({ length: 12 }, (_, i) =>
          sized(`q${i}`, 40 + i * 5, 40 + i * 5),
        );
        const packed = pack(squares, container, { gap: 8, rotate: true });
        expect(packed.placements.size).toBe(squares.length);
        for (const square of squares) {
          expect(packed.placements.has(square.id)).toBe(true);
          expect(packed.channels?.get(square.id)?.rotation).toBe(0);
        }
      });

      it('fits an item wider than the container by turning or scaling it', () => {
        const items = [sized('a', 100, 50), sized('long', 500, 40)];
        const packed = pack(items, { w: 400, h: 1000 }, { rotate: true });
        expect([...packed.placements.keys()]).toEqual(['a', 'long']);
        const rect = packed.placements.get('long')!;
        const rotation = packed.channels?.get('long')?.rotation;
        expect(within(rect.x + rect.w, 400)).toBe(true);
        if (scales && rotation === 0) expectOwnShape(rect, { w: 500, h: 40 }, true);
        else {
          expect(rotation).toBe(90);
          expectOwnShape(rect, { w: 40, h: 500 }, scales);
        }
        expect(packed.overflow?.w ?? 0).toBe(0);
      });

      (bounded ? it : it.skip)(
        'fits an item taller than a bounded container by turning or scaling it',
        () => {
          const items = [sized('post', 20, 150)];
          const packed = pack(
            items,
            { w: 200, h: 100 },
            {
              rotate: true,
              overflowMode: 'unplaced',
            },
          );
          const rect = packed.placements.get('post')!;
          const rotation = packed.channels?.get('post')?.rotation;
          expect(within(rect.y + rect.h, 100)).toBe(true);
          if (scales && rotation === 0) expectOwnShape(rect, { w: 20, h: 150 }, true);
          else {
            expect(rotation).toBe(90);
            expectOwnShape(rect, { w: 150, h: 20 }, scales);
          }
          expect(rect).toMatchObject({ x: 0, y: 0, z: 0 });
          expect(packed.unplaced).toBeUndefined();
        },
      );

      (bounded ? it : it.skip)('leaves no more boxes out of a bin than it would upright', () => {
        const pallets = Array.from({ length: 11 }, (_, i) => sized(`pallet-${i}`, 80, 120));
        const vanLoad = [
          sized('wardrobe-1', 60, 202),
          sized('wardrobe-2', 60, 202),
          sized('cube-shelf-1', 41, 149),
          sized('cube-shelf-2', 41, 149),
          sized('bed-base', 80, 158),
          sized('bookcase-1', 34, 202),
          sized('bookcase-2', 34, 202),
          sized('desk-top', 55, 110),
          sized('drawers', 37, 77),
          sized('chair', 48, 60),
          sized('lamp', 36, 36),
        ];
        for (const [items, bin] of [
          [pallets, { w: 235, h: 590 }],
          [vanLoad, { w: 178, h: 330 }],
          [boxes, container],
          [boxes, { w: 250, h: 480 }],
        ] as const) {
          for (const more of [{}, { gap: 8 }, { pocket: { w: 50, h: 61 } }]) {
            const options = { ...more, overflowMode: 'unplaced' };
            const upright = pack(items, bin, options);
            const turned = pack(items, bin, { ...options, rotate: true });
            const where = `${items[0]!.id} in ${bin.w}×${bin.h} ${JSON.stringify(more)}`;
            expect(turned.placements.size, where).toBeGreaterThanOrEqual(upright.placements.size);
            for (const id of turned.placements.keys()) {
              expect([0, 90], where).toContain(turned.channels?.get(id)?.rotation);
            }
          }
        }
      });

      it('emits no channels without rotate', () => {
        const omitted = pack(boxes, container, { gap: 8 });
        expect(omitted.channels).toBeUndefined();
        expectSameLayout(pack(boxes, container, { gap: 8, rotate: false }), omitted);
      });

      it('returns the same layout on every call', () => {
        const first = structuredClone(rotated());
        expectSameLayout(rotated(), first);
      });
    });

    for (const [sort, key] of SORT_CASES) {
      rearranging(`sort '${sort}'`, () => {
        const items = [{ id: 'bare' }, ...boxes];
        const sorted = () => pack(items, container, { gap: 8, sort });

        it('never changes the set of placed ids, and keys the result in input order', () => {
          const result = pack(items, container, { gap: 8, sort });
          expect([...result.placements.keys()]).toEqual(boxes.map((b) => b.id));
          expect(result.unplaced).toEqual(['bare']);
        });

        it('keeps every box at its own size and every pair gap apart', () => {
          const result = pack(boxes, container, { gap: 8, sort });
          expect([...result.placements.keys()]).toEqual(boxes.map(({ id }) => id));
          for (const box of boxes) {
            const rect = result.placements.get(box.id)!;
            expectOwnShape(rect, box.hints!.preferredSize!, scales);
            expect(rect.x).toBeGreaterThanOrEqual(0);
            expect(within(rect.x + rect.w, container.w)).toBe(true);
          }
          expect(crowded(result.placements, 8)).toEqual([]);
        });

        it(`places the box with the greatest ${sort} first, at the origin`, () => {
          const first = [...boxes].sort(
            (a, b) => key(b.hints!.preferredSize!) - key(a.hints!.preferredSize!),
          )[0]!;
          expect(sorted().placements.get(first.id)).toMatchObject({ x: 0, y: 0 });
        });

        it('places every box in descending order when one row fits', () => {
          const row = [
            sized('third', 20, 10),
            sized('first', 40, 20),
            sized('fourth', 10, 5),
            sized('second', 30, 15),
          ];
          expectReadingOrder(pack(row, container, { gap: 8, sort }), [
            'first',
            'second',
            'third',
            'fourth',
          ]);
        });

        it('keeps input order among equal keys', () => {
          const first = sized('short', 30, 20);
          const second =
            sort === 'width'
              ? sized('tall', 30, 50)
              : sort === 'height'
                ? sized('wide', 50, 20)
                : sort === 'area'
                  ? sized('tall', 20, 30)
                  : sized('tall', 30, 28);
          expect(key(first.hints!.preferredSize!)).toBe(key(second.hints!.preferredSize!));
          for (const tied of [
            [first, second],
            [second, first],
          ]) {
            expectReadingOrder(
              pack(tied, container, { gap: 8, sort }),
              tied.map(({ id }) => id),
            );
          }
        });

        it('returns the same layout on every call', () => {
          const first = structuredClone(sorted());
          expectSameLayout(sorted(), first);
        });
      });
    }

    rearranging('max-side sorting', () => {
      it('places a shorter box first when its width exceeds the tallest box', () => {
        const items = [sized('tall', 42, 100), sized('wide', 140, 25)];
        expectReadingOrder(pack(items, container, { sort: 'max-side' }), ['wide', 'tall']);
      });
    });

    rearranging('a sort list', () => {
      // Equal heights, widths out of order: only the second key tells them apart.
      const level = [sized('narrow', 40, 50), sized('wide', 120, 50), sized('mid', 80, 50)];

      it('breaks ties on the first order by the next', () => {
        const first = pack(level, container, { gap: 8, sort: ['height', 'width'] });
        expectReadingOrder(first, ['wide', 'mid', 'narrow']);
        const alone = pack(level, container, { gap: 8, sort: 'height' });
        expectReadingOrder(alone, ['narrow', 'wide', 'mid']);
      });

      it('keeps the first key ahead of the tie breaker', () => {
        const items = [
          sized('shallow-wide', 80, 10),
          sized('tall-narrow', 20, 50),
          sized('tall-wide', 50, 50),
        ];
        expectReadingOrder(pack(items, container, { gap: 8, sort: ['height', 'width'] }), [
          'tall-wide',
          'tall-narrow',
          'shallow-wide',
        ]);
      });

      it('reads a one-order list, and skips unknown orders, as the order alone', () => {
        const height = pack(boxes, container, { gap: 8, sort: 'height' });
        for (const sort of [['height'], ['bogus', 'height'], ['height', 'none']]) {
          expectSameLayout(pack(boxes, container, { gap: 8, sort }), height);
        }
        const defaultOrder = pack(boxes, container, { gap: 8 });
        expectSameLayout(pack(boxes, container, { gap: 8, sort: [] }), defaultOrder);
      });
    });
  });
}

const SORT_CASES: [string, (s: Size) => number][] = [
  ['height', (s) => s.h],
  ['width', (s) => s.w],
  ['area', (s) => s.w * s.h],
  ['max-side', (s) => Math.max(s.w, s.h)],
];
