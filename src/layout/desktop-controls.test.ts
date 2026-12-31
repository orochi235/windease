import { describe, expect, it } from 'vitest';
import { createNode } from '../constructors.js';
import { nodeToLayoutItem } from '../layout-node-adapter.js';
import type { Affordance, LayoutItem, Size } from '../layout-types.js';
import { asNodeId } from '../node.js';
import { Store } from '../store/index.js';
import { dispatchStrategyAffordance } from '../test-utils/dispatch-strategy-affordance.js';
import { checkStrategyConfig } from './config-check.js';
import { desktopStrategy } from './desktop/index.js';
import { dispatchControl } from './desktop-controls.js';
import { shelfStrategy } from './shelf.js';

const Z = asNodeId('z');
const CONTAINER = { w: 400, h: 300 };

interface Win {
  id: string;
  placement?: Record<string, unknown>;
  maxSize?: Size;
  minSize?: Size;
}

function desktop(config: Record<string, unknown>, wins: Win[], s = new Store()): Store {
  s.registerNode(createNode({ kind: 'zone', id: Z, container: { strategyId: 'desktop', config } }));
  for (const { id, placement = {}, maxSize, minSize } of wins) {
    const nid = asNodeId(id);
    const hints: Record<string, Size> = { preferredSize: { w: 100, h: 80 } };
    if (maxSize) hints.maxSize = maxSize;
    if (minSize) hints.minSize = minSize;
    s.registerNode(createNode({ kind: 'window', id: nid, parentId: Z, placement, hints }));
    s.showNode(nid);
  }
  return s;
}

const strategy = desktopStrategy();
const itemsOf = (s: Store): LayoutItem[] => s.getChildren(Z).map((n) => nodeToLayoutItem(n));
const optionsOf = (s: Store) => (s.getNode(Z)?.container?.config ?? {}) as Record<string, unknown>;
const layoutOf = (s: Store, container = CONTAINER) => {
  const items = itemsOf(s);
  const options = optionsOf(s);
  return strategy.layout({
    items,
    container,
    state: strategy.initialState(items, options),
    options,
  });
};
const clicks = (s: Store) => layoutOf(s).affordances.filter((a) => a.kind === 'click');
const affordance = (s: Store, id: string, container = CONTAINER): Affordance => {
  const aff = layoutOf(s, container).affordances.find((a) => a.id === id);
  if (!aff) throw new Error(`no affordance ${id}`);
  return aff;
};
const send = (
  s: Store,
  id: string,
  kind: 'click' | 'drag',
  payload = {},
  container = CONTAINER,
  drawn = affordance(s, id, container),
) =>
  dispatchStrategyAffordance(strategy, {
    event: { affordanceId: id, kind, payload },
    affordance: drawn,
    store: s,
    parentId: Z,
    container,
    options: optionsOf(s),
    items: itemsOf(s),
  });
const placementOf = (s: Store, id: string) => s.getNode(asNodeId(id))?.membership?.placement ?? {};

describe('desktop window controls', () => {
  it('draws no boxes unless asked, and leaves the band alone', () => {
    const s = desktop({ drag: true }, [{ id: 'a', placement: { x: 10, y: 20 } }]);
    expect(clicks(s)).toEqual([]);
    expect(affordance(s, 'desktop:drag:a').rect).toEqual({ x: 10, y: 20, z: 1, w: 100, h: 22 });
  });

  it('offers close and minimize when the north edge fills the title band', () => {
    const s = desktop({ resizable: ['n'], handleSize: 6, controls: ['close', 'minimize'] }, [
      { id: 'a', placement: { size: { w: 200, h: 100 } } },
    ]);
    expect(affordance(s, 'desktop:close:a').rect).toMatchObject({ y: 0, w: 6, h: 6 });
    expect(affordance(s, 'desktop:minimize:a').rect).toMatchObject({ y: 0, w: 6, h: 6 });
  });

  it('keeps minimizable as one minimize box at the band end', () => {
    const s = desktop({ minimizable: true }, [{ id: 'a', placement: { x: 10, y: 20 } }]);
    expect(clicks(s)).toEqual([
      {
        id: 'desktop:minimize:a',
        kind: 'click',
        action: 'minimize',
        rect: { x: 88, y: 20, z: 1, w: 22, h: 22 },
        cursor: 'pointer',
        label: 'minimize',
        childId: 'a',
      },
    ]);
  });

  it('packs the listed boxes against the end in order', () => {
    const s = desktop({ controls: ['close', 'minimize', 'zoom'] }, [
      { id: 'a', placement: { x: 10, y: 20 } },
    ]);
    expect(clicks(s).map((a) => [a.id, a.rect.x, a.label])).toEqual([
      ['desktop:close:a', 44, 'close'],
      ['desktop:minimize:a', 66, 'minimize'],
      ['desktop:zoom:a', 88, 'zoom'],
    ]);
  });

  it.each(['start', 'end'])(
    'leaves a narrow draggable band reachable with controls at the %s',
    (controlsSide) => {
      const store = desktop({ drag: true, controlsSide, controls: ['close', 'minimize', 'zoom'] }, [
        { id: 'a', placement: { size: { w: 66, h: 80 } } },
      ]);
      const drag = affordance(store, 'desktop:drag:a').rect;
      const controls = clicks(store).map((a) => a.rect);
      expect(controls).toHaveLength(3);
      expect(controls.reduce((sum, rect) => sum + rect.w, 0)).toBeLessThan(drag.w);
      const uncovered =
        controlsSide === 'start'
          ? drag.x + drag.w - (controls[2]!.x + controls[2]!.w)
          : controls[0]!.x - drag.x;
      expect(uncovered).toBeGreaterThan(0);
    },
  );

  it("packs them against the start with controlsSide: 'start'", () => {
    const s = desktop({ controls: ['close', 'minimize', 'zoom'], controlsSide: 'start' }, [
      { id: 'a', placement: { x: 10, y: 20 } },
    ]);
    expect(clicks(s).map((a) => a.rect.x)).toEqual([10, 32, 54]);
  });

  it.each(['start', 'end'])('keeps the resize corner clear at the %s', (controlsSide) => {
    const s = desktop({ resizable: true, controls: ['close'], controlsSide }, [
      { id: 'a', placement: { x: 10, y: 20, size: { w: 200, h: 100 } } },
    ]);
    const edge = controlsSide === 'start' ? 'nw' : 'ne';
    const corner = affordance(s, `desktop:resize:${edge}:a`).rect;
    const close = affordance(s, 'desktop:close:a').rect;
    if (controlsSide === 'start') expect(close.x).toBe(corner.x + corner.w);
    else expect(close.x + close.w).toBe(corner.x);
  });

  it('fits the title control beside the narrowed corners on a compact window', () => {
    const s = desktop({ resizable: true, controls: ['close'] }, [
      { id: 'a', placement: { size: { w: 24, h: 80 } } },
    ]);
    const corner = affordance(s, 'desktop:resize:ne:a').rect;
    const close = affordance(s, 'desktop:close:a').rect;
    expect(close.x + close.w).toBeLessThanOrEqual(corner.x);
    expect(close.y).toBeLessThan(corner.y + corner.h);
    expect(close).toMatchObject({ h: 12, w: 12 });
  });

  it('leaves the north edge clear when the controls fill its whole width', () => {
    const s = desktop({ resizable: true, controls: ['close', 'minimize', 'zoom'] }, [
      { id: 'a', placement: { size: { w: 60, h: 80 } } },
    ]);
    const north = affordance(s, 'desktop:resize:n:a').rect;
    expect(clicks(s)).toHaveLength(3);
    for (const control of clicks(s))
      expect(control.rect.y).toBeGreaterThanOrEqual(north.y + north.h);
  });

  it('preserves an unpublished host resize when the displayed window still looks zoomed', () => {
    const s = desktop(
      { controls: ['zoom'], drag: true, clamp: 'all' },
      [{ id: 'a', placement: { x: 30, y: 40, size: { w: 100, h: 80 } } }],
      new Store({ throttle: { notifyMs: 250 } }),
    );
    s.flushNow();
    send(s, 'desktop:zoom:a', 'click');
    s.flushNow();
    expect(placementOf(s, 'a').size).toEqual(CONTAINER);
    s.patchPlacement(asNodeId('a'), { size: { w: 200, h: 120 } });
    expect(placementOf(s, 'a').size).toEqual(CONTAINER);
    send(s, 'desktop:drag:a', 'drag', { dx: 50, dy: 25 });
    const actual = s.truth.getNode(asNodeId('a'))?.membership?.placement;
    expect(actual).toMatchObject({ x: 50, y: 25, size: { w: 200, h: 120 } });
    expect(actual?.zoomRecord).toBeUndefined();
  });

  it("lets a window's placement.controls override the config, and [] turn them off", () => {
    const s = desktop({ minimizable: true }, [
      { id: 'a', placement: { x: 0, y: 0, controls: [] } },
      { id: 'b', placement: { x: 0, y: 100, controls: ['zoom'] } },
      { id: 'c', placement: { x: 200, y: 0 } },
    ]);
    expect(clicks(s).map((a) => a.id)).toEqual(['desktop:zoom:b', 'desktop:minimize:c']);
  });

  it('drops unknown and repeated entries', () => {
    const s = desktop({ controls: ['zoom', 'shut', 'zoom'] }, [{ id: 'a', placement: {} }]);
    expect(clicks(s).map((a) => a.id)).toEqual(['desktop:zoom:a']);
  });

  it('shares a narrow band between the boxes', () => {
    const s = desktop({ controls: ['close', 'zoom'] }, [
      { id: 'a', placement: { x: 0, y: 0, size: { w: 30, h: 80 } } },
    ]);
    expect(clicks(s).map((a) => a.rect)).toEqual([
      { x: 0, y: 0, z: 1, w: 15, h: 15 },
      { x: 15, y: 0, z: 1, w: 15, h: 15 },
    ]);
  });

  it('restores an iconified window from its icon when controls lists minimize', () => {
    const iconic = desktopStrategy(shelfStrategy);
    const s = desktop({ minimize: 'icon', controls: ['minimize'] }, [
      { id: 'a', placement: { minimized: true } },
    ]);
    const items = itemsOf(s);
    const options = optionsOf(s);
    const r = iconic.layout({
      items,
      container: CONTAINER,
      state: iconic.initialState(items, options),
      options,
    });
    expect(r.affordances.find((a) => a.id === 'desktop:minimize:a')?.label).toBe('restore');
  });

  it('validates controls and controlsSide, and notes that controls outranks minimizable', () => {
    const check = (config: Record<string, unknown>) =>
      checkStrategyConfig('desktop', config, strategy.configSpec ?? {}, strategy.configConflicts);
    expect(check({ controls: ['close'], controlsSide: 'start' })).toEqual([]);
    expect(check({ controls: ['clsoe'] })[0]).toContain('"clsoe"');
    expect(check({ controlsSide: 'left' })[0]).toContain("'start' | 'end'");
    expect(check({ controls: ['zoom'], minimizable: true })).toEqual([
      "desktop: config 'minimizable' is ignored when 'controls' is set",
    ]);
  });
});

describe('desktop close box', () => {
  const closing = (lock?: Record<string, boolean>) => {
    const s = desktop({ controls: ['close'] }, [{ id: 'a', placement: { x: 0, y: 0 } }]);
    // Drawn before the lock, which withholds the box: a press on it can still arrive.
    const drawn = affordance(s, 'desktop:close:a');
    if (lock) s.setLock(asNodeId('a'), lock);
    const heard: unknown[] = [];
    s.events.on('node.closeRequested', (e) => heard.push(e));
    send(s, 'desktop:close:a', 'click', {}, CONTAINER, drawn);
    return { s, heard };
  };

  it('asks the host to close the window, and changes nothing itself', () => {
    const { s, heard } = closing();
    expect(heard).toEqual([{ id: 'a', parentId: 'z' }]);
    expect(s.getNode(asNodeId('a'))?.lifecycle.state).toBe('visible');
  });

  it('refuses a box drawn before lock.destroy or lock.hide', () => {
    expect(closing({ destroy: true }).heard).toEqual([]);
    expect(closing({ hide: true }).heard).toEqual([]);
  });
});

describe('desktop zoom box', () => {
  it('fills the desktop and saves the rect it replaced; a second press restores it', () => {
    const s = desktop({ controls: ['zoom'] }, [{ id: 'a', placement: { x: 30, y: 40 } }]);
    send(s, 'desktop:zoom:a', 'click');
    expect(placementOf(s, 'a')).toEqual({
      x: 0,
      y: 0,
      size: { w: 400, h: 300 },
      zoomRecord: {
        wrote: { x: 0, y: 0, size: { w: 400, h: 300 } },
        prior: { x: 30, y: 40, size: null },
      },
    });
    expect(layoutOf(s).placements.get('a')).toEqual({ x: 0, y: 0, z: 1, w: 400, h: 300 });
    expect(affordance(s, 'desktop:zoom:a').label).toBe('restore size');
    send(s, 'desktop:zoom:a', 'click');
    expect(placementOf(s, 'a')).toEqual({ x: 30, y: 40 });
    expect(affordance(s, 'desktop:zoom:a').label).toBe('zoom');
  });

  it('holds a move-locked cascade sibling while another window zooms', () => {
    const s = desktop({ controls: ['zoom'], cascade: 24 }, [{ id: 'a' }, { id: 'b' }]);
    s.setLock(asNodeId('b'), { move: true });
    expect(layoutOf(s).placements.get('b')).toMatchObject({ x: 24, y: 24 });

    send(s, 'desktop:zoom:a', 'click');

    expect(layoutOf(s).placements.get('a')).toMatchObject({ x: 0, y: 0, w: 400, h: 300 });
    expect(layoutOf(s).placements.get('b')).toMatchObject({ x: 24, y: 24 });
  });

  it('returns a zoomed window and its sibling to their cascade slots', () => {
    const s = desktop({ controls: ['zoom'], cascade: 24 }, [
      { id: 'a', placement: { size: { w: 150, h: 90 } } },
      { id: 'b' },
    ]);
    expect(layoutOf(s).placements.get('b')).toMatchObject({ x: 24, y: 24 });
    send(s, 'desktop:zoom:a', 'click');
    expect(placementOf(s, 'a').zoomRecord).toMatchObject({
      prior: { x: 0, y: 0, size: { w: 150, h: 90 }, cascaded: true },
    });
    expect(layoutOf(s).placements.get('b')).toMatchObject({ x: 24, y: 24 });
    send(s, 'desktop:zoom:a', 'click');
    expect(placementOf(s, 'a')).toEqual({ size: { w: 150, h: 90 } });
    expect(layoutOf(s).placements.get('a')).toMatchObject({ x: 0, y: 0, w: 150, h: 90 });
    expect(layoutOf(s).placements.get('b')).toMatchObject({ x: 24, y: 24 });
  });

  it('keeps a footprint reserved before the zoom', () => {
    const reserved = { size: { w: 150, h: 90 }, desktopCascade: { w: 200, h: 90 } };
    const s = desktop({ controls: ['zoom'] }, [{ id: 'a', placement: reserved }]);
    send(s, 'desktop:zoom:a', 'click');
    expect(placementOf(s, 'a').desktopCascade).toEqual({ w: 200, h: 90 });
    send(s, 'desktop:zoom:a', 'click');
    expect(placementOf(s, 'a')).toEqual(reserved);
  });

  it.each(['x', 'y'] as const)('restores the independently stored %s coordinate', (axis) => {
    const other = axis === 'x' ? 'y' : 'x';
    const s = desktop({ controls: ['zoom'] }, [{ id: 'a', placement: { [axis]: 120 } }]);
    send(s, 'desktop:zoom:a', 'click');
    send(s, 'desktop:zoom:a', 'click');
    expect(placementOf(s, 'a')).toEqual({ [axis]: 120 });
    s.patchPlacement(asNodeId('a'), { [other]: 40 });
    expect(layoutOf(s).placements.get('a')).toMatchObject({ [axis]: 120, [other]: 40 });
  });

  it("stops at the window's maxSize", () => {
    const s = desktop({ controls: ['zoom'] }, [
      { id: 'a', placement: { x: 30, y: 40 }, maxSize: { w: 250, h: 1000 } },
    ]);
    send(s, 'desktop:zoom:a', 'click');
    expect(placementOf(s, 'a').size).toEqual({ w: 250, h: 300 });
  });

  it('refuses a stale zoom affordance under lock.move or lock.resize', () => {
    for (const lock of [{ move: true }, { resize: true }]) {
      const s = desktop({ controls: ['zoom'] }, [{ id: 'a', placement: { x: 30, y: 40 } }]);
      const saved = affordance(s, 'desktop:zoom:a');
      s.setLock(asNodeId('a'), lock);
      dispatchStrategyAffordance(strategy, {
        event: { affordanceId: saved.id, kind: 'click', payload: {} },
        affordance: saved,
        store: s,
        parentId: Z,
        container: CONTAINER,
        options: optionsOf(s),
        items: itemsOf(s),
      });
      expect(placementOf(s, 'a')).toEqual({ x: 30, y: 40 });
    }
  });

  it('unshades a minimized window it zooms', () => {
    const s = desktop({ controls: ['zoom'] }, [
      { id: 'a', placement: { x: 30, y: 40, minimized: true } },
    ]);
    send(s, 'desktop:zoom:a', 'click');
    expect(placementOf(s, 'a').minimized).toBeUndefined();
    expect(layoutOf(s).placements.get('a')?.h).toBe(300);
  });

  it('keeps single side resize strips clear of the title control', () => {
    for (const [edge, side] of [
      ['w', 'start'],
      ['e', 'end'],
    ] as const) {
      const store = desktop({ controls: ['close'], resizable: [edge], controlsSide: side }, [
        { id: 'a', placement: { x: 10, y: 10, size: { w: 200, h: 100 } } },
      ]);
      const handle = affordance(store, `desktop:resize:${edge}:a`).rect;
      const control = affordance(store, 'desktop:close:a').rect;
      if (edge === 'w') expect(control.x).toBeGreaterThanOrEqual(handle.x + handle.w);
      else expect(control.x + control.w).toBeLessThanOrEqual(handle.x);
    }
  });

  it('keeps the south resize strip clear on a short window', () => {
    const store = desktop({ controls: ['close'], resizable: ['s'] }, [
      { id: 'a', placement: { x: 10, y: 10, size: { w: 100, h: 20 } } },
    ]);
    const handle = affordance(store, 'desktop:resize:s:a').rect;
    const control = affordance(store, 'desktop:close:a').rect;
    expect(control.y + control.h).toBeLessThanOrEqual(handle.y);
  });

  it.each([
    ['sw', 'start'],
    ['se', 'end'],
  ])('fits controls beside a %s resize corner on a short window', (edge, controlsSide) => {
    const store = desktop(
      {
        controls: ['close', 'minimize'],
        controlsSide,
        handleSize: 22,
        edgeSize: 10,
        resizable: ['n', edge],
      },
      [{ id: 'a', placement: { x: 10, y: 10, size: { w: 200, h: 20 } } }],
    );
    const corner = affordance(store, `desktop:resize:${edge}:a`).rect;
    const north = affordance(store, 'desktop:resize:n:a').rect;
    expect(clicks(store)).toHaveLength(2);
    for (const { rect } of clicks(store)) {
      expect(rect).toMatchObject({ w: 10, h: 10 });
      expect(rect.y).toBeGreaterThanOrEqual(north.y + north.h);
      if (controlsSide === 'start') expect(rect.x).toBeGreaterThanOrEqual(corner.x + corner.w);
      else expect(rect.x + rect.w).toBeLessThanOrEqual(corner.x);
    }
  });

  it('unshades a zoomed window when restoring its original size', () => {
    const store = desktop({ controls: ['zoom', 'minimize'] }, [
      { id: 'a', placement: { x: 30, y: 40, size: { w: 150, h: 90 } } },
    ]);
    send(store, 'desktop:zoom:a', 'click');
    send(store, 'desktop:minimize:a', 'click');
    expect(placementOf(store, 'a').minimized).toBe(true);
    send(store, 'desktop:zoom:a', 'click');
    expect(placementOf(store, 'a').minimized).toBeUndefined();
    expect(layoutOf(store).placements.get('a')).toMatchObject({ x: 30, y: 40, w: 150, h: 90 });
  });

  it('restores the stored position of a temporarily clamped window', () => {
    const store = desktop({ controls: ['zoom'], clamp: 'all' }, [
      { id: 'a', placement: { x: 500, y: 40, size: { w: 200, h: 90 } } },
    ]);
    expect(layoutOf(store).placements.get('a')?.x).toBe(200);
    send(store, 'desktop:zoom:a', 'click');
    send(store, 'desktop:zoom:a', 'click');
    expect(placementOf(store, 'a').x).toBe(500);
    expect(layoutOf(store, { w: 900, h: 300 }).placements.get('a')?.x).toBe(500);
  });

  it('counts a window resized since as unzoomed, so the next press zooms again', () => {
    const s = desktop({ controls: ['zoom'] }, [{ id: 'a', placement: { x: 30, y: 40 } }]);
    send(s, 'desktop:zoom:a', 'click');
    s.patchPlacement(asNodeId('a'), { size: { w: 200, h: 100 } });
    expect(affordance(s, 'desktop:zoom:a').label).toBe('zoom');
    send(s, 'desktop:zoom:a', 'click');
    expect(placementOf(s, 'a').zoomRecord).toMatchObject({
      prior: { x: 0, y: 0, size: { w: 200, h: 100 } },
    });
  });

  it('restores the size when the title band is dragged, keeping the pointer on the band', () => {
    const s = desktop({ controls: ['zoom'], drag: true }, [
      { id: 'a', placement: { x: 30, y: 40 } },
    ]);
    send(s, 'desktop:zoom:a', 'click');
    // The pointer at the middle of the 400px band, 5 below where it was pressed.
    send(s, 'desktop:drag:a', 'drag', { dx: 10, dy: 5, point: { x: 200, y: 15 } });
    expect(placementOf(s, 'a')).toEqual({ x: 152.5, y: 5 });
  });

  it('keeps a diagonal grab inside the band of a short restored window', () => {
    const store = desktop({ controls: ['zoom'], drag: true }, [
      { id: 'a', placement: { x: 30, y: 40, size: { w: 150, h: 12 } } },
    ]);
    send(store, 'desktop:zoom:a', 'click');
    send(store, 'desktop:drag:a', 'drag', { dx: 12, dy: 32, point: { x: 200, y: 50 } });
    const frame = layoutOf(store).placements.get('a')!;
    expect(frame.h).toBe(12);
    expect(frame.y).toBeCloseTo(50 - (18 / 22) * 12);
    expect(frame.y + frame.h).toBeGreaterThan(50);
  });

  it('keeps the grip in the visible band when dragging a shaded zoomed window', () => {
    const store = desktop(
      { controls: ['zoom', 'minimize'], drag: true, handleSize: 32, shadeHeight: 16 },
      [{ id: 'a', placement: { x: 30, y: 40, size: { w: 150, h: 90 } } }],
    );
    send(store, 'desktop:zoom:a', 'click');
    send(store, 'desktop:minimize:a', 'click');
    send(store, 'desktop:drag:a', 'drag', { dx: 0, dy: 70, point: { x: 200, y: 82 } });
    const frame = layoutOf(store).placements.get('a')!;
    expect(frame.h).toBe(16);
    expect(frame.y).toBeCloseTo(70);
  });

  it('keeps x fixed when a vertical-only drag restores a zoomed window', () => {
    const s = desktop({ controls: ['zoom'], drag: 'y' }, [{ id: 'a' }]);
    send(s, 'desktop:zoom:a', 'click');
    send(s, 'desktop:drag:a', 'drag', { dx: 5, dy: 20, point: { x: 200, y: 30 } });
    expect(placementOf(s, 'a')).toEqual({ x: 0, y: 20, desktopCascade: { w: 100, h: 80 } });
  });

  it.each([
    ['a keyword', 'auto', undefined],
    ['an array', [150, 90], undefined],
    ['null axes', { w: null, h: null }, undefined],
    ['one usable axis', { w: 150, h: null }, { w: 150 }],
  ])('restores a window whose stored size is %s', (_name, size, restored) => {
    const s = desktop({ controls: ['zoom'], drag: true }, [
      { id: 'a', placement: { x: 30, y: 40, size } },
    ]);
    const before = layoutOf(s).placements.get('a');
    send(s, 'desktop:zoom:a', 'click');
    expect(affordance(s, 'desktop:zoom:a').label).toBe('restore size');
    send(s, 'desktop:zoom:a', 'click');
    expect(layoutOf(s).placements.get('a')).toEqual(before);
    expect(placementOf(s, 'a')).toEqual({ x: 30, y: 40, ...(restored ? { size: restored } : {}) });

    send(s, 'desktop:zoom:a', 'click');
    send(s, 'desktop:drag:a', 'drag', { dx: 8, dy: 0 });
    expect(layoutOf(s).placements.get('a')).toMatchObject({ w: before?.w, h: before?.h });
    expect(placementOf(s, 'a').zoomRecord).toBeUndefined();
  });

  it('does not zoom to an unplaceable viewport', () => {
    const s = desktop({ controls: ['zoom'] }, [{ id: 'a', placement: { x: 30, y: 40 } }]);
    dispatchControl(s, 'desktop:zoom:a', () => layoutOf(s).placements.get('a'), { w: 0, h: 300 });
    expect(placementOf(s, 'a')).toEqual({ x: 30, y: 40 });
  });

  it('restores from the band corner on a keyboard drag, which has no pointer', () => {
    const s = desktop({ controls: ['zoom'], drag: true }, [
      { id: 'a', placement: { x: 30, y: 40 } },
    ]);
    send(s, 'desktop:zoom:a', 'click');
    send(s, 'desktop:drag:a', 'drag', { dx: 8, dy: 0 });
    expect(placementOf(s, 'a')).toEqual({ x: 8, y: 0 });
  });

  it('only moves a zoomed window under lock.resize', () => {
    const s = desktop({ controls: ['zoom'], drag: true }, [
      { id: 'a', placement: { x: 30, y: 40 } },
    ]);
    send(s, 'desktop:zoom:a', 'click');
    s.setLock(asNodeId('a'), { resize: true });
    send(s, 'desktop:drag:a', 'drag', { dx: 8, dy: 0 });
    expect(placementOf(s, 'a')).toMatchObject({ x: 8, y: 0, size: { w: 400, h: 300 } });
  });

  it.each([
    ['open', {}, 450],
    ['shaded', { minimized: true }, 24],
  ])('keeps a resize-locked zoomed window that is %s at its displayed size', (_n, shade, h) => {
    const larger = { w: 600, h: 450 };
    const s = desktop({ controls: ['zoom'], drag: true, shadeHeight: 24 }, [
      { id: 'a', placement: { x: 30, y: 40 } },
    ]);
    send(s, 'desktop:zoom:a', 'click');
    s.patchPlacement(asNodeId('a'), shade);
    s.setLock(asNodeId('a'), { resize: true });
    for (const x of [8, 16]) {
      send(s, 'desktop:drag:a', 'drag', { dx: 8, dy: 0 }, larger);
      expect(layoutOf(s, larger).placements.get('a')).toMatchObject({ x, y: 0, w: 600, h });
    }
    s.setLock(asNodeId('a'), { resize: false });
    s.patchPlacement(asNodeId('a'), { minimized: undefined });
    send(s, 'desktop:zoom:a', 'click', {}, larger);
    expect(placementOf(s, 'a')).toEqual({ x: 30, y: 40 });
  });

  it('clamps a resize-locked zoomed window by the size it shows', () => {
    const larger = { w: 600, h: 450 };
    const s = desktop({ controls: ['zoom'], drag: true, clamp: 'all' }, [
      { id: 'a', placement: { x: 30, y: 40 } },
    ]);
    send(s, 'desktop:zoom:a', 'click');
    s.setLock(asNodeId('a'), { resize: true });
    send(s, 'desktop:drag:a', 'drag', { dx: 50, dy: 50 }, larger);
    expect(placementOf(s, 'a')).toMatchObject({ x: 0, y: 0 });
    expect(layoutOf(s, larger).placements.get('a')).toMatchObject({ x: 0, y: 0, ...larger });
  });

  it('keeps the displayed height when an east resize leaves zoom', () => {
    const s = desktop({ controls: ['zoom'], resizable: true }, [{ id: 'a' }]);
    send(s, 'desktop:zoom:a', 'click');
    const smaller = { w: 350, h: 250 };
    send(s, 'desktop:resize:e:a', 'drag', { dx: -50 }, smaller);
    expect(layoutOf(s, smaller).placements.get('a')).toMatchObject({ w: 300, h: 250 });
  });

  it('uses the window edge through a reversal when the resize grip gets thinner', () => {
    const s = desktop({ resizable: ['e'], edgeSize: 20 }, [
      { id: 'a', placement: { x: 0, y: 0, size: { w: 40, h: 80 } }, minSize: { w: 8, h: 8 } },
    ]);
    const grip = 'desktop:resize:e:a';
    const edgeGrabOffset = { x: -10, y: 0 };
    send(s, grip, 'drag', { dx: -8, point: { x: 22, y: 40 }, edgeGrabOffset });
    expect(layoutOf(s).placements.get('a')?.w).toBe(32);
    send(s, grip, 'drag', { dx: 1, point: { x: 23, y: 40 }, edgeGrabOffset });
    expect(layoutOf(s).placements.get('a')?.w).toBe(33);
  });

  it('drops the record when the window is resized by an edge', () => {
    const s = desktop({ controls: ['zoom'], resizable: true }, [
      { id: 'a', placement: { x: 30, y: 40 } },
    ]);
    send(s, 'desktop:zoom:a', 'click');
    send(s, 'desktop:resize:e:a', 'drag', { dx: -100, dy: 0 });
    expect(placementOf(s, 'a').zoomRecord).toBeUndefined();
    expect(affordance(s, 'desktop:zoom:a').label).toBe('zoom');
  });

  it('drops a stale record on the next drag', () => {
    const s = desktop({ controls: ['zoom'], drag: true }, [
      { id: 'a', placement: { x: 30, y: 40 } },
    ]);
    send(s, 'desktop:zoom:a', 'click');
    s.patchPlacement(asNodeId('a'), { size: { w: 200, h: 100 } });
    send(s, 'desktop:drag:a', 'drag', { dx: 8, dy: 0 });
    expect(placementOf(s, 'a')).toEqual({ x: 8, y: 0, size: { w: 200, h: 100 } });
  });
});
