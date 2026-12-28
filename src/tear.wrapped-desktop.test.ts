import { describe, expect, it } from 'vitest';
import {
  asNodeId,
  createNode,
  desktopStrategy,
  dockNode,
  floatNode,
  gridStrategy,
  type LayoutStrategy,
  type NodeId,
  runStrategyForContainer,
  type Size,
  Store,
  stackStrategy,
  tilt,
  warp,
} from './index.js';
import { dispatchControl } from './layout/desktop-controls.js';
import { pageStrategy } from './layout/page.js';

type AnyStrategy = LayoutStrategy<unknown, string, unknown>;

const id = asNodeId;
const ROOT = id('root');
const OTHER = id('other');
const STACK = id('stack');
const A = id('a');
const B = id('b');
const VIEWPORT = { w: 800, h: 600 };
const OWN = { w: 240, h: 160 };

const desktop = desktopStrategy() as AnyStrategy;
const tilted = (inner: AnyStrategy) => warp(inner, [tilt({ tilt: 0.5 })]) as AnyStrategy;
const paged = (inner: AnyStrategy) => pageStrategy(inner) as AnyStrategy;
const WRAPPED: [string, AnyStrategy][] = [
  ['desktop', desktop],
  ['page(desktop)', paged(desktop)],
  ['warp(desktop)', tilted(desktop)],
  ['page(warp(desktop))', paged(tilted(desktop))],
];

/** root (`strategy`), other (`into`), and a stack of a and b. */
function makeStore(strategy: AnyStrategy, into: AnyStrategy = desktop) {
  const s = new Store({
    strategies: new Map([
      ['outer', strategy],
      ['into', into],
      ['stack', stackStrategy as AnyStrategy],
    ]) as never,
  });
  for (const [node, strategyId] of [
    [ROOT, 'outer'],
    [OTHER, 'into'],
    [STACK, 'stack'],
  ] as const)
    s.registerNode(createNode({ id: node, container: { strategyId, config: {} } }));
  for (const pane of [A, B]) {
    s.registerNode(createNode({ id: pane, parentId: STACK }));
    s.showNode(pane);
  }
  return s;
}

function zoom(s: Store, pane: NodeId, shown: Size) {
  const proposals = dispatchControl(
    s,
    `desktop:zoom:${pane}`,
    () => ({ x: 30, y: 40, z: 0, ...shown }),
    VIEWPORT,
  );
  expect(proposals).toHaveLength(1);
  s.patchPlacement(pane, proposals![0]!.patch);
}

function draw(s: Store, parent: NodeId, strategy: AnyStrategy) {
  const state = s.truth.getContainerState(parent) ?? strategy.initialState?.([], {});
  return runStrategyForContainer(s, parent, VIEWPORT, strategy, state).placements;
}

describe.each(WRAPPED)('a zoomed window leaving %s', (_name, strategy) => {
  function zoomed(into?: AnyStrategy) {
    const s = makeStore(strategy, into);
    s.patchPlacement(A, { size: OWN });
    floatNode(s, strategy, A, ROOT, { at: { x: 30, y: 40 }, container: VIEWPORT });
    zoom(s, A, OWN);
    expect(s.getPlacement(A).size).toEqual(VIEWPORT);
    return s;
  }

  it('docks at the size it had', () => {
    const s = zoomed();
    dockNode(s, A, STACK, { from: strategy });
    expect(s.getPlacement(A)).toEqual({ size: OWN });
  });

  it('refloats at the size it had', () => {
    const s = zoomed();
    floatNode(s, strategy, A, ROOT, { at: { x: 50, y: 60 }, container: VIEWPORT });
    expect(s.getPlacement(A).size).toEqual(OWN);
    expect(s.getPlacement(A).zoomRecord).toBeUndefined();
    const drawn = draw(s, ROOT, strategy).get(A);
    expect(drawn?.x).toBeCloseTo(50, 0);
    expect(drawn?.y).toBeCloseTo(60, 0);
  });

  it('transfers to the requested corner at the size it had', () => {
    const into = tilted(desktop);
    const s = zoomed(into);
    floatNode(s, into, A, OTHER, {
      at: { x: 90, y: 70 },
      container: VIEWPORT,
      from: strategy,
    });
    expect(s.getPlacement(A).size).toEqual(OWN);
    const drawn = draw(s, OTHER, into).get(A);
    expect(drawn?.x).toBeCloseTo(90, 0);
    expect(drawn?.y).toBeCloseTo(70, 0);
  });
});

describe.each(WRAPPED.slice(0, 3))('a wrapper around a zoomed window of %s', (_name, strategy) => {
  const WRAPPER = id('wrapper');

  it.each(['preferred', 'fixed', 'tear', 'no'] as const)(
    'unzooms to the slot of a window with a %s size',
    (sized) => {
      const s = makeStore(strategy);
      if (sized === 'preferred') s.setHints(A, { preferredSize: OWN });
      if (sized === 'fixed') s.patchPlacement(A, { size: OWN });
      floatNode(s, strategy, A, ROOT, {
        at: { x: 30, y: 40 },
        container: VIEWPORT,
        ...(sized === 'tear' ? { size: OWN } : {}),
      });
      const before = draw(s, ROOT, strategy).get(A);
      zoom(s, A, OWN);

      s.stackNodes(B, A, { id: WRAPPER });

      expect(s.getPlacement(WRAPPER).size).toEqual(VIEWPORT);
      zoom(s, WRAPPER, VIEWPORT);
      expect(s.getPlacement(WRAPPER).zoomRecord).toBeUndefined();
      expect(draw(s, ROOT, strategy).get(WRAPPER)).toEqual(before);
      const own = sized === 'no' ? undefined : OWN;
      expect(s.truth.getNode(WRAPPER)?.hints?.preferredSize).toEqual(own);
    },
  );
});

describe.each<[string, (inner: AnyStrategy) => AnyStrategy]>([
  ['desktop', (inner) => inner],
  ['page(desktop)', paged],
  ['warp(desktop)', tilted],
])('an authored icon of %s', (_name, around) => {
  const ICON = { icon: true, x: 80, y: 60 };
  const WRAPPER = id('wrapper');

  function iconStore() {
    const s = makeStore(around(desktopStrategy(gridStrategy) as AnyStrategy));
    s.moveNode(A, ROOT);
    s.patchPlacement(A, ICON);
    return s;
  }
  const wrap = {
    stackNodes: (s: Store, source: NodeId, onto: NodeId) =>
      s.stackNodes(source, onto, { id: WRAPPER }),
    splitInto: (s: Store, source: NodeId, onto: NodeId) =>
      s.splitInto(source, onto, { id: WRAPPER, axis: 'x', edge: 'end' }),
  };

  it.each(['stackNodes', 'splitInto'] as const)('keeps its coordinates as a %s source', (op) => {
    const s = iconStore();
    s.moveNode(B, OTHER);
    wrap[op](s, A, B);
    expect(s.truth.getParent(A)?.id).toBe(WRAPPER);
    expect(s.getPlacement(A)).toMatchObject(ICON);
  });

  it.each(['stackNodes', 'splitInto'] as const)('hands its slot to a %s wrapper', (op) => {
    const s = iconStore();
    wrap[op](s, B, A);
    expect(s.truth.getParent(A)?.id).toBe(WRAPPER);
    expect(s.getPlacement(A)).toMatchObject(ICON);
    expect(s.getPlacement(WRAPPER)).toMatchObject(ICON);
  });
});
