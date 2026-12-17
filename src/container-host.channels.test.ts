import { describe, expect, it } from 'vitest';
import { createNode } from './constructors.js';
import { ContainerHost } from './container-host/index.js';
import type { LayoutStrategy, StrategyRegistry } from './layout-types.js';
import { asNodeId } from './node.js';
import { Store } from './store/index.js';
import { withDropOutcome } from './test-utils/drop-outcome.js';

const Z = asNodeId('z');
const RECT_CHANNELS = [{ x: 'left', y: 'top', w: 'width', h: 'height' }];

/** Places every child at the origin and tags it with a channel the core has no
 *  predicate over — the shape a 3D consumer emits. */
const tagging: LayoutStrategy<void, string> = {
  name: 'tagging',
  layout({ items }) {
    const placements = new Map(items.map((i) => [i.id, { x: 0, y: 0, z: 0, w: 10, h: 10 }]));
    const channels = new Map(items.map((i, n) => [i.id, { opacity: n / items.length }]));
    return { placements, affordances: [], channels, channelRects: RECT_CHANNELS };
  },
  getDropPreview: () => ({ accepted: true, placements: new Map(), channelRects: RECT_CHANNELS }),
};

const bare: LayoutStrategy<void, string> = {
  name: 'bare',
  layout({ items }) {
    return {
      placements: new Map(items.map((i) => [i.id, { x: 0, y: 0, z: 0, w: 10, h: 10 }])),
      affordances: [],
    };
  },
};

const REGISTRY: StrategyRegistry = new Map([
  ['tagging', tagging as never],
  ['bare', bare as never],
]);

function build(strategyId: string): Store {
  const s = new Store();
  s.registerNode(createNode({ kind: 'zone', container: { strategyId, config: {} }, id: Z }));
  for (const id of ['p1', 'p2']) {
    const nid = asNodeId(id);
    s.registerNode(createNode({ kind: 'panel', focus: true, id: nid, parentId: Z }));
    s.showNode(nid);
  }
  return s;
}

function host(store: Store): ContainerHost {
  const h = new ContainerHost(store, Z, REGISTRY);
  h.setViewport({ w: 100, h: 100 });
  return h;
}

describe('ContainerHost carries channels', () => {
  it('publishes what the strategy attached, unread and unchanged', () => {
    const h = host(build('tagging'));
    const channels = h.layout().channels;
    expect(channels?.get(asNodeId('p1'))).toEqual({ opacity: 0 });
    expect(channels?.get(asNodeId('p2'))).toEqual({ opacity: 0.5 });
    expect(h.layout().channelRects).toEqual(RECT_CHANNELS);
    h.destroy();
  });

  it('carries channels and channel rects through a drop preview', () => {
    const store = build('tagging');
    const from = asNodeId('from');
    const arrival = asNodeId('arrival');
    store.registerNode(
      createNode({ kind: 'zone', container: { strategyId: 'bare', config: {} }, id: from }),
    );
    store.registerNode(createNode({ kind: 'panel', id: arrival, parentId: from }));
    store.showNode(arrival);
    const h = host(store);
    const request = { insertId: arrival, insertIndex: 0, cursor: { x: 0, y: 0 } };
    h.setPreview(withDropOutcome(store, Z, request, REGISTRY as never));
    const { isPreview, channels, channelRects } = h.layout();
    expect(isPreview).toBe(true);
    expect(channels?.get(arrival)).toEqual({ opacity: 0 });
    expect(channels?.get(asNodeId('p2'))).toEqual({ opacity: 2 / 3 });
    expect(channelRects).toEqual(RECT_CHANNELS);
    h.destroy();
  });

  it('leaves the field absent when a strategy emits none', () => {
    const h = host(build('bare'));
    expect(h.layout().channels).toBeUndefined();
    h.destroy();
  });
});
