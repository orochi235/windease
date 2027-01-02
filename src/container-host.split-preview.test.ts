import { describe, expect, it } from 'vitest';
import type { CollapseInput } from './collapse.js';
import { createNode } from './constructors.js';
import { ContainerHost } from './container-host/index.js';
import { columnStrategy } from './layout/column.js';
import { floatingStrategy } from './layout/floating.js';
import { shelfStrategy } from './layout/shelf.js';
import { skylineStrategy } from './layout/skyline.js';
import { stripStrategy } from './layout/strip/index.js';
import type { HostPreview, LayoutStrategy, StrategyRegistry } from './layout-types.js';
import { asNodeId } from './node.js';
import { runStrategyForContainer } from './run-strategy.js';
import { strategyOptions } from './same-config.js';
import { Store } from './store/index.js';
import { commitDrop, withDropOutcome } from './test-utils/drop-outcome.js';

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

const STRIP: StrategyRegistry = new Map([['strip', stripStrategy as never]]);

function host(store: Store, registry = STRIP): ContainerHost {
  const h = new ContainerHost(store, Z, registry);
  h.setViewport({ w: 200, h: 100 });
  return h;
}

/** Preview `request` on `h`, with the outcome of a trial of its drop. */
function previewOn(h: ContainerHost, store: Store, request: HostPreview, registry = STRIP) {
  const preview = withDropOutcome(store, Z, request, registry);
  h.setPreview(preview);
  return preview;
}

const splitOntoB: HostPreview = {
  insertId: 'a',
  cursor: { x: 150, y: 5 },
  split: { ontoId: 'b', edge: 'start', axis: 'y' },
};

describe('ContainerHost split preview', () => {
  it.each([shelfStrategy, columnStrategy, skylineStrategy])(
    'matches a committed split inside a turned $name slot',
    (packer) => {
      const store = build('packer');
      store.updateContainerConfig(Z, { rotate: true });
      store.setHints(A, { preferredSize: { w: 40, h: 80 } });
      store.setHints(B, { preferredSize: { w: 160, h: 80 } });
      const wrapper = asNodeId('turned-wrapper');
      const preview: HostPreview = {
        insertId: A,
        cursor: { x: 60, y: 120 },
        split: { ontoId: B, edge: 'start', axis: 'x', wrapperId: wrapper },
      };
      const registry: StrategyRegistry = new Map([...STRIP, ['packer', packer as never]]);
      const h = host(store, registry);
      h.setViewport({ w: 100, h: 300 });
      h.setPreview(preview);
      const drawn = h.layout();
      expect(drawn.isPreview).toBe(true);
      commitDrop(store, Z, preview, registry);
      h.setPreview(null);
      const committed = h.layout();
      const slot = committed.placements.get(wrapper)!;
      expect(committed.channels?.get(wrapper)?.rotation).toBe(90);
      const inner = new ContainerHost(store, wrapper, registry);
      inner.setViewport({ w: slot.h, h: slot.w });
      for (const id of [A, B]) {
        const rect = inner.layout().placements.get(id)!;
        expect(drawn.placements.get(id)).toEqual({
          x: slot.x + slot.w - rect.y - rect.h,
          y: slot.y + rect.x,
          w: rect.h,
          h: rect.w,
          z: slot.z,
        });
        expect(drawn.channels?.get(id)?.rotation).toBe(90);
      }
      inner.destroy();
      h.destroy();
    },
  );

  it('composes nested turns, sticky shifts and cursor-dependent channels', () => {
    const store = build('packer');
    store.updateContainerConfig(Z, {
      rotate: true,
      drop: { wrap: { strategyId: 'nested', config: {} } },
    });
    store.setHints(A, { preferredSize: { w: 40, h: 80 } });
    store.setHints(B, { preferredSize: { w: 160, h: 80 } });
    const wrapper = asNodeId('turned-wrapper');
    const preview: HostPreview = {
      insertId: A,
      cursor: { x: 60, y: 25 },
      split: { ontoId: B, edge: 'start', axis: 'x', wrapperId: wrapper },
    };
    const outer: LayoutStrategy = {
      ...shelfStrategy,
      layout(input) {
        const result = shelfStrategy.layout(input);
        return {
          ...result,
          sticky: new Map([...result.placements.keys()].map((id) => [id, { x: 0 }])),
        };
      },
    };
    const middle: typeof stripStrategy = {
      ...stripStrategy,
      layout(input) {
        const result = stripStrategy.layout(input);
        const nestedId = input.items.find((item) => item.id !== B)?.id;
        return nestedId ? { ...result, channels: new Map([[nestedId, { rotation: 90 }]]) } : result;
      },
    };
    const nested: LayoutStrategy = {
      name: 'pointer marker',
      layout({ items, container, preview, pointer }) {
        const id = items[0]?.id;
        if (!id) return { placements: new Map(), affordances: [] };
        const rect = { x: 3, y: 4, w: container.w - 8, h: container.h - 9, z: 0 };
        return {
          placements: new Map([[id, rect]]),
          affordances: [],
          channels: new Map([
            [
              id,
              {
                x: rect.x + 1,
                y: rect.y + 2,
                w: 5,
                h: 6,
                cursorX: preview?.cursor.x ?? -1,
                cursorY: preview?.cursor.y ?? -1,
                pointerX: pointer?.x ?? -1,
                pointerY: pointer?.y ?? -1,
              },
            ],
          ]),
          channelRects: [{ x: 'x', y: 'y', w: 'w', h: 'h' }],
        };
      },
    };
    const registry: StrategyRegistry = new Map([
      ['packer', outer as never],
      ['strip', middle as never],
      ['nested', nested as never],
    ]);
    const h = host(store, registry);
    h.setViewport({ w: 100, h: 300 });
    h.setScroll({ x: 20, y: 0 });
    h.setPointer(preview.cursor);
    h.setPreview(preview);
    const drawn = h.layout();
    expect(drawn.isPreview).toBe(true);
    commitDrop(store, Z, preview, registry);
    h.setPreview(null);
    const slot = h.layout().placements.get(wrapper)!;
    const inner = new ContainerHost(store, wrapper, registry);
    inner.setViewport({ w: slot.h, h: slot.w });
    const nestedId = store.truth.getParent(A)!.id;
    const nestedSlot = inner.layout().placements.get(nestedId)!;
    const body = new ContainerHost(store, nestedId, registry);
    body.setViewport({ w: nestedSlot.h, h: nestedSlot.w });
    const rect = body.layout().placements.get(A)!;
    const right = slot.x + slot.w - nestedSlot.y;
    const bottom = slot.y + nestedSlot.x + nestedSlot.w;
    const flattened = {
      x: right - rect.x - rect.w,
      y: bottom - rect.y - rect.h,
      w: rect.w,
      h: rect.h,
      z: slot.z,
    };
    expect(drawn.placements.get(A)).toEqual(flattened);
    expect(drawn.sticky?.get(A)?.x).toBe(flattened.x - slot.x);
    expect(drawn.channels?.get(A)).toMatchObject({
      rotation: 180,
      x: right - rect.x - 1 - 5,
      y: bottom - rect.y - 2 - 6,
      w: 5,
      h: 6,
      cursorX: right + 20 - preview.cursor.x,
      cursorY: bottom - preview.cursor.y,
      pointerX: right + 20 - preview.cursor.x,
      pointerY: bottom - preview.cursor.y,
    });
    body.destroy();
    inner.destroy();
    h.destroy();
  });

  it('draws no handle of, or inside, a wrapper the drop creates', () => {
    const store = build();
    const c = asNodeId('c');
    store.registerNode(createNode({ kind: 'panel', id: c, parentId: Z }));
    store.showNode(c);
    const h = host(store);
    expect(h.layout().affordances.length).toBeGreaterThan(0);
    previewOn(h, store, splitOntoB);
    const { isPreview, placements, affordances } = h.layout();
    expect(isPreview).toBe(true);
    expect(placements.has(A) && placements.has(B) && placements.has(c)).toBe(true);
    // Each would name the wrapper, or the panes inside it, which it would resize.
    expect(affordances).toEqual([]);
  });

  it('draws both panes of a new wrapper at the stacking level of its slot', () => {
    // A parent that raises every slot it places, as a desktop raises a window.
    const raised: LayoutStrategy<void, string> = {
      ...stripStrategy,
      layout(input) {
        const result = stripStrategy.layout(input);
        const placements = new Map(
          [...result.placements].map(([id, rect]) => [id, { ...rect, z: 13 }]),
        );
        return { ...result, placements };
      },
    };
    const registry: StrategyRegistry = new Map([
      ['raised', raised as never],
      ['strip', stripStrategy as never],
    ]);
    const store = build('raised');
    const h = host(store, registry);
    previewOn(h, store, splitOntoB, registry);
    const { isPreview, placements } = h.layout();
    expect(isPreview).toBe(true);
    expect(placements.get(A)?.z).toBe(13);
    expect(placements.get(B)?.z).toBe(13);
  });

  it.each([true, false])(
    'reserves split depths below overlapping tied slots (spread %s)',
    (spread) => {
      const store = build('raised');
      const C = asNodeId('c');
      const D = asNodeId('d');
      for (const id of [C, D]) {
        store.registerNode(createNode({ id, parentId: Z }));
        store.showNode(id);
      }
      const layerStrategy = (depth: (id: string) => number): typeof stripStrategy => ({
        ...stripStrategy,
        layout(input) {
          const result = stripStrategy.layout(input);
          for (const [id, rect] of result.placements) {
            rect.z = depth(id);
            if (id === C) rect.x = 0;
          }
          return result;
        },
      });
      const registry: StrategyRegistry = new Map([
        ['raised', layerStrategy((id) => (id === D ? 14 : 13)) as never],
        ['strip', layerStrategy((id) => (spread && id === A ? 99 : -4)) as never],
      ]);
      const h = host(store, registry);
      previewOn(h, store, splitOntoB, registry);
      const { isPreview, placements } = h.layout();
      expect(isPreview).toBe(true);
      expect([B, A, C, D].map((id) => placements.get(id)?.z)).toEqual(
        spread ? [13, 14, 15, 16] : [13, 13, 14, 15],
      );
      h.destroy();
    },
  );

  it.each(['parent', 'wrapper'] as const)(
    'falls back if the %s omits a split placement',
    (where) => {
      const store = build('outer');
      const omitting: typeof stripStrategy = {
        ...stripStrategy,
        layout(input) {
          const result = stripStrategy.layout(input);
          for (const id of result.placements.keys()) {
            if (where === 'parent' ? id.startsWith('split-') : id === B) {
              result.placements.delete(id);
            }
          }
          return result;
        },
      };
      const registry: StrategyRegistry = new Map([
        ['outer', (where === 'parent' ? omitting : stripStrategy) as never],
        ['strip', (where === 'wrapper' ? omitting : stripStrategy) as never],
      ]);
      const h = host(store, registry);
      const plain = h.layout();
      previewOn(h, store, splitOntoB, registry);
      expect(h.layout().placements).toEqual(plain.placements);
      expect(h.layout().isPreview).toBe(false);
      h.destroy();
    },
  );

  it('gives the group the slot the onto-child held, with the source gone from the parent', () => {
    const store = build();
    const h = host(store);
    previewOn(h, store, splitOntoB);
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
    previewOn(h, store, splitOntoB);
    const { placements } = h.layout();
    // Parent lays out `b` and `c` at 100 each; the split subdivides `b`'s.
    expect(placements.get(C)).toEqual({ x: 100, y: 0, z: 0, w: 100, h: 100 });
    expect(placements.get(B)).toEqual({ x: 0, y: 50, z: 0, w: 100, h: 50 });
    expect(placements.get(A)).toEqual({ x: 0, y: 0, z: 0, w: 100, h: 50 });
  });

  it('reconsiders a refused split when scrolling moves its sticky wrapper', () => {
    const outer: typeof stripStrategy = {
      ...stripStrategy,
      layout(input) {
        const result = stripStrategy.layout(input);
        return {
          ...result,
          placements: new Map(
            [...result.placements].map(([id, rect]) => [id, { ...rect, x: 0, w: 100 }]),
          ),
          sticky: new Map([...result.placements.keys()].map((id) => [id, { x: 0 }])),
        };
      },
    };
    const inner: typeof stripStrategy = {
      ...stripStrategy,
      layout(input) {
        const result = stripStrategy.layout(input);
        return input.preview && input.preview.cursor.x >= input.container.w
          ? { ...result, isPreview: false }
          : result;
      },
    };
    const registry: StrategyRegistry = new Map([
      ['outer', outer as never],
      ['strip', inner as never],
    ]);
    const h = host(build('outer'), registry);
    h.setPreview(splitOntoB);
    expect(h.layout().isPreview).toBe(false);
    h.setScroll({ x: 100, y: 0 });
    expect(h.layout().isPreview).toBe(true);
    h.destroy();
  });

  it('honors the prospective group config', () => {
    const store = build();
    const h = host(store);
    previewOn(h, store, { ...splitOntoB, split: { ...splitOntoB.split!, config: { gap: 10 } } });
    expect(h.layout().placements.get(A)).toEqual({ x: 0, y: 0, z: 0, w: 200, h: 45 });
  });

  it('uses persistent child hints and leaves parent-local sizing behind', () => {
    const store = build();
    store.patchPlacement(A, { size: { h: 5 } });
    store.patchPlacement(B, { size: { h: 95 } });
    store.setHints(A, { preferredSize: { w: 100, h: 65 } });
    store.setHints(B, { preferredSize: { w: 100, h: 35 } });
    const h = host(store);
    previewOn(h, store, splitOntoB);

    expect(h.layout().placements.get(A)?.h).toBe(65);
    expect(h.layout().placements.get(B)?.h).toBe(35);
  });

  it('keeps the original layout when the split cannot place both children', () => {
    const h = host(build());
    const original = h.layout().placements;
    h.setPreview({ ...splitOntoB, split: { ...splitOntoB.split!, config: { maxItems: 1 } } });

    expect(h.layout().isPreview).toBe(false);
    expect(h.layout().placements).toEqual(original);
  });

  it('updates the geometry when split config changes at a stationary pointer', () => {
    const store = build();
    const h = host(store);
    previewOn(h, store, splitOntoB);
    expect(h.layout().placements.get(A)?.h).toBe(50);
    previewOn(h, store, { ...splitOntoB, split: { ...splitOntoB.split!, config: { gap: 20 } } });
    expect(h.layout().placements.get(A)?.h).toBe(40);
  });

  it('shows the un-split layout when no split strategy is registered', () => {
    // The container lays out fine; it is the strategy the *group* would get
    // that is missing, which is the only reason this reaches the fallback.
    const store = build('other');
    const registry: StrategyRegistry = new Map([['other', stripStrategy as never]]);
    const h = host(store, registry);
    const normal = h.layout().placements;
    previewOn(h, store, splitOntoB, registry);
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
    const store = build();
    const h = host(store);
    previewOn(h, store, splitOntoB);
    expect(h.layout().placements.get(A)?.y).toBe(0);
    previewOn(h, store, { ...splitOntoB, split: { ...splitOntoB.split!, edge: 'end' } });
    expect(h.layout().placements.get(A)?.y).toBe(50);
  });

  it('holds the same layout object when nothing about the split changed', () => {
    const store = build();
    const h = host(store);
    const preview = previewOn(h, store, splitOntoB);
    const first = h.layout();
    h.setPreview({ ...preview, split: { ...splitOntoB.split! } });
    expect(h.layout()).toBe(first);
  });

  it('holds the geometry steady while only the cursor moves', () => {
    // The cursor picks the band; it does not place the halves. If it leaked
    // into the geometry the panes would jitter under the pointer for the whole
    // hover, so this is the property that makes recomputing per pointermove
    // harmless rather than merely cheap.
    const store = build();
    const h = host(store);
    const preview = withDropOutcome(store, Z, splitOntoB, STRIP);
    const seen = new Set<string>();
    for (let i = 0; i < 5; i++) {
      h.setPreview({ ...preview, cursor: { x: 150 + i, y: 5 + i } });
      const r = h.layout().placements.get(B)!;
      seen.add(`${r.x},${r.y},${r.w},${r.h}`);
    }
    expect([...seen]).toEqual(['0,50,200,50']);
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
  previewOn(h, store, splitOntoB, registry);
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

it('holds a turned content-sized pane’s slot when a split takes it', () => {
  const store = build();
  store.updateContainerConfig(Z, { fill: false });
  const c = asNodeId('c');
  store.registerNode(createNode({ id: c, parentId: Z }));
  store.showNode(c);
  store.setHints(B, { sizing: { w: 'content' }, turn: 90 });
  store.moveNode(B, Z, 0);
  store.setHints(c, { preferredSize: { w: 50, h: 50 } });
  const h = host(store);
  h.setNaturalSize(B, { w: 100, h: 40 });
  expect(h.layout().placements.get(B)?.w).toBe(40);
  previewOn(h, store, splitOntoB);
  const { isPreview, placements } = h.layout();
  expect(isPreview).toBe(true);
  expect(placements.get(B)?.x).toBe(0);
  expect(placements.get(c)?.x).toBe(40);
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
  previewOn(h, store, splitOntoB);
  const projected = h.layout().placements;
  expect(seen).toContainEqual(
    expect.objectContaining({
      parentId: 'split-1',
      parent: { strategyId: 'strip', config: { axis: 'y', fill: true } },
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

describe('ContainerHost collapse beside a split preview', () => {
  it('keeps the live layout when a rejected outcome’s collapse answers stay the same', () => {
    const G = asNodeId('g');
    const store = new Store({
      collapsePolicy: ({ id, getNode }) =>
        id === G && getNode(id)?.container?.childOrder.length === 0 ? { extent: 15 } : null,
    });
    build('strip', store);
    // `a` alone in `g`: the drop empties `g`, so only the outcome holds an empty container.
    store.registerNode(
      createNode({ id: G, parentId: Z, container: { strategyId: 'strip', config: {} } }),
    );
    store.showNode(G);
    store.moveNode(A, G);
    const h = host(store);
    const original = h.layout().placements;
    previewOn(h, store, {
      ...splitOntoB,
      split: { ...splitOntoB.split!, config: { maxItems: 1 } },
    });
    const fallback = h.layout();
    expect(fallback.isPreview).toBe(false);
    expect(fallback.placements).toEqual(original);
    h.setDrag(null);
    expect(h.layout()).toBe(fallback);
    h.destroy();
  });
});

it('borrows the turned slot footprint on the first headless preview', () => {
  const store = build('custom');
  store.updateContainerConfig(Z, { fill: false });
  store.setHints(B, { turn: 90, sizing: { w: 'content', h: 'content' } });
  const viewport = { w: 500, h: 300 };
  const natural = new Map([[B, { w: 120, h: 40 }]]);
  const draw = (preview?: HostPreview) =>
    runStrategyForContainer(
      store,
      Z,
      viewport,
      stripStrategy,
      undefined,
      preview,
      natural,
      undefined,
      undefined,
      undefined,
      STRIP,
    );
  const first = draw(splitOntoB);
  expect(first.isPreview).toBe(true);
  expect(first.placements.get(A)?.w).toBe(40);
  draw();
  expect(draw(splitOntoB).placements).toEqual(first.placements);
});

it('uses an attached registry for unhosted child limits in headless previews', () => {
  const store = build();
  store.ensureContainer(B, 'nested', {});
  const child = asNodeId('child');
  store.registerNode(createNode({ id: child, parentId: B }));
  store.showNode(child);
  const nested = { ...stripStrategy, limits: () => ({ min: { w: 140 } }) };
  const h = host(store, new Map([...STRIP, ['nested', nested as never]]));
  const draw = (preview?: HostPreview) =>
    runStrategyForContainer(store, Z, { w: 200, h: 150 }, stripStrategy, undefined, preview);
  expect(draw().placements.get(B)?.w).toBe(140);
  const preview = draw({ insertId: 'a', cursor: { x: 190, y: 5 }, insertIndex: 1 });
  expect(preview.isPreview).toBe(true);
  expect(preview.placements.get(B)?.w).toBe(140);
  h.destroy();
});
