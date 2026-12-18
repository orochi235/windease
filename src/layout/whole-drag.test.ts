import { describe, expect, it } from 'vitest';
import { createNode } from '../constructors.js';
import { ContainerHost } from '../container-host/index.js';
import type { LayoutEvent, LayoutItem, LayoutStrategy, Rect } from '../layout-types.js';
import { asNodeId } from '../node.js';
import { Store } from '../store/index.js';
import { desktopStrategy } from './desktop/index.js';
import { stripStrategy } from './strip/index.js';
import { swell, tilt, warp } from './warp.js';

type Any = LayoutStrategy<unknown, string, unknown>;
type Config = Record<string, unknown>;
interface Pane {
  id: string;
  placement: Config;
  hints?: NonNullable<LayoutItem['hints']>;
}

const Z = asNodeId('z');
const BOX = { w: 600, h: 400 };
const OFF_CENTER = { x: 3, y: 2 };

/** Presses the handle `id` and walks the pointer to each offset from the press. */
function walk(
  strategy: Any,
  config: Config,
  panes: Pane[],
  id: string,
  path: [number, number][],
  click?: string,
) {
  const store = new Store();
  store.registerNode(createNode({ kind: 'zone', id: Z, container: { strategyId: 's', config } }));
  for (const pane of panes) {
    const nid = asNodeId(pane.id);
    store.registerNode(
      createNode({
        kind: 'panel',
        id: nid,
        parentId: Z,
        placement: pane.placement,
        ...(pane.hints ? { hints: pane.hints } : {}),
      }),
    );
    store.showNode(nid);
  }
  const host = new ContainerHost(store, Z, new Map([['s', strategy]]));
  host.setViewport(BOX);
  if (click) host.dispatchAffordance({ affordanceId: click, kind: 'click', payload: {} });
  const handle = host.layout().affordances.find((a) => a.id === id)!;
  const { x, y, w, h } = handle.rect;
  const press = { x: x + w / 2 + OFF_CENTER.x, y: y + h / 2 + OFF_CENTER.y };
  const pane = host.layout().placements.get(asNodeId(handle.childId!))!;
  let last = press;
  for (const [dx, dy] of path) {
    const point = { x: press.x + dx, y: press.y + dy };
    const event: LayoutEvent = {
      affordanceId: id,
      kind: 'drag',
      payload: {
        dx: point.x - last.x,
        dy: point.y - last.y,
        point,
        grabOffset: OFF_CENTER,
        grabRatio: { x: (press.x - pane.x) / pane.w, y: (press.y - pane.y) / pane.h },
      },
    };
    host.dispatchAffordance(event);
    last = point;
  }
  const rects = [...host.layout().placements].map(([child, r]): [string, Rect] => [
    child,
    { x: r.x, y: r.y, z: 0, w: r.w, h: r.h },
  ]);
  host.destroy();
  return Object.fromEntries(rects);
}

function expectSame(a: Record<string, Rect>, b: Record<string, Rect>, digits = 4) {
  for (const [id, rect] of Object.entries(b)) {
    for (const key of ['x', 'y', 'w', 'h'] as const)
      expect(a[id]?.[key], `${id}.${key}`).toBeCloseTo(rect[key], digits);
  }
}

const sized = (id: string, w: number): Pane => ({
  id,
  placement: { size: { w } },
  hints: { minSize: { w: 60, h: 0 } },
});
const full = [sized('a', 200), sized('b', 200), sized('c', 200)];
const roomy = [sized('a', 120), sized('b', 120), sized('c', 120)];
const wide = [sized('a', 300), sized('b', 300), sized('c', 300)];

describe('a strip seam drag is measured from the press', () => {
  it('proposes the whole distance when the host refuses every move', () => {
    const items: LayoutItem[] = [{ id: 'a', placement: { size: { w: 220 } } }, { id: 'b' }];
    const options = { axis: 'x', gap: 6, padding: 6, fill: true };
    const container = { w: 640, h: 180 };
    const seam = stripStrategy.layout({ items, container, options, state: undefined })
      .affordances[0]!;
    const store = new Store();
    let proposed: unknown;
    for (let move = 1; move <= 10; move++) {
      const proposals = stripStrategy.dispatchAffordance?.({
        event: {
          affordanceId: seam.id,
          kind: 'drag',
          payload: { dx: 8, dy: 0, point: { x: 226 + 8 * move, y: 90 } },
        },
        affordance: seam,
        store,
        parentId: Z,
        container,
        options,
        items,
        state: undefined,
      });
      proposed = proposals?.[0]?.patch.size;
    }
    expect(proposed).toEqual({ w: 300 });
  });

  it.each<[string, Config, Pane[]]>([
    ['neighbor', { resizeMode: 'neighbor' }, full],
    ['redistribute', {}, full],
    ['center', { justify: 'center' }, roomy],
    ['between', { justify: 'between' }, roomy],
    ['end', { justify: 'end' }, roomy],
    ['overlap', { overflowMode: 'overlap' }, wide],
    ['overlap neighbor', { overflowMode: 'overlap', resizeMode: 'neighbor' }, wide],
  ])('%s: a seam pushed past a bound waits for the pointer', (_, config, panes) => {
    const options = { axis: 'x', ...config };
    for (const past of [900, -900]) {
      const there = walk(stripStrategy as Any, options, panes, 'resize-x-b', [
        [past, 0],
        [past * 0.8, 0],
      ]);
      expectSame(there, walk(stripStrategy as Any, options, panes, 'resize-x-b', [[past, 0]]));
    }
  });

  it('returns to where the pointer is after leaving the bound', () => {
    const at = (path: [number, number][]) =>
      walk(stripStrategy as Any, { axis: 'x', resizeMode: 'neighbor' }, full, 'resize-x-b', path);
    expectSame(at([[400, 0], [300, 0], [40, 0]]), at([[40, 0]])); // biome-ignore format: one path per side
  });

  it.each([
    ['tilt', tilt({ tilt: 1 })],
    ['swell', swell({ gain: 1, reach: 200 })],
  ])('%s: the warped seam waits too', (_, pass) => {
    const at = (path: [number, number][]) =>
      walk(
        warp(stripStrategy, [pass]) as Any,
        { axis: 'x', resizeMode: 'neighbor' },
        full,
        'resize-x-b',
        path,
      );
    expectSame(at([[400, 0], [300, 0], [40, 0]]), at([[40, 0]])); // biome-ignore format: one path per side
  });
});

describe('a desktop window drag is measured from the press', () => {
  const win: Pane = {
    id: 'w',
    placement: { x: 100, y: 80, size: { w: 200, h: 150 } },
    hints: { minSize: { w: 120, h: 90 } },
  };
  const plain = desktopStrategy() as Any;
  const tilted = warp(desktopStrategy(), [tilt({ tilt: 1 })]) as Any;

  it.each<[string, Any, Config]>([
    ['plain', plain, { drag: true, clamp: 'all' }],
    ['tilted', tilted, { drag: true, clamp: 'all' }],
  ])('%s: a window pushed past the clamp waits for the pointer', (_, strategy, config) => {
    const at = (path: [number, number][]) => walk(strategy, config, [win], 'desktop:drag:w', path);
    expectSame(at([[-400, -300], [-300, -250], [30, 20]]), at([[30, 20]]), 0); // biome-ignore format: one path per side
    expectSame(at([[-400, -300], [-300, -250]]), at([[-400, -300]]), 0); // biome-ignore format: one path per side
  });

  it('a window restored from its zoom stays under the pointer for the rest of the drag', () => {
    const config = { drag: true, controls: ['zoom'] };
    const at = (path: [number, number][]) =>
      walk(plain, config, [win], 'desktop:drag:w', path, 'desktop:zoom:w');
    const there = at([[60, 40]]);
    expect(there.w).toMatchObject({ w: 200, h: 150 });
    expectSame(
      at([
        [20, 10],
        [40, 30],
        [60, 40],
      ]),
      there,
    );
  });

  it.each<[string, Any, string]>([
    ['plain edge', plain, 'e'],
    ['plain corner', plain, 'nw'],
    ['tilted edge', tilted, 'e'],
    ['tilted corner', tilted, 'nw'],
  ])('%s: a side pushed past the floor waits for the pointer', (_, strategy, edge) => {
    const inward = edge === 'e' ? -1 : 1;
    const at = (path: [number, number][]) =>
      walk(strategy, { resizable: true }, [win], `desktop:resize:${edge}:w`, path);
    const step = (by: number): [number, number] => [by * inward, by * inward];
    expectSame(at([step(190), step(150)]), at([step(190)]), 2);
    expectSame(at([step(190), step(150), step(20)]), at([step(20)]), 2);
  });
});
