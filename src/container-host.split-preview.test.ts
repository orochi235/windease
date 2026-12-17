import { describe, expect, it } from 'vitest';
import type { CollapseInput } from './collapse.js';
import { createNode } from './constructors.js';
import { ContainerHost } from './container-host/index.js';
import { floatingStrategy } from './layout/floating.js';
import { splitPreviewPlacements } from './layout/split-preview.js';
import { stripStrategy } from './layout/strip/index.js';
import type { LayoutPreview, StrategyRegistry } from './layout-types.js';
import { asNodeId } from './node.js';
import { strategyOptions } from './same-config.js';
import { Store } from './store/index.js';

const Z = asNodeId('z');
const A = asNodeId('a');
const B = asNodeId('b');

function build(strategyId = 'strip', s = new Store()): Store {
  s.registerNode(
    createNode({
      kind: 'zone',
      container: { strategyId, config: { axis: 'x', fill: true } },
      id: Z,
    }),
  );
  for (const id of [A, B]) {
    s.registerNode(createNode({ kind: 'panel', focus: true, id, parentId: Z }));
    s.showNode(id);
  }
  return s;
}

function host(store: Store, registry?: StrategyRegistry): ContainerHost {
  const h = new ContainerHost(
    store,
    Z,
    registry ?? (new Map([['strip', stripStrategy as never]]) as StrategyRegistry),
  );
  h.setViewport({ w: 200, h: 100 });
  return h;
}

const splitOntoB: LayoutPreview = {
  insertId: 'a',
  cursor: { x: 150, y: 5 },
  split: { ontoId: 'b', edge: 'start', axis: 'y' },
};

describe('ContainerHost split preview', () => {
  it('gives the group the slot the onto-child held, with the source gone from the parent', () => {
    const h = host(build());
    h.setPreview(splitOntoB);
    const { placements, isPreview } = h.layout();
    // `a` leaves the parent on drop, so `b`'s slot is the whole container —
    // halved on the split axis, source first because the edge is 'start'.
    expect(placements.get(A)).toEqual({ x: 0, y: 0, z: 0, w: 200, h: 50 });
    expect(placements.get(B)).toEqual({ x: 0, y: 50, z: 0, w: 200, h: 50 });
    expect(isPreview).toBe(true);
  });

  it('keeps the parent laying out its other children around the freed slot', () => {
    const store = build();
    const C = asNodeId('c');
    store.registerNode(createNode({ kind: 'panel', focus: true, id: C, parentId: Z }));
    store.showNode(C);
    const h = host(store);
    h.setPreview(splitOntoB);
    const { placements } = h.layout();
    // Parent lays out `b` and `c` at 100 each; the split subdivides `b`'s.
    expect(placements.get(C)).toEqual({ x: 100, y: 0, z: 0, w: 100, h: 100 });
    expect(placements.get(B)).toEqual({ x: 0, y: 50, z: 0, w: 100, h: 50 });
    expect(placements.get(A)).toEqual({ x: 0, y: 0, z: 0, w: 100, h: 50 });
  });

  it('honors the prospective group config', () => {
    const h = host(build());
    h.setPreview({ ...splitOntoB, split: { ...splitOntoB.split!, config: { gap: 10 } } });
    expect(h.layout().placements.get(A)).toEqual({ x: 0, y: 0, z: 0, w: 200, h: 45 });
  });

  it('refreshes a reused split preview when a nested divider option changes', () => {
    const url = new URL('https://example.test/');
    const divider = {
      gap: 10,
      url,
      adjust: (gap: number, source: URL) => gap + Number(source.searchParams.get('gap')),
    };
    const config = { divider };
    const h = host(
      build(),
      new Map([
        [
          'strip',
          {
            ...stripStrategy,
            layout: (input: Parameters<typeof stripStrategy.layout>[0]) => {
              const nested = (input.options as { divider?: typeof divider }).divider;
              return stripStrategy.layout(
                nested
                  ? {
                      ...input,
                      options: { ...input.options, gap: nested.adjust(nested.gap, nested.url) },
                    }
                  : input,
              );
            },
          } as never,
        ],
      ]),
    );
    const preview = { ...splitOntoB, split: { ...splitOntoB.split!, config } };
    h.setPreview(preview);
    expect(h.layout().placements.get(A)?.h).toBe(45);
    divider.gap = 30;
    h.setPreview(preview);
    expect(h.layout().placements.get(A)?.h).toBe(35);
    url.searchParams.set('gap', '20');
    h.setPreview(preview);
    expect(h.layout().placements.get(A)?.h).toBe(25);
    h.destroy();
  });

  it('uses persistent child hints and leaves parent-local sizing behind', () => {
    const store = build();
    store.patchPlacement(A, { size: { h: 5 } });
    store.patchPlacement(B, { size: { h: 95 } });
    store.setHints(A, { preferredSize: { w: 100, h: 65 } });
    store.setHints(B, { preferredSize: { w: 100, h: 35 } });
    const h = host(store);
    h.setPreview(splitOntoB);

    expect(h.layout().placements.get(A)?.h).toBe(65);
    expect(h.layout().placements.get(B)?.h).toBe(35);
  });

  it('honors a supplied minimum before the incoming pane is registered', () => {
    const incoming = asNodeId('incoming');
    const h = host(build());
    h.setViewport({ w: 200, h: 200 });
    h.setPreview({
      ...splitOntoB,
      insertId: incoming,
      insertItem: { id: incoming, hints: { minSize: { w: 0, h: 150 } } },
    });

    expect(h.layout().placements.get(incoming)?.h).toBe(150);
    expect(h.layout().placements.get(B)?.h).toBe(50);
  });

  it('keeps borrowed placements intact when clearing a split preview', () => {
    const incoming = asNodeId('incoming');
    const rect = { x: 100, y: 0, z: 0, w: 100, h: 100 };
    const shared = new Map([[B, rect]]);
    const parent = { name: 'other', layout: () => ({ placements: shared, affordances: [] }) };
    const h = host(
      build('other'),
      new Map([
        ['other', parent as never],
        ['strip', stripStrategy as never],
      ]),
    );

    h.setPreview({ ...splitOntoB, insertId: incoming, insertItem: { id: incoming } });
    expect(h.layout().placements.get(incoming)?.h).toBe(50);
    h.setPreview(null);

    expect(h.layout().placements).toEqual(new Map([[B, rect]]));
  });

  it('keeps both preview panes at the original slot stacking level', () => {
    const panes = splitPreviewPlacements(
      { x: 10, y: 20, w: 200, h: 100, z: 13 },
      A,
      splitOntoB.split!,
      stripStrategy as never,
    );
    expect(panes?.get(A)).toEqual({ x: 10, y: 20, w: 200, h: 50, z: 13 });
    expect(panes?.get(B)).toEqual({ x: 10, y: 70, w: 200, h: 50, z: 13 });
  });

  it('keeps the original layout when the split cannot place both children', () => {
    const h = host(build());
    const original = h.layout().placements;
    h.setPreview({ ...splitOntoB, split: { ...splitOntoB.split!, config: { maxItems: 1 } } });

    expect(h.layout().isPreview).toBe(false);
    expect(h.layout().placements).toEqual(original);
  });

  it('updates the geometry when split config changes at a stationary pointer', () => {
    const h = host(build());
    h.setPreview(splitOntoB);
    expect(h.layout().placements.get(A)?.h).toBe(50);
    h.setPreview({ ...splitOntoB, split: { ...splitOntoB.split!, config: { gap: 20 } } });
    expect(h.layout().placements.get(A)?.h).toBe(40);
  });

  it('shows the un-split layout when no split strategy is registered', () => {
    // The container lays out fine; it is the strategy the *group* would get
    // that is missing, which is the only reason this reaches the fallback.
    const h = host(
      build('other'),
      new Map([['other', stripStrategy as never]]) as StrategyRegistry,
    );
    const normal = h.layout().placements;
    h.setPreview(splitOntoB);
    const { placements, isPreview } = h.layout();
    expect(placements).toEqual(normal);
    expect(isPreview).toBe(false);
  });

  it('leaves placements alone when the onto-child was not placed', () => {
    const h = host(build());
    const normal = h.layout().placements;
    h.setPreview({ ...splitOntoB, split: { ...splitOntoB.split!, ontoId: 'nope' } });
    const { placements, isPreview } = h.layout();
    expect(placements).toEqual(normal);
    expect(isPreview).toBe(false);
  });

  it('invalidates when the edge flips, so the preview does not stick mid-drag', () => {
    const h = host(build());
    h.setPreview(splitOntoB);
    expect(h.layout().placements.get(A)?.y).toBe(0);
    h.setPreview({ ...splitOntoB, split: { ...splitOntoB.split!, edge: 'end' } });
    expect(h.layout().placements.get(A)?.y).toBe(50);
  });

  it('holds the same layout object when nothing about the split changed', () => {
    const h = host(build());
    h.setPreview(splitOntoB);
    const first = h.layout();
    h.setPreview({ ...splitOntoB, split: { ...splitOntoB.split! } });
    expect(h.layout()).toBe(first);
  });

  it('holds the geometry steady while only the cursor moves', () => {
    // The cursor picks the band; it does not place the halves. If it leaked
    // into the geometry the panes would jitter under the pointer for the whole
    // hover, so this is the property that makes recomputing per pointermove
    // harmless rather than merely cheap.
    const h = host(build());
    const seen = new Set<string>();
    for (let i = 0; i < 5; i++) {
      h.setPreview({ ...splitOntoB, cursor: { x: 150 + i, y: 5 + i } });
      const r = h.layout().placements.get(B)!;
      seen.add(`${r.x},${r.y},${r.w},${r.h}`);
    }
    expect([...seen]).toEqual(['0,50,200,50']);
  });

  it('still splices the source in for an ordinary insert preview', () => {
    const h = host(build());
    h.setPreview({
      insertId: 'd',
      insertItem: { id: 'd' },
      insertIndex: 0,
      cursor: { x: 0, y: 0 },
    });
    const { placements } = h.layout();
    expect(placements.get(asNodeId('d'))).toEqual({
      x: 0,
      y: 0,
      z: 0,
      w: 66.66666666666667,
      h: 100,
    });
  });
});

it('tiles a formerly floating target in the prospective inner group', () => {
  const store = build('floating');
  store.setHints(B, { preferredSize: { w: 160, h: 96 } });
  store.patchPlacement(B, { floating: true });
  const floating = floatingStrategy(stripStrategy);
  const registry: StrategyRegistry = new Map([
    ['floating', floating as never],
    ['strip', floating as never],
  ]);
  const h = host(store, registry);
  h.setPreview(splitOntoB);
  const predicted = h.layout();
  expect(predicted.isPreview).toBe(true);
  const group = asNodeId('split-float');
  store.splitInto(A, B, { id: group, axis: 'y', edge: 'start' });
  h.setPreview(null);
  const slot = h.layout().placements.get(group)!;
  const inside = new ContainerHost(store, group, registry);
  inside.setViewport({ w: slot.w, h: slot.h });
  for (const id of [A, B]) {
    const placed = inside.layout().placements.get(id)!;
    expect(predicted.placements.get(id)).toEqual({
      ...placed,
      x: slot.x + placed.x,
      y: slot.y + placed.y,
      z: slot.z,
    });
  }
  inside.destroy();
  h.destroy();
});

it('asks collapse about the prospective inner split and matches the committed children', () => {
  const seen: CollapseInput[] = [];
  const store = build(
    'strip',
    new Store({
      collapsePolicy: (input) => {
        if (input.id !== B) return null;
        seen.push(input);
        return strategyOptions(input.parent?.config).axis === 'x' ? { extent: 40 } : null;
      },
    }),
  );
  store.ensureContainer(B, 'strip', {});
  const h = host(store);
  expect(h.layout().placements.get(B)?.w).toBe(40);
  h.setPreview(splitOntoB);
  const projected = h.layout().placements;
  expect(seen).toContainEqual(
    expect.objectContaining({
      parentId: Z,
      parent: { strategyId: 'strip', config: { fill: true, axis: 'y' } },
      splitWith: A,
    }),
  );
  const group = asNodeId('group');
  store.splitInto(A, B, { id: group, axis: 'y', edge: 'start' });
  h.setPreview(null);
  const slot = h.layout().placements.get(group)!;
  const inside = new ContainerHost(store, group, new Map([['strip', stripStrategy as never]]));
  inside.setViewport({ w: slot.w, h: slot.h });
  for (const id of [A, B]) expect(projected.get(id)).toEqual(inside.layout().placements.get(id));
  inside.destroy();
  h.destroy();
});
