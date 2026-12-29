import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { requestClose } from './close.js';
import { resolveCollapse } from './collapse.js';
import { createNode } from './constructors.js';
import { ContainerHost } from './container-host/index.js';
import { checkReparentPolicy } from './dnd/DragEngine/accept/check.js';
import { resolveNavigation } from './focus/resolve.js';
import { stripStrategy } from './layout/strip/index.js';
import type { LayoutStrategy } from './layout-types.js';
import { asNodeId } from './node.js';
import { Store } from './store/index.js';
import type { StoreOptions } from './throttle/index.js';

const REGISTRY = new Map<string, LayoutStrategy<unknown>>([['strip', stripStrategy as never]]);
const Z = asNodeId('z');
const Y = asNodeId('y');
const [A, B] = [asNodeId('a'), asNodeId('b')];

/** Tries to write, and swallows the refusal, as a careless policy would. */
function meddle(store: Store): void {
  expect(() => store.setMeta(A, { meddled: true })).toThrow(
    expect.objectContaining({ code: 'policy-mutation' }),
  );
}

function build(options?: StoreOptions): Store {
  const store = new Store(options);
  for (const id of [Z, Y])
    store.registerNode(
      createNode({ kind: 'zone', id, container: { strategyId: 'strip', config: {} } }),
    );
  for (const id of [A, B]) {
    store.registerNode(createNode({ kind: 'panel', id, parentId: Z, focus: true }));
    store.showNode(id);
  }
  return store;
}

const logged = vi.spyOn(console, 'error');
beforeEach(() => logged.mockReset().mockImplementation(() => {}));
afterEach(() => logged.mockReset());

/** Each policy, asked by `ask`, which checks the built-in answered. */
const POLICIES: Record<string, () => { store: Store; ask: () => void }> = {
  successorPolicy: () => {
    const store: Store = build({
      successorPolicy: () => {
        meddle(store);
        return null;
      },
    });
    store.focusNode(A);
    return {
      store,
      ask: () => {
        store.hideNode(A);
        expect(store.truth.focusedId).toBe(B);
      },
    };
  },
  collapsePolicy: () => {
    const store: Store = build({
      collapsePolicy: () => {
        meddle(store);
        return { extent: 12 };
      },
    });
    const empty = asNodeId('empty');
    store.registerNode(
      createNode({
        kind: 'group',
        id: empty,
        parentId: Z,
        container: { strategyId: 'strip', config: {} },
      }),
    );
    return { store, ask: () => expect(resolveCollapse(store.published, { id: empty })).toBeNull() };
  },
  acceptPolicy: () => {
    const store = build();
    const acceptPolicy = () => {
      meddle(store);
      return false;
    };
    const world = {
      store,
      getStrategy: (id: string) => REGISTRY.get(id),
      orderControlFor: () => undefined,
    };
    return {
      store,
      ask: () =>
        expect(checkReparentPolicy(world, A, Y, 0, () => acceptPolicy)).toEqual({
          parentId: Y,
          at: 0,
        }),
    };
  },
  navigationPolicy: () => {
    const store: Store = build({
      navigationPolicy: () => {
        meddle(store);
        return null;
      },
    });
    store.focusNode(A);
    const input = {
      store,
      from: A,
      intent: 'next',
      geometry: { rectOf: () => ({ x: 0, y: 0, w: 1, h: 1 }) },
    } as never;
    const builtIn = resolveNavigation({ ...(input as object), store: build() } as never);
    return { store, ask: () => expect(resolveNavigation(input)).toBe(builtIn) };
  },
  includeChild: () => {
    const store = build();
    const host = new ContainerHost(store, Z, REGISTRY, {
      includeChild: ({ id }) => {
        if (id === A) meddle(store);
        return id !== A;
      },
    });
    host.setViewport({ w: 100, h: 100 });
    return { store, ask: () => expect([...host.layout().placements.keys()]).toEqual([A, B]) };
  },
  ease: () => {
    const store = build();
    store.turnTo(A, 100, {
      ms: 100,
      ease: () => {
        meddle(store);
        return 0;
      },
    });
    store.tick(0);
    return {
      store,
      ask: () => {
        store.tick(50);
        expect(store.truth.getNode(A)?.hints?.turn).toBe(50);
      },
    };
  },
};

it('refuses a policy’s close request before a listener can act on it', () => {
  const store = build({
    successorPolicy: ({ store }) => {
      requestClose(store, B);
      return undefined;
    },
  });
  const requested = vi.fn(({ id }) => store.unregisterNode(id));
  store.events.on('node.closeRequested', requested);
  store.focusNode(A);

  store.hideNode(A);

  expect(requested).not.toHaveBeenCalled();
  expect(store.truth.focusedId).toBe(B);
  expect(logged).toHaveBeenCalled();
});

describe.each(Object.keys(POLICIES))('a %s that changes the store', (name) => {
  it.each(['outside a transaction', 'inside one'])(
    'is refused and logged, and the built-in answers, %s',
    (where) => {
      const { store, ask } = POLICIES[name]!();
      if (where === 'inside one') store.transact(ask);
      else ask();
      expect(store.getMeta(A)).not.toHaveProperty('meddled');
      expect(logged).toHaveBeenCalledWith(
        expect.stringContaining('policy'),
        expect.objectContaining({ code: 'policy-mutation' }),
      );
      store.setMeta(A, { title: 'later' });
      expect(store.getMeta(A).title).toBe('later');
    },
  );
});

it('lets a policy’s own error through to whoever asked', () => {
  const store = build({
    successorPolicy: () => {
      throw new Error('mine');
    },
  });
  store.focusNode(A);
  store.hideNode(A);
  expect(store.truth.focusedId).toBe(B);
  expect(logged).not.toHaveBeenCalled();
});

it.each(['accept', 'successor'] as const)(
  'blocks public event emission inside a %s policy',
  (policy) => {
    const listener = vi.fn();
    function emit(store: Store) {
      expect(() => store.events.emit('node.metaChanged', { id: B, changes: {} })).toThrow(
        expect.objectContaining({ code: 'policy-mutation' }),
      );
      return null;
    }
    const store: Store = build(
      policy === 'successor' ? { successorPolicy: () => emit(store) } : {},
    );
    store.events.on('node.metaChanged', listener);
    if (policy === 'successor') {
      store.focusNode(A);
      store.hideNode(A);
      expect(store.truth.focusedId).toBe(B);
    } else {
      const world = {
        store,
        getStrategy: (id: string) => REGISTRY.get(id),
        orderControlFor: () => undefined,
      };
      expect(
        checkReparentPolicy(world, A, Y, 0, () => () => {
          emit(store);
          return false;
        }),
      ).toEqual({ parentId: Y, at: 0 });
    }
    expect(listener).not.toHaveBeenCalled();
  },
);
