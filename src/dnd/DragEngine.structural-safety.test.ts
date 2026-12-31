import { describe, expect, it, vi } from 'vitest';
import { createNode } from '../constructors.js';
import { ContainerHost } from '../container-host/index.js';
import { floatingStrategy } from '../layout/floating.js';
import { stackStrategy } from '../layout/stack.js';
import { stripStrategy } from '../layout/strip/index.js';
import type { LayoutItem, LayoutStrategy } from '../layout-types.js';
import { asNodeId, type NodeId } from '../node.js';
import { coreOf } from '../store/core.js';
import { Store } from '../store/index.js';
import { checkReparentPolicy } from './DragEngine/accept/check.js';
import { DropTrials } from './DragEngine/accept/outcomes.js';
import { checkAccept } from './DragEngine/accept/trial.js';
import { commitDrop } from './DragEngine/commit/drop.js';
import { DragEngine } from './DragEngine/index.js';
import { createDropWorld, tryHandPreview } from './hand-preview.js';

const outer = asNodeId('outer');
const target = asNodeId('target');
const away = asNodeId('away');
const group = asNodeId('group');
const onto = asNodeId('onto');
const source = asNodeId('source');
const bounds = () => ({ x: 0, y: 0, z: 0, w: 200, h: 200 });

function add(store: Store, init: Parameters<typeof createNode>[0]) {
  store.registerNode(createNode(init));
  store.showNode(init.id);
}

const plainStrip = { strategyId: 'strip', config: {} };

function fixture() {
  const store = new Store();
  add(store, { id: target, container: plainStrip });
  add(store, { id: away, container: plainStrip });
  add(store, { id: outer, container: plainStrip });
  add(store, { id: onto, parentId: target });
  add(store, { id: source, parentId: away, placement: { x: 40 } });
  return store;
}

function aim(engine: DragEngine, id = target) {
  expect(engine.tryBegin(source)).toBe(true);
  engine.updateHoverByPoint(100, 100);
  expect(engine.state()?.hover?.targetId).toBe(id);
}

describe('DragEngine structural drops', () => {
  it('builds a split and its source wrap before a transaction listener changes the settings', () => {
    const store = fixture();
    const engine = new DragEngine(store);
    const wrap = { strategyId: 'stack', config: { headerSize: 42 } };
    const before = { reorder: true, touchScroll: false, drop: { wrap } };
    const after = {
      reorder: false,
      touchScroll: true,
      drop: { wrap: { strategyId: 'strip', config: { axis: 'y' } } },
    };
    store.updateContainerConfig(target, before);
    store.events.on('transaction.begin', ({ label }) => {
      if (label === 'splitDrop') store.updateContainerConfig(target, after);
    });
    engine.addDropTarget(target, {
      bounds,
      getDropIntent: () => ({ kind: 'split', ontoId: onto, axis: 'x', edge: 'start' }),
    });
    aim(engine);
    expect(engine.state()?.hover?.accepted).toBe(true);
    engine.drop();
    const wrapper = store.truth.getParent(source);
    const split = wrapper && store.truth.getParent(wrapper.id);
    expect(wrapper?.container).toMatchObject({ strategyId: 'stack', config: { headerSize: 42 } });
    expect(split?.container?.config).toMatchObject(before);
    expect(store.getContainerView(target)?.config).toEqual(after);
    expect(store.truth.getParent(onto)?.id).toBe(split?.id);
  });

  const countedFloat: LayoutStrategy<number> = {
    name: 'counted-float',
    initialState: () => 0,
    layout: () => ({ placements: new Map(), affordances: [] }),
    float: {
      keys: ['x'],
      place: ({ at }) => ({ placement: { x: at.x } }),
      release: ({ state }) => state - 1,
    },
  };

  function dockFixture(kind: 'split' | 'stack', departs = false) {
    const store = fixture();
    store.setStrategy(away, countedFloat.name);
    store.setContainerState(away, 2);
    if (kind === 'split') {
      store.updateContainerConfig(target, {
        drop: { wrap: { strategyId: 'stack', config: { tear: 'float' } } },
      });
    }
    const strategy: LayoutStrategy<number> = departs
      ? { ...countedFloat, depart: (_id, state) => state - 1 }
      : countedFloat;
    const reg = new Map([[strategy.name, strategy as never]]);
    const host = new ContainerHost(store, away, reg);
    host.setViewport({ w: 200, h: 200 });
    const engine = new DragEngine(store, {
      getStrategy: (id) => reg.get(id),
      stackConfig: { tear: 'float' },
    });
    engine.addDropTarget(target, {
      bounds,
      getDropIntent: () =>
        kind === 'split'
          ? { kind, ontoId: onto, axis: 'x', edge: 'start' }
          : { kind, ontoId: onto },
    });
    return { store, host, engine };
  }

  it.each([
    ['split', false],
    ['stack', false],
    ['split', true],
    ['stack', true],
  ] as const)(
    'releases a float once when docking into a %s wrapper (depart %s)',
    (kind, departs) => {
      const { store, host, engine } = dockFixture(kind, departs);
      aim(engine);
      expect(engine.state()?.hover?.accepted).toBe(true);
      engine.drop();
      expect(store.truth.getParent(source)?.container?.strategyId).toBe('stack');
      expect(store.getPlacement(source)).not.toHaveProperty('x');
      expect(store.getContainerState(away)).toBe(1);
      host.destroy();
    },
  );

  it('dissolves a new dock stack when a transaction listener moves its other tab out', () => {
    const { store, host, engine } = dockFixture('stack');
    store.events.on('transaction.begin', ({ label }) => {
      if (label === 'dockStack') store.moveNode(onto, outer);
    });
    aim(engine);
    expect(engine.state()?.hover?.accepted).toBe(true);
    engine.drop();
    expect(store.truth.getParent(onto)?.id).toBe(outer);
    expect(store.getContainerView(target)?.childOrder).toEqual([source]);
    expect(store.getPlacement(source)).not.toHaveProperty('x');
    expect(store.getContainerState(away)).toBe(1);
    host.destroy();
  });

  it('skips a deeply registered target after an ancestor hides', () => {
    const store = fixture();
    store.moveNode(onto, outer);
    add(store, { id: group, parentId: outer, container: plainStrip });
    add(store, { id: asNodeId('inner'), parentId: group, container: plainStrip });
    const inner = asNodeId('inner');
    const engine = new DragEngine(store);
    engine.addDropTarget(outer, { bounds });
    engine.addDropTarget(inner, { bounds, depth: () => 2 });

    aim(engine, inner);
    store.hideNode(group);
    expect(store.truth.getNode(inner)?.lifecycle.state).toBe('visible');
    engine.updateHoverByPoint(100, 100);
    expect(engine.state()?.hover).toMatchObject({ targetId: outer, accepted: true });
    engine.drop();
    expect(store.truth.getParent(source)?.id).toBe(outer);
  });

  it('skips the deeper registration once a target loses its container', () => {
    const store = fixture();
    add(store, { id: group, parentId: outer, container: plainStrip });
    const engine = new DragEngine(store);
    engine.addDropTarget(outer, { bounds });
    engine.addDropTarget(group, { bounds, depth: () => 2 });

    aim(engine, group);
    store.removeContainer(group);
    engine.updateHoverByPoint(100, 100);
    expect(engine.state()?.hover).toMatchObject({ targetId: outer, accepted: true });
    engine.drop();
    expect(store.truth.getParent(source)?.id).toBe(outer);
  });
});

describe('DragEngine controlled departure', () => {
  it('hands a promoted survivor only to the owner of its new parent', () => {
    const store = new Store();
    add(store, { id: target, container: plainStrip });
    add(store, { id: group, parentId: target, container: { ...plainStrip, autoUnsplit: true } });
    add(store, { id: source, parentId: group });
    add(store, { id: onto, parentId: group });
    const engine = new DragEngine(store);
    engine.addDropTarget(target, { bounds });
    const owners = { old: vi.fn(), next: vi.fn() };
    engine.registerOrderControl(group, owners.old);
    engine.registerOrderControl(target, owners.next);

    aim(engine);
    expect(engine.state()?.hover?.accepted).toBe(true);
    engine.drop();

    const change = {
      movedId: source,
      fromParentId: group,
      toParentId: target,
      insertIndex: 1,
      toOrder: [onto, source],
    };
    expect(owners.next).toHaveBeenCalledExactlyOnceWith([onto, source], change);
    expect(owners.old).toHaveBeenCalledExactlyOnceWith([], change);
    expect(store.truth.getParent(onto)?.id).toBe(group);
  });

  it('previews a seam before the next visible pane when the promoted survivor is hidden', () => {
    const store = new Store();
    add(store, { id: target, container: plainStrip });
    add(store, { id: group, parentId: target, container: { ...plainStrip, autoUnsplit: true } });
    add(store, { id: source, parentId: group });
    const hidden = asNodeId('hidden');
    add(store, { id: hidden, parentId: group });
    add(store, { id: onto, parentId: target });
    store.hideNode(hidden);
    const engine = new DragEngine(store);
    engine.addDropTarget(target, { bounds, getDropIntent: () => ({ kind: 'insert', index: 1 }) });

    aim(engine);

    expect(engine.state()?.hover).toMatchObject({
      insertIndex: 0,
      insertOrder: [hidden, source, onto],
    });
    engine.drop();
    expect(store.getContainerView(target)?.childOrder).toEqual([hidden, source, onto]);
  });

  it.each(['config', 'policy'] as const)(
    'checks the %s refusal before letting an insert dissolve the destination',
    (kind) => {
      const store = new Store();
      add(store, { id: outer, container: plainStrip });
      add(store, {
        id: target,
        parentId: outer,
        container: {
          ...plainStrip,
          autoUnsplit: true,
          config: kind === 'config' ? { accepts: false } : {},
        },
      });
      add(store, { id: group, parentId: target, container: { ...plainStrip, autoPrune: true } });
      add(store, { id: source, parentId: group });
      const engine = new DragEngine(store);
      const reject = vi.fn(() => false);
      engine.addDropTarget(target, {
        bounds,
        getDropIntent: () => ({ kind: 'insert', index: 0 }),
        ...(kind === 'policy' ? { acceptPolicy: reject } : {}),
      });

      aim(engine);
      expect(engine.state()?.hover?.accepted).toBe(false);
      engine.drop();

      expect(store.truth.getParent(source)?.id).toBe(group);
      if (kind === 'policy') expect(reject).toHaveBeenCalled();
    },
  );

  it('omits the arrival that a landing hook hides after its destination dissolves', () => {
    const store = new Store();
    add(store, { id: outer, container: plainStrip });
    add(store, {
      id: target,
      parentId: outer,
      container: {
        ...plainStrip,
        autoUnsplit: true,
        config: { accepts: { max: 0 } },
      },
    });
    add(store, { id: group, parentId: target, container: { ...plainStrip, autoPrune: true } });
    add(store, { id: source, parentId: group });
    const land = () => {
      store.hideNode(source);
      return undefined;
    };
    const host = new ContainerHost(
      store,
      outer,
      new Map([['strip', { ...stripStrategy, land } as never]]),
    );
    const engine = new DragEngine(store);
    const policy = vi.fn(({ items }: { items: readonly LayoutItem[] }) => !items.length);
    engine.addDropTarget(target, { bounds, acceptPolicy: policy });

    aim(engine);
    expect(engine.state()?.hover?.accepted).toBe(true);
    expect(policy).toHaveBeenLastCalledWith(expect.objectContaining({ items: [] }));
    engine.drop();
    expect(store.truth.getParent(source)?.id).toBe(outer);
    expect(store.truth.getNode(source)?.lifecycle.state).toBe('hidden');
    host.destroy();
  });

  it('uses the old host’s natural size for the survivor promoted by a drop', () => {
    const store = new Store();
    add(store, { id: target, container: plainStrip });
    add(store, { id: group, parentId: target, container: { ...plainStrip, autoUnsplit: true } });
    add(store, { id: source, parentId: group });
    add(store, { id: onto, parentId: group, hints: { sizing: { w: 'content' } } });
    const canAccept = vi.fn(
      (items: LayoutItem[]) => items.find(({ id }) => id === onto)?.natural?.w === 160,
    );
    const strategy: LayoutStrategy<unknown> = {
      name: 'measure promotion',
      canAccept,
      layout: () => ({ placements: new Map(), affordances: [] }),
    };
    const engine = new DragEngine(store, {
      getStrategy: () => strategy,
      naturalSizeOf: (parent, child) =>
        parent === group && child === onto ? { w: 160, h: 80 } : undefined,
    });
    engine.addDropTarget(target, { bounds });

    aim(engine);
    expect(engine.state()?.hover?.accepted).toBe(true);
    engine.drop();

    expect(canAccept).toHaveBeenCalled();
    expect(store.truth.getParent(onto)?.id).toBe(target);
  });

  it('reports the checked child order when a strategy’s land hook sorts the target', () => {
    const store = fixture();
    const strategy = {
      name: 'sorted',
      land: () => {
        store.setChildOrder(target, [source, onto]);
        return undefined;
      },
      layout: () => ({ placements: new Map(), affordances: [] }),
    };
    const host = new ContainerHost(store, target, new Map([['strip', strategy]]));
    const engine = new DragEngine(store);
    const commit = vi.fn();
    engine.registerOrderControl(target, commit);
    engine.addDropTarget(target, { bounds });

    aim(engine);
    expect(engine.previewOutcome?.reader.getNode(target)?.container?.childOrder).toEqual([
      source,
      onto,
    ]);
    engine.drop();

    expect(commit).toHaveBeenCalledWith(
      [source, onto],
      expect.objectContaining({ toOrder: [source, onto] }),
    );
    expect(store.truth.getParent(source)?.id).toBe(away);
    host.destroy();
  });

  it.each([
    'source',
    'requested',
    'requested changed',
    'settled',
    'both',
    'back',
    'unrelated',
  ] as const)('checks a redirected landing with %s order control', (control) => {
    const store = fixture();
    add(store, { id: group, container: plainStrip });
    const settled = control === 'back' ? away : outer;
    const strategy = {
      name: 'redirect',
      land: () => {
        store.moveNode(source, settled, 0);
        if (control === 'unrelated' || control === 'requested changed') store.moveNode(onto, group);
        return undefined;
      },
      layout: () => ({ placements: new Map(), affordances: [] }),
    };
    const host = new ContainerHost(store, target, new Map([['strip', strategy]]));
    const engine = new DragEngine(store);
    engine.addDropTarget(target, { bounds });
    const from = vi.fn();
    const requested = vi.fn();
    const destination = vi.fn();
    if (control === 'source' || control === 'both' || control === 'back')
      engine.registerOrderControl(away, from);
    if (control === 'requested' || control === 'requested changed')
      engine.registerOrderControl(target, requested);
    if (control === 'settled' || control === 'both')
      engine.registerOrderControl(outer, destination);
    if (control === 'unrelated') engine.registerOrderControl(group, from);

    aim(engine);
    const accepted = control !== 'settled' && control !== 'unrelated';
    expect(engine.state()?.hover?.accepted).toBe(accepted);
    engine.drop();
    expect(store.truth.getParent(source)?.id).toBe(control === 'requested' ? settled : away);
    const change = { fromParentId: away, toParentId: settled, insertIndex: 0 };
    if (control === 'requested') expect(requested).not.toHaveBeenCalled();
    if (control === 'requested changed')
      expect(requested).toHaveBeenCalledExactlyOnceWith(
        [],
        expect.objectContaining({ ...change, toOrder: [source] }),
      );
    if (control === 'source' || control === 'both')
      expect(from).toHaveBeenCalledExactlyOnceWith(
        [],
        expect.objectContaining({ ...change, toOrder: [source] }),
      );
    if (control === 'both')
      expect(destination).toHaveBeenCalledExactlyOnceWith(
        [source],
        expect.objectContaining(change),
      );
    if (control === 'back')
      expect(from).toHaveBeenCalledExactlyOnceWith([source], expect.objectContaining(change));
    if (!accepted) {
      expect(from).not.toHaveBeenCalled();
      expect(destination).not.toHaveBeenCalled();
    }
    host.destroy();
  });

  it('replays an end insertion with the index before its outgoing group prunes', () => {
    const store = new Store();
    add(store, { id: target, container: plainStrip });
    add(store, { id: group, parentId: target, container: { ...plainStrip, autoPrune: true } });
    add(store, { id: source, parentId: group });
    add(store, { id: onto, parentId: target });
    add(store, { id: away, parentId: target });
    const engine = new DragEngine(store);
    engine.addDropTarget(target, { bounds, getDropIntent: () => ({ kind: 'insert', index: 3 }) });
    const owner = vi.fn();
    engine.registerOrderControl(target, owner);

    aim(engine);
    expect(engine.state()?.hover?.accepted).toBe(true);
    engine.drop();

    expect(owner).toHaveBeenCalledExactlyOnceWith(
      [onto, away, source],
      expect.objectContaining({
        insertIndex: 3,
        toParentId: target,
      }),
    );
    const replay = owner.mock.calls[0]?.[1];
    expect(replay).toBeDefined();
    store.moveNode(replay.movedId, replay.toParentId, replay.insertIndex);
    expect(store.getContainerView(target)?.childOrder).toEqual([onto, away, source]);
  });

  it.each(['outer', 'destination', 'source', 'none'] as const)(
    'settles a dissolving destination with %s control',
    (controlled) => {
      const store = new Store();
      add(store, { id: outer, container: plainStrip });
      add(store, { id: target, parentId: outer, container: { ...plainStrip, autoUnsplit: true } });
      add(store, { id: group, parentId: target, container: { ...plainStrip, autoPrune: true } });
      add(store, { id: source, parentId: group });
      const engine = new DragEngine(store);
      engine.addDropTarget(target, { bounds, getDropIntent: () => ({ kind: 'insert', index: 0 }) });
      const owner = vi.fn();
      const controlledId = { outer, destination: target, source: group, none: undefined }[
        controlled
      ];
      if (controlledId !== undefined) engine.registerOrderControl(controlledId, owner);
      aim(engine);
      expect(engine.state()?.hover?.accepted).toBe(controlled === 'none');
      if (controlled === 'none') {
        expect(engine.state()?.hover?.insertIndex).toBeUndefined();
        expect(engine.state()?.hover?.intent).toBeUndefined();
      }
      engine.drop();

      expect(owner).not.toHaveBeenCalled();
      if (controlled !== 'none') {
        expect(store.truth.getParent(source)?.id).toBe(group);
        expect(store.getContainerView(outer)?.childOrder).toEqual([target]);
      } else {
        expect(store.truth.getNode(group)).toBeUndefined();
        expect(store.truth.getNode(target)).toBeUndefined();
        expect(store.truth.getParent(source)?.id).toBe(outer);
        expect(store.getContainerView(outer)?.childOrder).toEqual([source]);
      }
    },
  );
});

it.each(['stack', 'split'] as const)(
  'discards a %s whose target moves while the host names the wrapper at release',
  (kind) => {
    const store = fixture();
    add(store, { id: group, parentId: outer, container: plainStrip });
    const inner = asNodeId('inner');
    add(store, { id: inner, parentId: outer, container: plainStrip });
    store.moveNode(onto, group);
    const before = coreOf(store).version;
    const moveTarget = () => {
      store.moveNode(onto, inner);
      return asNodeId('named');
    };
    const yes = () => true;
    const committed = commitDrop(
      createDropWorld(store),
      { makeStackId: moveTarget, makeSplitId: moveTarget, splitConfig: undefined },
      source,
      () => ({
        targetId: outer,
        intent:
          kind === 'stack'
            ? { kind, ontoId: onto }
            : { kind, ontoId: onto, axis: 'x', edge: 'end' },
      }),
      yes,
      yes,
    );
    expect(committed).toBe(false);
    expect(store.truth.getNode(asNodeId('named'))).toBeUndefined();
    expect(store.truth.getParent(source)?.id).toBe(away);
    expect(coreOf(store).version).toBe(before);
  },
);

it.each(['hide', 'lock.accept', 'lock.move'] as const)(
  'refuses an insert or cell release invalidated by a measurement (%s)',
  (change) => {
    const store = fixture();
    const cell = change === 'lock.move';
    if (cell) {
      store.setStrategy(target, 'grid');
      store.moveNode(source, target);
      store.patchPlacement(source, { cell: { col: 0, row: 0 } });
    }
    const world = {
      ...createDropWorld(store),
      naturalSizeOf: () => {
        if (change === 'hide') store.hideNode(target);
        else if (change === 'lock.accept') store.setLock(target, { accept: true });
        else store.setLock(source, { move: true });
        return undefined;
      },
    };
    const yes = () => true;
    expect(
      commitDrop(
        world,
        {
          makeStackId: () => asNodeId('stack'),
          makeSplitId: () => asNodeId('split'),
          splitConfig: undefined,
        },
        source,
        () =>
          cell
            ? { targetId: target, intent: { kind: 'cell', cell: { col: 1, row: 0 } } }
            : { targetId: target },
        yes,
        yes,
      ),
    ).toBe(false);
    expect(store.truth.getParent(source)?.id).toBe(cell ? target : away);
    if (cell) expect(store.truth.getPlacement(source).cell).toEqual({ col: 0, row: 0 });
  },
);

it('rechecks the pointer when naming a wrapper moves the target’s ancestor', () => {
  const store = fixture();
  const carrier = asNodeId('carrier');
  add(store, { id: carrier, parentId: outer, container: plainStrip });
  add(store, { id: group, parentId: carrier, container: plainStrip });
  store.moveNode(onto, group);
  const wrapper = asNodeId('named');
  const makeSplitId = () => {
    store.moveNode(carrier, away);
    return wrapper;
  };
  const candidate = () =>
    store.truth.getParent(carrier)?.id === outer
      ? ({
          targetId: group,
          intent: { kind: 'split', ontoId: onto, axis: 'x', edge: 'start' },
        } as const)
      : undefined;
  const yes = () => true;
  expect(
    commitDrop(
      createDropWorld(store),
      { makeSplitId, makeStackId: () => asNodeId('stack'), splitConfig: undefined },
      source,
      candidate,
      yes,
      yes,
    ),
  ).toBe(false);
  expect(store.truth.getNode(wrapper)).toBeUndefined();
  expect(store.truth.getParent(source)?.id).toBe(away);
});

it('refuses a stack join whose landing changes an order it does not offer', () => {
  const store = fixture();
  add(store, { id: group, container: plainStrip });
  store.setStrategy(target, 'stack');
  const strategy = {
    ...stackStrategy,
    land: ({ state }: { state: unknown }) => {
      store.moveNode(onto, group);
      return state;
    },
  };
  const host = new ContainerHost(store, target, new Map([['stack', strategy as never]]));
  const engine = new DragEngine(store);
  engine.addDropTarget(target, { bounds, getDropIntent: () => ({ kind: 'stack', ontoId: onto }) });
  const owner = vi.fn();
  const release = engine.registerOrderControl(group, owner);

  aim(engine);
  expect(engine.state()?.hover?.accepted).toBe(false);
  engine.drop();
  expect(store.truth.getParent(source)?.id).toBe(away);
  expect(store.getContainerView(group)?.childOrder).toEqual([]);
  expect(owner).not.toHaveBeenCalled();

  release();
  aim(engine);
  engine.drop();
  expect(store.getContainerView(group)?.childOrder).toEqual([onto]);
  host.destroy();
});

describe('a landing that sends the pane to another container', () => {
  type Refusal = 'config' | 'max' | 'lock' | 'policy' | 'strategy' | 'none';

  /** `target` routes what lands in it to `outer`, which refuses it by one rule. */
  function redirected(refusal: Refusal, joins: boolean) {
    const store = fixture();
    add(store, { id: group, parentId: outer });
    if (joins) store.setStrategy(target, 'stack');
    if (refusal === 'config') store.updateContainerConfig(outer, { accepts: false });
    if (refusal === 'max') store.updateContainerConfig(outer, { accepts: { max: 1 } });
    if (refusal === 'lock') store.setLock(outer, { accept: true });
    const canAccept = vi.fn(() => refusal !== 'strategy');
    const land = ({ state }: { state: unknown }) => {
      store.moveNode(source, outer, undefined, { force: true });
      return state;
    };
    const router = { ...(joins ? stackStrategy : stripStrategy), land };
    const hosts = [
      new ContainerHost(store, target, new Map([[joins ? 'stack' : 'strip', router as never]])),
      new ContainerHost(
        store,
        outer,
        new Map([['strip', { ...stripStrategy, canAccept } as never]]),
      ),
    ];
    const engine = new DragEngine(store);
    engine.addDropTarget(target, {
      bounds,
      // It takes anything itself, which says nothing for the container it routes to.
      acceptPolicy: () => true,
      ...(joins ? { getDropIntent: () => ({ kind: 'stack', ontoId: onto }) as const } : {}),
    });
    if (refusal === 'policy')
      engine.addDropTarget(outer, { bounds: () => null, acceptPolicy: () => false });
    const end = () => {
      for (const host of hosts) host.destroy();
    };
    return { store, engine, canAccept, end };
  }

  it.each(
    (['config', 'max', 'lock', 'policy', 'strategy', 'none'] as const).flatMap((refusal) => [
      { refusal, kind: 'insert' },
      { refusal, kind: 'stack' },
    ]),
  )('asks where it settles about $kind drops (refused by $refusal)', ({ refusal, kind }) => {
    const { store, engine, canAccept, end } = redirected(refusal, kind === 'stack');
    aim(engine);
    expect(engine.state()?.hover?.accepted).toBe(refusal === 'none');
    engine.drop();
    expect(store.truth.getParent(source)?.id).toBe(refusal === 'none' ? outer : away);
    if (refusal === 'none')
      expect(canAccept).toHaveBeenLastCalledWith(
        [expect.objectContaining({ id: group }), expect.objectContaining({ id: source })],
        expect.anything(),
        expect.objectContaining({ sourceId: source, reorder: false }),
      );
    end();
  });

  it('rechecks a redirected policy when its layer disappears and returns', () => {
    const { engine, end } = redirected('none', false);
    let present = true;
    const reject = vi.fn(() => false);
    engine.addDropTarget(outer, { bounds: () => null });
    engine.addDropTarget(outer, {
      present: () => present,
      bounds: () => null,
      acceptPolicy: reject,
    });
    aim(engine);
    expect(engine.state()?.hover?.accepted).toBe(false);
    engine.sampleFrame();
    expect(reject).toHaveBeenCalledOnce();
    present = false;
    engine.sampleFrame();
    expect(engine.state()?.hover?.accepted).toBe(true);
    present = true;
    engine.sampleFrame();
    expect(engine.state()?.hover?.accepted).toBe(false);
    engine.drop();
    end();
  });

  it.each(['config', 'policy', 'none'] as const)(
    'asks where a keyboard move settles (refused by %s)',
    (refusal) => {
      const { store, engine, end } = redirected(refusal, false);
      const world = {
        store,
        getStrategy: undefined,
        naturalSizeOf: undefined,
        orderControlFor: () => undefined,
      };
      const policyFor = (id: NodeId) => engine.acceptPolicyFor(id);
      expect(checkReparentPolicy(world, source, target, 0, policyFor)).toEqual(
        refusal === 'none' ? { parentId: outer, at: 1 } : undefined,
      );
      end();
    },
  );

  it.each(['replace', 'add', 'reveal'] as const)(
    'counts redirected growth after a hook can %s',
    (mode) => {
      const store = fixture();
      const settled = mode === 'reveal' ? away : outer;
      add(store, { id: group, parentId: settled });
      if (mode === 'reveal') store.hideNode(group);
      store.updateContainerConfig(settled, { accepts: { max: mode === 'reveal' ? 1 : 0 } });
      const land = () => {
        store.moveNode(source, settled);
        if (mode === 'replace') store.moveNode(group, away);
        if (mode === 'reveal') store.showNode(group);
      };
      const host = new ContainerHost(
        store,
        target,
        new Map([['strip', { ...stripStrategy, land } as never]]),
      );
      try {
        const world = {
          store,
          getStrategy: undefined,
          naturalSizeOf: undefined,
          orderControlFor: () => undefined,
        };
        expect(checkReparentPolicy(world, source, target, 0)).toEqual(
          mode === 'replace' ? { parentId: outer, at: 0 } : undefined,
        );
        const engine = new DragEngine(store);
        engine.addDropTarget(target, { bounds });
        aim(engine);
        expect(engine.state()?.hover?.accepted).toBe(mode === 'replace');
        engine.drop();
        expect(store.truth.getParent(source)?.id).toBe(mode === 'replace' ? outer : away);
        if (mode === 'reveal') expect(store.truth.getNode(group)?.lifecycle.state).toBe('hidden');
      } finally {
        host.destroy();
      }
    },
  );

  it('asks a full source it sends the pane back to about a reorder', () => {
    const store = fixture();
    store.updateContainerConfig(away, { accepts: { max: 0 } });
    const land = () => {
      store.moveNode(source, away);
      return undefined;
    };
    const canAccept = vi.fn(() => true);
    const hosts = [
      new ContainerHost(store, target, new Map([['strip', { ...stripStrategy, land } as never]])),
      new ContainerHost(
        store,
        away,
        new Map([['strip', { ...stripStrategy, canAccept } as never]]),
      ),
    ];
    const engine = new DragEngine(store);
    engine.addDropTarget(target, { bounds });
    aim(engine);
    expect(engine.state()?.hover?.accepted).toBe(true);
    expect(canAccept).toHaveBeenLastCalledWith(
      [expect.objectContaining({ id: source })],
      expect.anything(),
      expect.objectContaining({ reorder: true }),
    );
    engine.cancel();
    for (const host of hosts) host.destroy();
  });
});

it.each(['stack', 'split'] as const)('discards a %s planned for a replaced incumbent', (kind) => {
  const store = fixture();
  const original = store.truth.getNode(onto)?.lifecycle;
  const replace = () => {
    store.unregisterNode(onto);
    add(store, { id: onto, parentId: target });
    return asNodeId('named');
  };
  const world = createDropWorld(store);
  const offer = () => ({
    targetId: target,
    intent:
      kind === 'split'
        ? ({ kind, ontoId: onto, axis: 'x', edge: 'end' } as const)
        : { kind, ontoId: onto },
  });
  expect(
    commitDrop(
      world,
      { makeStackId: replace, makeSplitId: replace, splitConfig: undefined },
      source,
      offer,
      () => true,
      () => true,
    ),
  ).toBe(false);
  expect(store.truth.getNode(onto)?.lifecycle).toBe(original);
  expect(checkAccept({ ...world, readWrapperId: replace }, source, offer())).toBe(false);
  expect(store.truth.getNode(onto)?.lifecycle).not.toBe(original);
});

it.each(['stack', 'split'] as const)('filters a new %s by the slot it takes', (kind) => {
  const store = fixture();
  const host = new ContainerHost(store, target, new Map([['strip', stripStrategy as never]]), {
    includeChild: ({ id }) => id === onto,
  });
  const engine = new DragEngine(store);
  engine.addDropTarget(target, {
    bounds,
    getDropIntent: () =>
      kind === 'split' ? { kind, ontoId: onto, axis: 'x', edge: 'end' } : { kind, ontoId: onto },
    acceptPolicy: ({ items }) => items.length === 1,
  });
  try {
    aim(engine);
    expect(engine.state()?.hover?.accepted).toBe(true);
    engine.drop();
    expect(store.truth.getParent(source)?.id).toBe(store.truth.getParent(onto)?.id);
  } finally {
    engine.cancel();
    host.destroy();
  }
});

it.each([
  { root: false, replace: false },
  { root: false, replace: true },
  { root: true, replace: false },
  { root: true, replace: true },
])('refuses a hand preview that loses the source (%o)', ({ root, replace }) => {
  const store = fixture();
  const sourceLifecycle = store.truth.getNode(source)?.lifecycle;
  const land = vi.fn(() => {
    store.unregisterNode(source);
    if (replace) add(store, { id: source, parentId: target });
  });
  const strategy = { ...stripStrategy, land } as LayoutStrategy<unknown, string, unknown>;
  const registry = new Map([['strip', strategy]]);
  const viewport = { w: 200, h: 200 };
  const host = new ContainerHost(store, target, registry);
  host.setViewport(viewport);
  try {
    const preview = tryHandPreview(
      store,
      target,
      { insertId: source, insertIndex: 0, cursor: { x: 100, y: 100 } },
      registry,
      new DropTrials(store),
      undefined,
      undefined,
      root
        ? {
            id: target,
            strategyId: 'strip',
            strategy,
            inputs: {
              viewport,
              state: undefined,
              storedState: undefined,
              natural: undefined,
              includeChild: undefined,
              pointer: undefined,
              drag: undefined,
            },
          }
        : undefined,
    );
    expect(land).toHaveBeenCalled();
    expect(preview).toBeUndefined();
    expect(store.truth.getNode(source)?.lifecycle).toBe(sourceLifecycle);
  } finally {
    host.destroy();
  }
});

it.each(['stack', 'split'] as const)('docks a custom headless float during a %s', (kind) => {
  const store = fixture();
  const strategy = floatingStrategy(stripStrategy) as LayoutStrategy<unknown, string, unknown>;
  store.setStrategy(away, 'custom-floats');
  store.setPlacement(source, 'floating', true);
  store.setPlacement(source, 'y', 60);
  const engine = new DragEngine(store, {
    getStrategy: (id) => (id === 'custom-floats' ? strategy : undefined),
  });
  engine.addDropTarget(target, {
    bounds,
    getDropIntent: () =>
      kind === 'split' ? { kind, ontoId: onto, axis: 'x', edge: 'end' } : { kind, ontoId: onto },
  });
  aim(engine);
  expect(engine.state()?.hover?.accepted).toBe(true);
  engine.drop();
  expect(store.truth.getParent(source)?.id).toBe(store.truth.getParent(onto)?.id);
  expect(store.truth.getPlacement(source).floating).toBeUndefined();
});
