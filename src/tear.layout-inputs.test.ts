import { describe, expect, it } from 'vitest';
import {
  asNodeId,
  ContainerHost,
  createNode,
  desktopStrategy,
  dockNode,
  floatingStrategy,
  floatNode,
  type LayoutItem,
  type LayoutStrategy,
  type NodeId,
  runStrategyForContainer,
  type Size,
  Store,
  stackStrategy,
  stripStrategy,
} from './index.js';

type AnyStrategy = LayoutStrategy<unknown, string, unknown>;

const id = asNodeId;
const ROOT = id('root');
const STACK = id('stack');
const A = id('a');
const B = id('b');
const C = id('c');
const WRAPPER = id('wrapper');
const VIEWPORT = { w: 700, h: 500 };
const CONTENT = { sizing: { w: 'content', h: 'content' } } as const;
const desktop = desktopStrategy() as AnyStrategy;
const floating = floatingStrategy(stripStrategy) as AnyStrategy;

/** root → stack → a, b, c. */
function makeStore(strategyId: string, config: Record<string, unknown> = {}, s = new Store()) {
  s.registerNode(createNode({ id: ROOT, kind: 'zone', container: { strategyId, config } }));
  s.registerNode(
    createNode({ id: STACK, parentId: ROOT, container: { strategyId: 'stack', config: {} } }),
  );
  s.showNode(STACK);
  for (const pane of [A, B, C]) {
    s.registerNode(createNode({ id: pane, parentId: STACK }));
    s.showNode(pane);
  }
  return s;
}

/** Desktop windows with no stored position, in child order. */
function cascade(windows: readonly NodeId[]) {
  const s = makeStore('desktop', { cascade: 30 });
  for (const pane of windows) {
    s.moveNode(pane, ROOT);
    s.setHints(pane, { preferredSize: { w: 120, h: 80 } });
  }
  return s;
}

function draw(s: Store, strategy: AnyStrategy, natural?: ReadonlyMap<string, Size>) {
  const state = s.truth.getContainerState(ROOT) ?? strategy.initialState?.([], {});
  return runStrategyForContainer(s, ROOT, VIEWPORT, strategy, state, undefined, natural).placements;
}

/** A strategy that records what its float hook is handed, and draws nothing. */
function recorder(place: (input: PlaceInput) => Record<string, unknown> = () => ({})) {
  const seen: PlaceInput[] = [];
  const strategy: AnyStrategy = {
    name: 'custom',
    layout: () => ({ placements: new Map(), affordances: [] }),
    float: {
      keys: ['x'],
      place: (input) => {
        seen.push(input);
        return { placement: place(input) };
      },
    },
  };
  return { seen, strategy };
}
type PlaceInput = Parameters<NonNullable<AnyStrategy['float']>['place']>[0];

const itemIn = (items: readonly LayoutItem[] | undefined, pane: NodeId) =>
  items?.find((item) => item.id === pane);

describe('a container drawn headless', () => {
  it('keeps an implicit window position when its cascade moves', () => {
    const s = cascade([A, B]);
    const held = draw(s, desktop).get(B);
    expect(held?.x).toBeGreaterThan(0);

    s.stackNodes(A, B, { id: WRAPPER });

    expect(draw(s, desktop).get(WRAPPER)).toMatchObject({ x: held?.x, y: held?.y });
  });

  it('docks both windows of a new stack', () => {
    const s = cascade([A, B]);
    s.patchPlacement(A, { x: 10, y: 15 });
    s.patchPlacement(B, { x: 200, y: 90 });
    draw(s, desktop);

    s.stackNodes(A, B, { id: WRAPPER });

    expect(s.getPlacement(A)).toEqual({});
    expect(s.getPlacement(B)).toEqual({});
    expect(s.getPlacement(WRAPPER)).toEqual({ x: 200, y: 90 });
  });
});

describe('a container with mounted hosts', () => {
  it('ignores an earlier headless float once a host tiles the container', () => {
    const s = makeStore('custom');
    const { strategy } = recorder(() => ({ x: 5 }));
    floatNode(s, strategy, A, ROOT, { at: { x: 5, y: 5 } });
    const host = new ContainerHost(s, ROOT, new Map([['custom', stripStrategy as AnyStrategy]]));
    host.setViewport(VIEWPORT);

    s.stackNodes(B, A, { id: WRAPPER });

    expect(s.getPlacement(A)).toEqual({ x: 5 });
    host.destroy();
  });
});
