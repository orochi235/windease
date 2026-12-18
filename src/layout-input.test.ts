import { describe, expect, it } from 'vitest';
import { reparentChecks } from './dnd/DragEngine/accept/check.js';
import { shownChildren } from './focus/strategy-visibility.js';
import {
  asNodeId,
  ContainerHost,
  createNode,
  type FloatHook,
  floatNode,
  type LayoutItem,
  type LayoutStrategy,
  type Node,
  resolveNavigation,
  Store,
  stripStrategy,
} from './index.js';
import { containerStateFor } from './tear.js';

const id = asNodeId;
const ROOT = id('root');

/**
 * A row whose strategy records the items each hook is handed. Its children are
 * the ones a caller building items by hand gets wrong: one the collapse policy
 * holds, one measured, one whose own row holds a locked pane, one the host
 * filters out, and one hidden.
 */
function recorded() {
  const seen = new Map<string, LayoutItem[]>();
  const note = (hook: string, items: LayoutItem[] | undefined) => {
    if (items) seen.set(hook, structuredClone(items));
  };
  const strategy: LayoutStrategy<{ seeded: true }, string> = {
    ...(stripStrategy as object as LayoutStrategy<{ seeded: true }, string>),
    name: 'recorder',
    initialState(items) {
      note('initialState', items);
      return { seeded: true };
    },
    layout(input) {
      note('layout', input.items);
      return stripStrategy.layout({ ...input, state: undefined });
    },
    shownChildren(input) {
      note('shownChildren', input.items);
      return undefined;
    },
    navigate(input) {
      note('navigate', input.items);
      return undefined;
    },
    canAccept(items) {
      note('canAccept', items);
      return true;
    },
    renameChild({ items }) {
      note('renameChild', items);
      return {};
    },
    float: {
      keys: ['floating'],
      floats(item) {
        note('floats', [item]);
        return true;
      },
      place(input) {
        const { items = [], incumbent } = input;
        note('place', incumbent ? [...items, incumbent] : items);
        return { placement: { floating: true } };
      },
    } satisfies FloatHook,
  };
  const store = new Store({
    collapsePolicy: ({ id: child }) => (child === id('tray') ? { extent: 24 } : null),
  });
  store.registerNode(createNode({ id: ROOT, container: { strategyId: 'mine', config: {} } }));
  const add = (key: string, parentId = ROOT, extra: object = {}) => {
    store.registerNode(createNode({ id: id(key), parentId, focus: true, ...extra }));
    store.showNode(id(key));
  };
  add('plain');
  add('tray', ROOT, { container: { strategyId: 'strip', config: {} } });
  add('measured', ROOT, { hints: { sizing: { w: 'content' } } });
  add('nest', ROOT, { container: { strategyId: 'strip', config: {} } });
  add('held', id('nest'));
  store.setLock(id('held'), { resize: true });
  add('filtered');
  add('away');
  store.hideNode(id('away'));
  const registry = new Map<string, LayoutStrategy<unknown>>([
    ['mine', strategy as never],
    ['strip', stripStrategy as never],
  ]);
  const host = new ContainerHost(store, ROOT, registry, {
    includeChild: (node: Node) => node.id !== id('filtered'),
  });
  host.setViewport({ w: 900, h: 300 });
  host.setNaturalSize(id('measured'), { w: 77, h: 33 });
  host.layout();
  const drawn = seen.get('layout')!;
  seen.clear();
  const byId = (items: LayoutItem[] = []) =>
    [...items].sort((a, b) => String(a.id).localeCompare(String(b.id)));
  return { store, host, strategy, registry, seen, drawn: byId(drawn), byId };
}

describe('every hook is asked about the panes the host draws', () => {
  it('records the traps', () => {
    const { drawn } = recorded();
    expect(drawn.map((item) => item.id)).toEqual(['measured', 'nest', 'plain', 'tray']);
    expect(drawn.find((item) => item.id === 'tray')?.collapse).toEqual({ extent: 24 });
    expect(drawn.find((item) => item.id === 'measured')?.natural).toEqual({ w: 77, h: 33 });
    expect(drawn.find((item) => item.id === 'nest')?.lock).toEqual({ resize: true });
  });

  it('initialState', () => {
    const { store, strategy, seen, drawn, byId } = recorded();
    containerStateFor(store.truth, ROOT, strategy as never);
    expect(byId(seen.get('initialState'))).toEqual(drawn);
  });

  it('shownChildren', () => {
    const { store, seen, drawn, byId } = recorded();
    shownChildren(store.published, store.published.getNode(ROOT)!);
    expect(byId(seen.get('shownChildren'))).toEqual(drawn);
  });

  it('navigate', () => {
    const { store, seen, drawn, byId } = recorded();
    const rect = { x: 0, y: 0, z: 0, w: 10, h: 10 };
    resolveNavigation({
      store,
      from: id('plain'),
      intent: 'right',
      geometry: { rectOf: () => rect } as never,
    });
    expect(byId(seen.get('navigate'))).toEqual(drawn);
  });

  it('canAccept', () => {
    const { store, host, strategy, seen, drawn, byId } = recorded();
    reparentChecks(
      {
        store,
        getStrategy: () => strategy as never,
        naturalSizeOf: (_parent: unknown, child: never) => host.naturalSize(child),
      } as never,
      id('plain'),
      ROOT,
      undefined,
    ).admits();
    expect(byId(seen.get('canAccept'))).toEqual(drawn);
  });

  it('renameChild', () => {
    const { store, seen, drawn, byId } = recorded();
    store.split(id('plain'), { direction: 'y', newIds: [id('new')], groupId: id('group') });
    // A split suspends locks, so the nested pane's doesn't reach `nest`.
    const unlocked = drawn.map(({ lock: _, ...item }) => item);
    expect(byId(seen.get('renameChild'))).toEqual(unlocked);
  });

  it('float.place', () => {
    const { store, strategy, seen, drawn, byId } = recorded();
    floatNode(store, strategy as never, id('nest'), ROOT, { at: { x: 1, y: 2 } });
    expect(byId(seen.get('place'))).toEqual(drawn);
  });
});
