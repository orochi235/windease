import { describe, expect, it, vi } from 'vitest';
import { preserveStoreOrder } from './child-sort.js';
import { createNode } from './constructors.js';
import { desktopStrategy } from './layout/desktop/index.js';
import { floatingStrategy } from './layout/floating.js';
import { gridStrategy } from './layout/grid/index.js';
import { pageStrategy } from './layout/page.js';
import { asNodeId } from './node.js';
import {
  reconcileChildOrder,
  reconcileContainerConfig,
  reconcileContainerState,
  reconcilePinned,
  reconcilePlacement,
  reconciliationOptionsFor,
} from './reconcile.js';
import { sameConfig } from './same-config.js';
import { Store } from './store/index.js';

const Z = asNodeId('z');

function build(childIds: string[] = ['a', 'b', 'c']): Store {
  const s = new Store();
  s.registerNode(
    createNode({
      kind: 'zone',
      container: { strategyId: 'stack', config: {} },
      id: Z,
    }),
  );
  for (const id of childIds) {
    const nid = asNodeId(id);
    s.registerNode(
      createNode({
        kind: 'panel',
        focus: true,
        id: nid,
        parentId: Z,
      }),
    );
    s.showNode(nid);
  }
  return s;
}

const seen = (ids: string[]) => ids.map((id) => ({ id: asNodeId(id), order: undefined }));
const order = (s: Store) => s.getContainerView(Z)?.childOrder;

describe('reconcile decisions, with no binding present', () => {
  describe('childOrder — preserveStoreOrder', () => {
    it("keeps a user's reorder against a host re-rendering its original order", () => {
      const s = build();
      s.reorderInParent(asNodeId('c'), 0);
      expect(order(s)).toEqual(['c', 'a', 'b']);
      // The host still declares a, b, c -- it never learned about the drop.
      reconcileChildOrder(s, Z, seen(['a', 'b', 'c']), { sort: preserveStoreOrder });
      expect(order(s)).toEqual(['c', 'a', 'b']);
    });

    it('reverts that same reorder under defaultChildSort', () => {
      const s = build();
      s.reorderInParent(asNodeId('c'), 0);
      reconcileChildOrder(s, Z, seen(['a', 'b', 'c']));
      expect(order(s)).toEqual(['a', 'b', 'c']);
    });

    it('still adopts a genuine change to the declared set', () => {
      const s = build(['a', 'b']);
      reconcileChildOrder(s, Z, seen(['a']), { sort: preserveStoreOrder });
      // b went unobserved, so it keeps its store position rather than vanishing.
      expect(order(s)).toEqual(['a', 'b']);
    });
    it('keeps an unobserved child in its store slot between observed ones', () => {
      const s = build();
      reconcileChildOrder(s, Z, seen(['b']), { sort: preserveStoreOrder });
      expect(order(s)).toEqual(['a', 'b', 'c']);
    });

    it("keeps a user's reorder of an observed child past an unobserved one", () => {
      const s = build();
      s.reorderInParent(asNodeId('c'), 0);
      reconcileChildOrder(s, Z, seen(['a', 'c']), { sort: preserveStoreOrder });
      expect(order(s)).toEqual(['c', 'a', 'b']);
    });
  });

  describe('container config — diffed against the last declaration', () => {
    it('matches config keys against own properties', () => {
      const parsed: unknown = JSON.parse('{"__proto__":{}}');
      expect(sameConfig(parsed, { gap: 8 })).toBe(false);
      expect(sameConfig(parsed, { ['__proto__']: {} })).toBe(true);
    });

    const config = (s: Store) => s.getNode(Z)?.container?.config;

    it('writes only the keys whose declared value changed', () => {
      const s = build();
      let declared = reconcileContainerConfig(s, Z, { activeId: 'a', gap: 0 }, {});
      s.setActiveChild(Z, asNodeId('b'));
      declared = reconcileContainerConfig(s, Z, { activeId: 'a', gap: 1 }, declared);
      expect(config(s)).toEqual({ activeId: 'b', gap: 1 });
    });

    it('updates declared row tracks without undoing a live column resize', () => {
      const s = build();
      const prev = { tracks: { cols: [100, 100], rows: [80] } };
      reconcileContainerConfig(s, Z, prev, {});
      s.updateContainerConfig(Z, { tracks: { cols: [120, 80], rows: [80] } });
      reconcileContainerConfig(s, Z, { tracks: { cols: [100, 100], rows: [90] } }, prev);
      expect(config(s)).toEqual({ tracks: { cols: [120, 80], rows: [90] } });
    });

    it('keeps a live column resize when rows are first declared', () => {
      const s = build();
      s.updateContainerConfig(Z, { tracks: { cols: [120, 80] } });
      reconcileContainerConfig(s, Z, { tracks: { rows: [90] } }, undefined);
      expect(config(s)).toEqual({ tracks: { cols: [120, 80], rows: [90] } });
    });

    it('removes only declared axes when the entire tracks declaration is removed', () => {
      const s = build();
      const declaration = { tracks: { rows: [80] } };
      reconcileContainerConfig(s, Z, declaration, {});
      s.updateContainerConfig(Z, { tracks: { cols: [120, 80], rows: [80] } });
      reconcileContainerConfig(s, Z, {}, declaration);
      expect(config(s)).toEqual({ tracks: { cols: [120, 80] } });
    });

    it('does not revive unchanged inner options after the live bag is cleared', () => {
      const s = new Store();
      s.registerNode(createNode({ id: Z, container: { strategyId: 'desktop', config: {} } }));
      const prev = { inner: { cols: 4, gap: 8 } };
      reconcileContainerConfig(s, Z, prev, undefined);
      s.updateContainerConfig(Z, { inner: undefined });
      expect(config(s)).toEqual({});
      reconcileContainerConfig(s, Z, { inner: { cols: 4, gap: 12 } }, prev);
      expect(config(s)).toEqual({ inner: { gap: 12 } });
    });

    it('replaces a live scalar with the full object declaration and no old deletion markers', () => {
      const s = build();
      const previous = { gap: 8, headerSize: 24 };
      reconcileContainerConfig(s, Z, previous, undefined);
      s.updateContainerConfig(Z, 'compact');
      reconcileContainerConfig(s, Z, { gap: 8 }, previous);
      expect(config(s)).toStrictEqual({ gap: 8 });
    });

    it('switches to flat options and carries over gesture keys that have no flat owner', () => {
      const s = build();
      const previous = { inner: { resizable: false, gap: 4 } };
      reconcileContainerConfig(s, Z, previous, undefined);
      s.updateContainerConfig(Z, {
        inner: { resizable: false, gap: 4, tracks: { cols: [120, 80] }, rows: 4, cols: 2 },
        rows: 6,
      });
      reconcileContainerConfig(s, Z, { resizable: true, cols: 3 }, previous);
      expect(config(s)).toStrictEqual({
        resizable: true,
        cols: 3,
        rows: 6,
        tracks: { cols: [120, 80] },
      });
    });

    it('reconciles regular expression patterns and flags without rewriting equal filters', () => {
      const s = build();
      let declared = reconcileContainerConfig(s, Z, { filter: /^inbox/ }, {});
      declared = reconcileContainerConfig(s, Z, { filter: /^archive/ }, declared);
      expect(config(s)).toEqual({ filter: /^archive/ });
      s.updateContainerConfig(Z, { filter: /^archive/i });
      expect(config(s)).toEqual({ filter: /^archive/i });
      const changes = vi.fn();
      s.events.on('container.configChanged', changes);
      s.updateContainerConfig(Z, { filter: /^archive/i });
      expect(changes).not.toHaveBeenCalled();
    });

    it('reconciles dates by value through both declarations and direct updates', () => {
      const s = build();
      const monday = new Date('2026-12-14');
      const tuesday = new Date('2026-12-15');
      const friday = new Date('2026-12-18');
      const prev = reconcileContainerConfig(s, Z, { start: monday }, {});
      reconcileContainerConfig(s, Z, { start: tuesday }, prev);
      expect(config(s)).toEqual({ start: tuesday });
      s.updateContainerConfig(Z, { start: friday });
      expect(config(s)).toEqual({ start: friday });
      expect(sameConfig(friday, new Date(friday.getTime()))).toBe(true);
    });

    it('keeps a whole Date config when changing it directly or through a declaration', () => {
      const s = new Store();
      const monday = new Date('2026-12-14');
      const tuesday = new Date('2026-12-15');
      const friday = new Date('2026-12-18');
      s.registerNode(createNode({ id: Z, container: { strategyId: 'date', config: monday } }));
      s.updateContainerConfig(Z, tuesday);
      expect(config(s)).toBe(tuesday);
      reconcileContainerConfig(s, Z, friday, tuesday);
      expect(config(s)).toBe(friday);
      const changes = vi.fn();
      s.events.on('container.configChanged', changes);
      s.updateContainerConfig(Z, new Date(friday.getTime()));
      expect(changes).not.toHaveBeenCalled();
    });

    it('deletes a key the declaration dropped', () => {
      const s = build();
      const declared = reconcileContainerConfig(s, Z, { gap: 1, headerSize: 24 }, {});
      reconcileContainerConfig(s, Z, { gap: 1 }, declared);
      expect(config(s)).toEqual({ gap: 1 });
    });

    it('removes only declared keys when config is omitted', () => {
      const s = build();
      const declared = reconcileContainerConfig(s, Z, { headerSize: 32 }, {});
      s.setActiveChild(Z, asNodeId('b'));
      reconcileContainerConfig(s, Z, undefined, declared);
      expect(config(s)).toEqual({ activeId: 'b' });
    });

    it('clears an own config key even when the replacement inherits it', () => {
      const s = build();
      const declared = reconcileContainerConfig(s, Z, { constructor: 'square' }, {});
      reconcileContainerConfig(s, Z, {}, declared);
      expect(config(s)).toEqual({});
    });

    it('applies a declaration skipped under arrange once the lock lifts', () => {
      const s = build();
      let declared = reconcileContainerConfig(s, Z, { gap: 0 }, {});
      s.setLock(Z, { arrange: true });
      declared = reconcileContainerConfig(s, Z, { gap: 10 }, declared);
      expect(config(s)).toEqual({ gap: 0 });
      s.setLock(Z, false);
      reconcileContainerConfig(s, Z, { gap: 10 }, declared);
      expect(config(s)).toEqual({ gap: 10 });
    });
  });

  describe('childOrder — skips under arrange', () => {
    it('writes the observed order', () => {
      const s = build();
      reconcileChildOrder(s, Z, seen(['c', 'a', 'b']));
      expect(order(s)).toEqual(['c', 'a', 'b']);
    });

    it('refuses to write while the container is arrange-locked', () => {
      const s = build();
      s.setLock(Z, { arrange: true });
      reconcileChildOrder(s, Z, seen(['c', 'a', 'b']));
      expect(order(s)).toEqual(['a', 'b', 'c']);
    });

    it('fills omitted observed ids in their relative Store order', () => {
      const s = build();
      reconcileChildOrder(s, Z, seen(['c', 'b', 'a']), { sort: () => [asNodeId('b')] });
      expect(order(s)).toEqual(['b', 'a', 'c']);
    });

    it('leaves a pinned child on its exact index', () => {
      const s = build();
      s.setPinned(asNodeId('b'), 1);
      reconcileChildOrder(s, Z, seen(['c', 'a']));
      expect(order(s)?.[1]).toBe('b');
    });

    it('drops ids that are not children of this parent', () => {
      const s = build();
      reconcileChildOrder(s, Z, seen(['c', 'nonsense', 'a', 'b']));
      expect(order(s)).toEqual(['c', 'a', 'b']);
    });

    it('appends children it never observed, in store order', () => {
      const s = build(['a', 'b', 'c']);
      reconcileChildOrder(s, Z, seen(['c']));
      expect(order(s)).toEqual(['c', 'a', 'b']);
    });

    it('counts a child reported twice once, as a double render reports it', () => {
      const s = build();
      s.reorderInParent(asNodeId('c'), 0);
      reconcileChildOrder(s, Z, seen(['a', 'a', 'b', 'b', 'c', 'c']));
      expect(order(s)).toEqual(['a', 'b', 'c']);
    });

    it("takes a repeated child's latest order but keeps its first position", () => {
      const s = build();
      const at = (id: string, o: number) => ({ id: asNodeId(id), order: o });
      reconcileChildOrder(s, Z, [at('a', 0), at('b', 1), at('c', 2), at('a', 9)]);
      expect(order(s)).toEqual(['b', 'c', 'a']);
      reconcileChildOrder(s, Z, [...seen(['c', 'b', 'a']), ...seen(['c'])]);
      expect(order(s)).toEqual(['c', 'b', 'a']);
    });
  });

  describe('pinned — skips under the *parent* arrange lock', () => {
    it('pins to the declared index', () => {
      const s = build();
      reconcilePinned(s, asNodeId('c'), 0);
      expect(s.getPinnedIndex(asNodeId('c'))).toBe(0);
    });

    it('holds the last available slot until the declared pin fits again', () => {
      const s = build();
      const pane = asNodeId('c');
      reconcilePinned(s, pane, 2);
      s.unregisterNode(asNodeId('a'));
      expect(() => reconcilePinned(s, pane, 2)).not.toThrow();
      expect(s.getPinnedIndex(pane)).toBe(1);
      s.registerNode(createNode({ id: asNodeId('a'), parentId: Z }));
      reconcilePinned(s, pane, 2);
      expect(s.getPinnedIndex(pane)).toBe(2);
    });

    it('refuses while the parent is arrange-locked', () => {
      const s = build();
      s.setLock(Z, { arrange: true });
      reconcilePinned(s, asNodeId('c'), 0);
      expect(s.getPinnedIndex(asNodeId('c'))).toBeNull();
    });

    it('uses live membership and policy for a new or relocated pane before publication', () => {
      const s = new Store({ throttle: { notifyMs: 1000 } });
      const p = asNodeId('p');
      const dest = asNodeId('dest');
      const container = { strategyId: 'strip', config: {} };
      s.registerNode(createNode({ id: Z, container }));
      s.registerNode(createNode({ id: dest, container, lock: { arrange: true } }));
      s.registerNode(createNode({ id: p, parentId: Z }));
      expect(s.getNode(p)).toBeUndefined();
      reconcilePinned(s, p, 0);
      expect(s.truth.getPinnedIndex(p)).toBe(0);
      s.flushNow();
      s.moveNode(p, dest);
      expect(s.getNode(p)?.membership?.parentId).toBe(Z);
      expect(() => reconcilePinned(s, p, false)).not.toThrow();
      expect(s.truth.getNode(p)?.membership?.parentId).toBe(dest);
      expect(s.truth.getPinnedIndex(p)).toBe(0);
    });

    it('false unpins', () => {
      const s = build();
      s.setPinned(asNodeId('c'), 0);
      reconcilePinned(s, asNodeId('c'), false);
      expect(s.getPinnedIndex(asNodeId('c'))).toBeNull();
    });
  });

  describe('placement — forces past the lock', () => {
    it('writes size even when the node is resize-locked', () => {
      const s = build();
      const a = asNodeId('a');
      s.setLock(a, { resize: true });
      reconcilePlacement(s, a, { size: { w: 120 } });
      expect(s.getNode(a)?.membership?.placement?.size).toEqual({ w: 120 });
    });

    it('refuses the reserved pinned key', () => {
      const s = build();
      expect(() => reconcilePlacement(s, asNodeId('a'), { pinned: 1 })).toThrow(/pinned/);
    });
  });

  describe('container state — skips under arrange', () => {
    it('writes when unlocked', () => {
      const s = build();
      reconcileContainerState(s, Z, { ratio: 0.7 });
      expect(s.getContainerState(Z)).toEqual({ ratio: 0.7 });
    });

    it('refuses while arrange-locked', () => {
      const s = build();
      s.setLock(Z, { arrange: true });
      reconcileContainerState(s, Z, { ratio: 0.7 });
      expect(s.getContainerState(Z)).toBeUndefined();
    });
  });
});

describe('strategy options written between declarative changes', () => {
  it('ignores dormant flat tracks while reconciling an already nested live config', () => {
    const store = build();
    const scope = reconciliationOptionsFor(desktopStrategy(gridStrategy));
    const flat = { tracks: { rows: [50, 50] } };
    store.updateContainerConfig(Z, { ...flat, inner: { tracks: { cols: [120, 80] } } });
    reconcileContainerConfig(store, Z, { inner: { cols: 2 } }, flat, scope);
    expect(store.truth.getNode(Z)?.container?.config).toEqual({
      inner: { cols: 2, tracks: { cols: [120, 80] } },
    });
  });

  it('preserves a resized track when flattening two wrappers', () => {
    const store = build();
    const scope = reconciliationOptionsFor(desktopStrategy(floatingStrategy(gridStrategy)));
    const nested = { inner: { inner: { resizable: true } } };
    store.updateContainerConfig(Z, {
      inner: { inner: { resizable: true, tracks: { cols: [133, 67] } } },
    });
    reconcileContainerConfig(store, Z, { resizable: true }, nested, scope);
    expect(store.truth.getNode(Z)?.container?.config).toEqual({
      resizable: true,
      tracks: { cols: [133, 67] },
    });
  });

  it('seeds shared flat settings in a newly nested inner scope', () => {
    const store = build();
    const scope = reconciliationOptionsFor(desktopStrategy(gridStrategy));
    const flat = { resizable: true, cols: 2 };
    const nested = { resizable: true, inner: { cols: 2 } };
    store.updateContainerConfig(Z, flat);
    reconcileContainerConfig(store, Z, nested, flat, scope);
    expect(store.truth.getNode(Z)?.container?.config).toEqual({
      resizable: true,
      inner: { cols: 2, resizable: true },
    });
  });

  it('writes an own option key named __proto__ into a nested config', () => {
    const store = build();
    const previous = { inner: { count: 1 } };
    const next = { inner: { ...previous.inner, ['__proto__']: { option: 'value' } } };
    store.updateContainerConfig(Z, previous);
    reconcileContainerConfig(store, Z, next, previous);
    const live = store.truth.getNode(Z)?.container?.config as typeof next;
    expect(Object.getPrototypeOf(live.inner)).toBe(Object.prototype);
    expect(Object.hasOwn(live.inner, '__proto__')).toBe(true);
    expect(Object.getOwnPropertyDescriptor(live.inner, '__proto__')?.value).toEqual({
      option: 'value',
    });
  });

  it('updates an opaque option when the host supplies a new instance', () => {
    class Settings {
      readonly #value: number;
      constructor(value: number) {
        this.#value = value;
      }
      get current() {
        return this.#value;
      }
    }
    const store = build();
    const first = new Settings(1);
    const next = new Settings(2);
    store.updateContainerConfig(Z, { settings: first });
    store.updateContainerConfig(Z, { settings: next });
    expect(sameConfig({ settings: first }, { settings: new Settings(1) })).toBe(false);
    const actual = store.truth.getNode(Z)?.container?.config as { settings: Settings };
    expect(actual.settings).toBe(next);
    expect(actual.settings.current).toBe(2);
  });

  it('keeps a resized declared track when an identical declaration changes scope', () => {
    const store = build();
    const scope = reconciliationOptionsFor(desktopStrategy(gridStrategy));
    const flat = { tracks: { cols: [100, 100] } };
    const nested = { inner: flat };
    reconcileContainerConfig(store, Z, flat, {}, scope);
    store.updateContainerConfig(Z, { tracks: { cols: [120, 80] } });
    reconcileContainerConfig(store, Z, nested, flat, scope);
    expect(store.truth.getNode(Z)?.container?.config).toEqual({
      inner: { tracks: { cols: [120, 80] } },
    });
    store.updateContainerConfig(Z, { inner: { tracks: { cols: [130, 70] } } });
    reconcileContainerConfig(store, Z, flat, nested, scope);
    expect(store.truth.getNode(Z)?.container?.config).toEqual({ tracks: { cols: [130, 70] } });
  });

  it('migrates live track edits within a desktop nested inside a pager', () => {
    const store = build();
    const scope = reconciliationOptionsFor(pageStrategy(desktopStrategy(gridStrategy)));
    const flat = { inner: { resizable: true } };
    const nested = { inner: { inner: { resizable: true } } };
    reconcileContainerConfig(store, Z, flat, {}, scope);
    store.updateContainerConfig(Z, { inner: { resizable: true, tracks: { cols: [133, 67] } } });
    reconcileContainerConfig(store, Z, nested, flat, scope);
    expect(store.truth.getNode(Z)?.container?.config).toEqual({
      inner: { inner: { resizable: true, tracks: { cols: [133, 67] } } },
    });
    reconcileContainerConfig(store, Z, flat, nested, scope);
    expect(store.truth.getNode(Z)?.container?.config).toEqual({
      inner: { resizable: true, tracks: { cols: [133, 67] } },
    });
  });

  it('carries untyped custom options into a nested desktop without moving wrapper keys', () => {
    const store = build();
    const strategy = desktopStrategy({
      name: 'icons',
      layout: () => ({
        placements: new Map(),
        affordances: [],
      }),
    });
    const scope = reconciliationOptionsFor(strategy);
    store.updateContainerConfig(Z, { iconSpacing: 40, iconFrom: 'top-right', accepts: false });
    reconcileContainerConfig(store, Z, { inner: {} }, {}, scope);
    expect(store.truth.getNode(Z)?.container?.config).toEqual({
      inner: { iconSpacing: 40 },
      iconFrom: 'top-right',
      accepts: false,
    });
  });

  it('compares URL config values by their complete URL', () => {
    const store = build();
    const first = new URL('https://example.com/?tiles=a');
    const next = new URL('https://example.com/?tiles=b');
    store.updateContainerConfig(Z, { tiles: first });
    const changed = vi.fn();
    store.events.on('container.configChanged', changed);
    store.updateContainerConfig(Z, { tiles: next });
    store.updateContainerConfig(Z, { tiles: new URL(next.href) });
    expect(store.truth.getNode(Z)?.container?.config).toEqual({ tiles: next });
    expect(changed).toHaveBeenCalledOnce();
  });

  it('moves only forwarded live options and retains independently edited tracks in both directions', () => {
    const store = build();
    const scope = reconciliationOptionsFor(desktopStrategy(gridStrategy));
    const rows = [80, 80];
    const cols = [120, 60];
    const flat = { tracks: { rows }, resizable: true };
    const nested = { inner: flat };
    reconcileContainerConfig(store, Z, flat, {}, scope);
    store.updateContainerConfig(Z, { tracks: { rows, cols }, iconFrom: 'top-right' });
    const previous = reconcileContainerConfig(store, Z, nested, flat, scope);
    expect(store.truth.getNode(Z)?.container?.config).toEqual({
      iconFrom: 'top-right',
      inner: { tracks: { rows, cols }, resizable: true },
    });
    reconcileContainerConfig(store, Z, flat, previous, scope);
    expect(store.truth.getNode(Z)?.container?.config).toEqual({
      iconFrom: 'top-right',
      tracks: { rows, cols },
      resizable: true,
    });
  });

  describe('a setting the desktop and its tiled strategy both read, as inner goes', () => {
    const scope = reconciliationOptionsFor(desktopStrategy(gridStrategy));
    const inner = { overflowMode: 'unplaced' };
    const settle = (
      declared: Record<string, unknown>,
      live: Record<string, unknown>,
      next: Record<string, unknown>,
    ) => {
      const store = build();
      const previous = reconcileContainerConfig(store, Z, { ...declared, inner }, {}, scope);
      store.updateContainerConfig(Z, live);
      reconcileContainerConfig(store, Z, next, previous, scope);
      return store.truth.getNode(Z)?.container?.config;
    };
    const clip = { overflowMode: 'clip' };
    const scroll = { overflowMode: 'scroll' };

    it('keeps the live value of an unchanged outer declaration', () => {
      expect(settle(clip, scroll, clip)).toEqual(scroll);
    });

    it('writes an outer declaration that changes in the same render', () => {
      const wrap = { overflowMode: 'visible' };
      expect(settle(clip, scroll, wrap)).toEqual(wrap);
    });

    it('deletes it when the outer declaration goes too', () => {
      expect(settle(clip, scroll, {})).toEqual({});
    });

    it('keeps a live outer value nothing declared', () => {
      expect(settle({}, scroll, {})).toEqual(scroll);
    });

    it('keeps a live value in a desktop nested in another', () => {
      const nested = reconciliationOptionsFor(desktopStrategy(desktopStrategy(gridStrategy)));
      for (const declared of [clip, {}]) {
        const store = build();
        const before = { inner: { ...declared, inner } };
        const previous = reconcileContainerConfig(store, Z, before, {}, nested);
        store.updateContainerConfig(Z, { inner: { ...scroll, inner } });
        reconcileContainerConfig(store, Z, { ...declared }, previous, nested);
        expect(store.truth.getNode(Z)?.container?.config).toEqual(scroll);
      }
    });
  });

  it('retains undecorated live fields in a nested-only pager when the declaration removes inner', () => {
    const store = build();
    const scope = reconciliationOptionsFor(pageStrategy(gridStrategy));
    const previous = { inner: { resizable: true } };
    reconcileContainerConfig(store, Z, previous, {}, scope);
    store.updateContainerConfig(Z, { inner: { resizable: true, tracks: { cols: [130, 70] } } });
    reconcileContainerConfig(store, Z, {}, previous, scope);
    expect(store.truth.getNode(Z)?.container?.config).toEqual({
      inner: { tracks: { cols: [130, 70] } },
    });
  });

  it('compares and reconciles Map and Set values', () => {
    const store = build();
    const before = { widths: new Map([['a', 120]]), visible: new Set(['a']) };
    const next = { widths: new Map([['a', 240]]), visible: new Set(['b']) };
    reconcileContainerConfig(store, Z, before, {});
    reconcileContainerConfig(store, Z, next, before);
    expect(store.truth.getNode(Z)?.container?.config).toEqual(next);
    expect(sameConfig(next, { widths: new Map([['a', 240]]), visible: new Set(['b']) })).toBe(true);
    expect(sameConfig(next, { ...next, visible: {} })).toBe(false);
  });

  it('keeps the same parent record when colliding declared pins resolve to their existing slots', () => {
    const store = build(['left', 'right']);
    reconcilePinned(store, asNodeId('left'), 0);
    reconcilePinned(store, asNodeId('right'), 0);
    const before = store.truth.getNode(Z);
    expect(store.getPinnedIndex(asNodeId('right'))).toBe(1);
    reconcilePinned(store, asNodeId('right'), 0);
    expect(store.truth.getNode(Z)).toBe(before);
  });
});
