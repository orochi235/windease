import { describe, expect, it } from 'vitest';
import type { CollapsePolicy } from '../collapse.js';
import { createNode } from '../constructors.js';
import { stripStrategy } from '../layout/strip/index.js';
import { asNodeId } from '../node.js';
import { Store } from '../store/index.js';
import { runScenario } from './invariants.js';
import { PHOTOSHOP_PANELS } from './overlap-scenarios/presets/photoshop.js';
import { WIN31_ICONS } from './overlap-scenarios/presets/win31.js';
import {
  type ContainerPresetNode,
  type Preset,
  type PresetNode,
  presetProperties,
  presetScenario,
  presetToStore,
  presetTree,
  type RootPresetNode,
  styled,
  withReorder,
} from './preset.js';

type ContainerPreset = Preset & { mechanics: ContainerPresetNode };

const PRESET: ContainerPreset = {
  id: 'tiny',
  source: 'test',
  stress: 'none',
  description: 'test',
  viewport: { w: 300, h: 200 },
  mechanics: {
    id: 'root',
    strategy: 'strip',
    config: { axis: 'x' },
    children: [
      { id: 'a', placement: { size: { w: 100 } } },
      { id: 'inner', strategy: 'stack', children: [{ id: 'b' }, { id: 'c', hidden: true }] },
    ],
  },
};

describe('presets', () => {
  it('builds the tree into a store with containers, membership and visibility', () => {
    const store = presetToStore(PRESET);
    expect(store.getNode(asNodeId('root'))?.container?.childOrder).toEqual(['a', 'inner']);
    expect(store.getNode(asNodeId('b'))?.membership?.parentId).toBe('inner');
    expect(store.getNode(asNodeId('inner'))?.container?.strategyId).toBe('stack');
  });

  it('projects one container into a flat scenario', () => {
    const s = presetScenario(PRESET);
    expect(s.items.map((i) => i.id)).toEqual(['a', 'inner']);
    expect(s.items[0]?.placement?.size).toEqual({ w: 100 });
    expect(s.options).toEqual({ axis: 'x' });
    expect(presetScenario(PRESET, 'inner').id).toBe('tiny/inner');
  });

  it('rejects a duplicate id', () => {
    const dup: Preset = {
      ...PRESET,
      mechanics: { id: 'r', strategy: 'strip', children: [{ id: 'x' }, { id: 'x' }] },
    };
    expect(() => presetToStore(dup)).toThrow(/duplicate/);
  });

  it('rejects a data child that repeats the ID of its containing template', () => {
    const loop: Preset = {
      ...PRESET,
      mechanics: { id: 'dock', strategy: 'strip', item: { strategy: 'strip' } },
      data: { children: { dock: [{ id: 'dock' }] } },
    };
    expect(() => presetTree(loop)).toThrow(/duplicate node id dock/);
  });

  it.each(['state', 'config', 'allowsPinning', 'autoPrune', 'autoUnsplit', 'item'])(
    'rejects a leaf declaring container-only %s',
    (field) => {
      const preset = { ...PRESET, mechanics: { id: 'leaf', [field]: {} } };
      expect(() => presetTree(preset)).toThrow(`leaf sets ${field} but is not a container`);
    },
  );

  it.each(['missing', 'inner', 'c', 'hidden ancestor'])(
    'validates the initial focus target %s before loading any nodes',
    (target) => {
      const store = new Store();
      const existing = asNodeId('missing');
      store.registerNode(createNode({ id: existing, focus: true }));
      const preset =
        target === 'hidden ancestor'
          ? {
              ...PRESET,
              mechanics: { ...PRESET.mechanics, hidden: true },
              data: { initialFocus: 'a' },
            }
          : { ...PRESET, data: { initialFocus: target } };
      expect(() => presetToStore(preset, store)).toThrow(/initialFocus/);
      expect([...store.truth.nodes.keys()]).toEqual([existing]);
      expect(store.focusedId).toBeNull();
    },
  );

  it('reserves a numeric pin before an implicit pin and preserves its grid cell', () => {
    const store = new Store();
    const editor = asNodeId('editor');
    const observed: unknown[] = [];
    store.events.on('node.reordered', ({ id }) => {
      if (id === editor) observed.push([store.getPinnedIndex(id), store.getPlacement(id).cell]);
    });
    presetToStore(
      {
        ...PRESET,
        mechanics: {
          id: 'grid',
          strategy: 'grid',
          children: [
            { id: 'toolbar', placement: { pinned: true } },
            { id: 'editor', placement: { pinned: 0, cell: { col: 2, row: 0 } } },
          ],
        },
      },
      store,
    );
    expect(store.getContainerView(asNodeId('grid'))?.childOrder).toEqual(['editor', 'toolbar']);
    expect(store.getPinnedIndex(editor)).toBe(0);
    expect(store.getPinnedIndex(asNodeId('toolbar'))).toBe(1);
    expect(store.getPlacement(editor).cell).toEqual({ col: 2, row: 0 });
    expect(observed).toEqual([[0, { col: 2, row: 0 }]]);
  });

  it('only pins original children and tolerates a registration listener removing a pane', () => {
    const store = new Store();
    const existing = asNodeId('existing');
    const redirected = asNodeId('redirected');
    const removed = asNodeId('removed');
    const incumbent = asNodeId('incumbent');
    store.registerNode(
      createNode({ id: existing, container: { strategyId: 'strip', config: {} } }),
    );
    store.registerNode(createNode({ id: incumbent, parentId: existing }));
    store.events.on('node.registered', ({ id }) => {
      if (id === redirected) store.moveNode(id, existing);
      if (id === removed) store.unregisterNode(id);
    });
    presetToStore(
      {
        ...PRESET,
        mechanics: {
          id: 'arrivals',
          strategy: 'strip',
          children: [
            { id: redirected, placement: { pinned: 0 } },
            { id: removed, placement: { pinned: true }, hidden: true },
          ],
        },
      },
      store,
    );
    expect(store.getContainerView(existing)?.childOrder).toEqual([incumbent, redirected]);
    expect(store.getPinnedIndex(redirected)).toBeNull();
    expect(store.truth.getNode(removed)).toBeUndefined();
  });

  it('validates the effective stack selection and reports it after the declared tab hides', () => {
    const preset: Preset = {
      ...PRESET,
      mechanics: {
        id: 'stack',
        strategy: 'stack',
        config: { activeId: 'hidden', fallback: 'next' },
        children: [{ id: 'earlier' }, { id: 'hidden', hidden: true }, { id: 'later' }],
      },
      data: { initialFocus: 'earlier' },
    };
    const store = new Store();
    expect(() => presetToStore(preset, store)).toThrow(
      'initialFocus earlier cannot be entered: stack shows later instead of earlier',
    );
    expect(store.truth.nodes.size).toBe(0);
    expect(
      presetProperties(preset).find(({ label }) => label === 'Strategy: stack')?.value,
    ).toContain('activeId later');
    expect(presetToStore({ ...preset, data: { initialFocus: 'later' } }).focusedId).toBe('later');
  });

  it.each([undefined, 'a'])(
    'reports the tab a fallback selects when the hidden tab was active (activeId %s)',
    (activeId) => {
      const preset: Preset = {
        ...PRESET,
        mechanics: {
          id: 'stack',
          strategy: 'stack',
          config: { fallback: 'next', ...(activeId && { activeId }) },
          children: [{ id: 'a', hidden: true }, { id: 'b' }],
        },
      };
      expect(presetToStore(preset).getContainerView(asNodeId('stack'))?.config).toMatchObject({
        activeId: 'b',
      });
      expect(
        presetProperties(preset).find(({ label }) => label === 'Strategy: stack')?.value,
      ).toContain('activeId b');
    },
  );

  it.each([
    ['zoom', { zoom: 'editor' }, 'editor'],
    ['maxItems', { maxItems: 1 }, 'output'],
  ])('rejects initial focus on a strip pane that %s withholds', (_, config, shown) => {
    const focusing = (initialFocus: string): Preset => ({
      ...PRESET,
      mechanics: {
        id: 'work',
        strategy: 'strip',
        config: { fill: true, ...config },
        children: [
          { id: 'editor' },
          { id: 'side', strategy: 'strip', children: [{ id: 'preview' }] },
          { id: 'output', placement: { pinned: true } },
        ],
      },
      data: { initialFocus },
    });
    const store = new Store();
    expect(() => presetToStore(focusing('preview'), store)).toThrow(
      `initialFocus preview cannot be entered: work shows ${shown} instead of side`,
    );
    expect(store.truth.nodes.size).toBe(0);
    expect(presetToStore(focusing(shown)).focusedId).toBe(shown);
  });

  it('focuses any visible child of a stack rendered in flow', () => {
    const store = presetToStore({
      ...PRESET,
      mechanics: {
        id: 'stack',
        strategy: 'stack',
        hints: { render: 'flow' },
        children: [{ id: 'a' }, { id: 'b' }],
      },
      data: { initialFocus: 'b' },
    });
    expect(store.focusedId).toBe('b');
  });

  it('validates root placement for properties and omits false feature flags', () => {
    const preset: Preset = {
      ...PRESET,
      mechanics: {
        id: 'root',
        strategy: 'desktop',
        autoPrune: true,
        autoUnsplit: true,
        children: [
          { id: 'tools', placement: { layer: 'top', icon: true } },
          { id: 'canvas', placement: { floating: false, minimized: false, icon: false } },
        ],
      },
    };
    const properties = new Map(presetProperties(preset).map(({ label, value }) => [label, value]));
    expect(properties.get('placement.layer')).toBe('1 node');
    expect(properties.get('placement.icon')).toBe('1 node');
    for (const label of ['placement.floating', 'placement.minimized', 'Auto-prune', 'Auto-unsplit'])
      expect(properties.has(label)).toBe(false);
    expect(() =>
      presetProperties({
        ...preset,
        // @ts-expect-error Untyped presets still get the loader error.
        mechanics: { ...preset.mechanics, placement: { size: { w: 30 } } },
      }),
    ).toThrow('placement on root requires a parent');
  });

  it('rejects duplicate numeric pin slots before mutating a supplied store', () => {
    const store = new Store();
    const existing = asNodeId('existing');
    store.registerNode(createNode({ id: existing }));

    expect(() =>
      presetToStore(
        {
          ...PRESET,
          mechanics: {
            id: 'grid',
            strategy: 'grid',
            children: [
              { id: 'first', placement: { pinned: 0 } },
              { id: 'second', placement: { pinned: 0, cell: { col: 2, row: 0 } } },
            ],
          },
        },
        store,
      ),
    ).toThrow('first and second both pin slot 0 in grid');
    expect([...store.truth.nodes.keys()]).toEqual([existing]);
  });

  it('leaves a supplied store intact for colliding IDs or children under a leaf', () => {
    const store = new Store();
    const existing = asNodeId('already');
    store.registerNode(createNode({ id: existing }));
    const invalid = [
      [{ id: 'ok' }, { id: 'ok' }],
      [{ id: 'ok' }, { id: 'already' }],
      [{ id: 'ok' }, { id: 'leaf', children: [{ id: 'child' }] }],
    ];
    for (const children of invalid) {
      expect(() =>
        presetToStore(
          {
            ...PRESET,
            mechanics: { id: 'new', strategy: 'strip', children: children as PresetNode[] },
          },
          store,
        ),
      ).toThrow();
      expect(store.truth.getNode(asNodeId('new'))).toBeUndefined();
      expect(store.truth.getNode(asNodeId('ok'))).toBeUndefined();
      expect(store.truth.getNode(existing)).toBeDefined();
    }
  });
});

describe('preset container flags', () => {
  const flagged: ContainerPreset = {
    id: 'flags',
    source: 'test',
    stress: 'none',
    description: 'test',
    viewport: { w: 300, h: 200 },
    mechanics: {
      id: 'root',
      strategy: 'strip',
      config: { axis: 'x' },
      allowsPinning: false,
      children: [
        {
          id: 'group',
          strategy: 'strip',
          config: { axis: 'y' },
          autoUnsplit: true,
          children: [{ id: 'a' }, { id: 'b' }],
        },
        { id: 'c' },
        { id: 'tray', strategy: 'strip', config: {}, autoPrune: true, children: [{ id: 'd' }] },
      ],
    },
  };

  it('carries allowsPinning and autoUnsplit onto the store nodes', () => {
    const store = presetToStore(flagged);
    expect(store.getNode(asNodeId('root'))?.container?.allowsPinning).toBe(false);
    expect(store.getNode(asNodeId('group'))?.container?.autoUnsplit).toBe(true);
    expect(store.getNode(asNodeId('group'))?.container?.allowsPinning).toBe(true);
  });

  it('leaves a declared child unpinned when the preset disables pinning', () => {
    const store = presetToStore({
      ...flagged,
      mechanics: { ...flagged.mechanics, children: [{ id: 'tool', placement: { pinned: true } }] },
    });
    expect(store.getPinnedIndex(asNodeId('tool'))).toBeNull();
    expect(store.getContainerView(asNodeId('root'))?.childOrder).toEqual(['tool']);
  });

  it('unsplits the group when a removal leaves it one child', () => {
    const store = presetToStore(flagged);
    store.unregisterNode(asNodeId('a'));
    expect(store.getNode(asNodeId('group'))).toBeUndefined();
    expect(store.getContainerView(asNodeId('root'))?.childOrder).toEqual(['b', 'c', 'tray']);
  });

  it('carries autoPrune, removing the container a removal empties', () => {
    const store = presetToStore(flagged);
    expect(store.getContainerView(asNodeId('tray'))?.autoPrune).toBe(true);
    store.unregisterNode(asNodeId('d'));
    expect(store.getNode(asNodeId('tray'))).toBeUndefined();
  });

  it('lists both in the properties', () => {
    const labels = presetProperties(flagged).map((r) => r.label);
    expect(labels).toContain('Auto-unsplit');
    expect(labels).toContain('Auto-prune');
    expect(labels).toContain('Pinning refused');
  });
});

describe('preset state and visibility', () => {
  const withState: Preset = {
    id: 's',
    source: 'test',
    stress: 'none',
    description: 'test',
    viewport: { w: 100, h: 100 },
    mechanics: {
      id: 'root',
      strategy: 'floating',
      state: { positions: { a: { x: 5, y: 6 } } },
      children: [{ id: 'a' }, { id: 'b', hidden: true }],
    },
  };

  it('writes container state and carries it into the scenario', () => {
    expect(presetToStore(withState).getContainerState(asNodeId('root'))).toEqual({
      positions: { a: { x: 5, y: 6 } },
    });
    expect(presetScenario(withState).state).toEqual({ positions: { a: { x: 5, y: 6 } } });
  });

  it('leaves hidden children out of the scenario', () => {
    expect(presetScenario(withState).items.map((i) => i.id)).toEqual(['a']);
  });

  it('loads locked state and visibility before using the declared stack fallback', () => {
    const store = presetToStore({
      ...withState,
      mechanics: {
        id: 'root',
        strategy: 'stack',
        config: { activeId: 'b', fallback: 'next' },
        lock: { arrange: true },
        state: { saved: true },
        children: [{ id: 'a' }, { id: 'b', hidden: true, lock: { hide: true } }, { id: 'c' }],
      },
    });
    const root = asNodeId('root');
    expect(store.getContainerState(root)).toEqual({ saved: true });
    expect(store.isLocked(root, 'arrange')).toBe(true);
    expect(store.getNode(asNodeId('b'))?.lifecycle.state).toBe('hidden');
    expect(store.isLocked(asNodeId('b'), 'hide')).toBe(true);
    expect(store.getContainerView(root)?.config).toMatchObject({ activeId: 'c' });
  });

  it('applies the selected initial focus after loading the tree', () => {
    const store = presetToStore({ ...PRESET, data: { initialFocus: 'a' } });
    expect(store.focusedId).toBe('a');
  });

  it('includes the hidden slot and placement a flat strip needs for reveal', () => {
    const scenario = presetScenario({
      ...PRESET,
      mechanics: {
        id: 'root',
        strategy: 'strip',
        config: { axis: 'x', resizeMode: 'neighbor', overshoot: 'hide' },
        children: [
          { id: 'left' },
          { id: 'hidden', hidden: true, placement: { size: { w: 100 } } },
          { id: 'right' },
        ],
      },
    });
    expect(scenario.hidden).toEqual([{ id: 'hidden', before: 1, placement: { size: { w: 100 } } }]);
    expect(runScenario(stripStrategy, scenario).affordances.some((aff) => aff.reveal)).toBe(true);
  });
});

describe('presetProperties', () => {
  it('reports shares and sticky panes without counting an explicit false lock', () => {
    const properties = presetProperties({
      ...PRESET,
      mechanics: {
        id: 'root',
        strategy: 'strip',
        children: [{ id: 'a', placement: { share: 2, sticky: true }, lock: { resize: false } }],
      },
    });
    expect(properties.map(({ label }) => label)).toEqual(
      expect.arrayContaining(['placement.share', 'placement.sticky']),
    );
    expect(properties.map(({ label }) => label)).not.toContain('Locked');
  });
  it('reports explicit cells and omits pins the loader will not apply', () => {
    const input: Preset = {
      ...PRESET,
      mechanics: {
        id: 'grid',
        strategy: 'grid',
        allowsPinning: false,
        children: [
          { id: 'a', placement: { pinned: true, cell: { col: 1, row: 0 } } },
          { id: 'b', placement: { pinned: false } },
        ],
      },
    };
    const properties = presetProperties(input);
    expect(properties).toContainEqual({ label: 'placement.cell', value: '1 node' });
    expect(properties.some(({ label }) => label === 'placement.pinned')).toBe(false);
  });

  it('reports floating Photoshop panels and minimized Windows icons', () => {
    expect(presetProperties(PHOTOSHOP_PANELS)).toContainEqual({
      label: 'placement.floating',
      value: '1 node',
    });
    expect(presetProperties(WIN31_ICONS)).toContainEqual({
      label: 'placement.minimized',
      value: '15 nodes',
    });
  });

  it('counts only locks supported by the node’s capabilities', () => {
    const lock = { accept: true };
    const input: Preset = {
      ...PRESET,
      mechanics: { id: 'root', strategy: 'strip', lock, children: [{ id: 'leaf', lock }] },
    };
    expect(presetToStore(input).getNode(asNodeId('leaf'))?.lock).toBeUndefined();
    expect(presetProperties(input)).toContainEqual({ label: 'Locked', value: '1 node' });
  });

  it('reports the aspect and turn hints used by shaped strip panes', () => {
    const input: Preset = {
      ...PRESET,
      mechanics: {
        id: 'root',
        strategy: 'strip',
        config: { crossAlign: 'center' },
        children: [
          { id: 'photo', hints: { aspect: 1.5 } },
          { id: 'portrait', hints: { turn: 90 } },
        ],
      },
    };
    expect(presetProperties(input)).toEqual(
      expect.arrayContaining([
        { label: 'hints.aspect', value: '1 node' },
        { label: 'hints.turn', value: '1 node' },
      ]),
    );
  });

  it('reads the viewport, node counts, strategies with config, and features in use', () => {
    expect(presetProperties(PRESET)).toEqual([
      { label: 'Viewport', value: '300 × 200' },
      { label: 'Nodes', value: '5 (2 containers, 3 panes), 3 levels deep' },
      { label: 'Strategy: strip', value: '1 container — axis x' },
      { label: 'Strategy: stack', value: '1 container' },
      { label: 'placement.size', value: '1 node' },
      { label: 'Hidden', value: '1 node' },
    ]);
  });
});

describe('presetTree', () => {
  const split: Preset = {
    ...PRESET,
    mechanics: {
      id: 'root',
      strategy: 'strip',
      config: { axis: 'x' },
      children: [
        { id: 'a', meta: { spacer: false }, hints: { minSize: { w: 10, h: 0 } } },
        { id: 'inner', strategy: 'stack', children: [{ id: 'b' }] },
      ],
    },
    data: {
      nodes: {
        a: {
          meta: { title: 'A' },
          hints: { preferredSize: { w: 50, h: 20 } },
          className: 'product-a',
        },
        c: { meta: { title: 'C' } },
      },
      children: { inner: [{ id: 'c' }, { id: 'd' }] },
    },
  };

  it('merges meta, preferredSize and className onto the node, keeping what mechanics set', () => {
    const a = presetTree(split).children?.[0];
    expect(a?.meta).toEqual({ spacer: false, title: 'A', className: 'product-a' });
    expect(a?.hints).toEqual({ minSize: { w: 10, h: 0 }, preferredSize: { w: 50, h: 20 } });
  });

  it('appends data children after the container’s own, and merges data onto them too', () => {
    const inner = presetTree(split).children?.[1];
    expect(inner?.children?.map((c) => c.id)).toEqual(['b', 'c', 'd']);
    expect(inner?.children?.[1]?.meta).toEqual({ title: 'C' });
    expect(presetToStore(split).getNode(asNodeId('inner'))?.container?.childOrder).toEqual([
      'b',
      'c',
      'd',
    ]);
  });

  it('leaves the mechanics untouched', () => {
    presetTree(split);
    expect(split.mechanics.children?.[0]?.meta).toEqual({ spacer: false });
    expect(split.mechanics.children?.[1]?.children).toHaveLength(1);
  });

  it('throws on a data key naming no node, with the preset and the id', () => {
    expect(() => presetTree({ ...split, data: { nodes: { ghost: { meta: {} } } } })).toThrow(
      'preset tiny: data.nodes names unknown node ghost',
    );
    expect(() => presetTree({ ...split, data: { children: { ghost: [{ id: 'x' }] } } })).toThrow(
      'preset tiny: data.children names unknown node ghost',
    );
  });

  it('throws when data children target a node that is not a container', () => {
    expect(() => presetTree({ ...split, data: { children: { a: [{ id: 'x' }] } } })).toThrow(
      /preset tiny: data.children names a, which is not a container/,
    );
  });
});

describe('item templates', () => {
  const panes: ContainerPreset = {
    id: 'tmux-ish',
    source: 'test',
    stress: 'none',
    description: 'test',
    viewport: { w: 400, h: 100 },
    mechanics: {
      id: 'row',
      strategy: 'strip',
      item: { hints: { minSize: { w: 8, h: 0 } }, placement: { size: { w: 50 } } },
      children: [{ id: 'fixed' }],
    },
    data: {
      children: {
        row: [
          { id: 'a', meta: { title: 'A' } },
          { id: 'b', placement: { size: { w: 120 }, pinned: 0 } },
        ],
      },
    },
  };

  it('gives every data child the container template, the child winning key by key', () => {
    const [fixed, a, b] = presetTree(panes).children ?? [];
    expect(fixed).toEqual({ id: 'fixed' });
    expect(a).toEqual({
      id: 'a',
      meta: { title: 'A' },
      hints: { minSize: { w: 8, h: 0 } },
      placement: { size: { w: 50 } },
    });
    expect(b?.placement).toEqual({ size: { w: 120 }, pinned: 0 });
    expect(b?.hints).toEqual({ minSize: { w: 8, h: 0 } });
  });

  it('merges partial lock overrides and puts a declared pin in its saved slot', () => {
    const store = presetToStore({
      ...panes,
      mechanics: { ...panes.mechanics, item: { lock: { move: true, resize: true } } },
      data: {
        children: {
          row: [{ id: 'a' }, { id: 'b', placement: { pinned: 0 }, lock: { resize: false } }],
        },
      },
    });
    const b = asNodeId('b');
    expect(store.getContainerView(asNodeId('row'))?.childOrder).toEqual(['b', 'fixed', 'a']);
    expect(store.getPinnedIndex(b)).toBe(0);
    expect(store.isLocked(b, 'move')).toBe(true);
    expect(store.isLocked(b, 'resize')).toBe(false);
  });
});

describe('styled', () => {
  it('keeps a class keyed by __proto__ as ordinary preset data', () => {
    const dressed = styled(
      {
        ...PRESET,
        mechanics: { id: 'root', strategy: 'strip', children: [{ id: '__proto__' }] },
      },
      '',
      { ['__proto__']: 'special' },
    );
    expect(Object.hasOwn(dressed.data?.nodes ?? {}, '__proto__')).toBe(true);
    expect(presetTree(dressed).children?.[0]?.meta).toEqual({ className: 'special' });
  });
  it('sets data.css and adds class names, changing nothing else in the tree', () => {
    const dressed = styled(PRESET, '.x { color: red; }', { a: 'product-a' });
    expect(dressed.data?.css).toBe('.x { color: red; }');
    const [a, inner] = presetTree(dressed).children ?? [];
    expect(a).toEqual({
      id: 'a',
      placement: { size: { w: 100 } },
      meta: { className: 'product-a' },
    });
    expect(inner).toEqual(presetTree(PRESET).children?.[1]);
  });

  it('keeps what data.nodes already says about a node it adds a class to', () => {
    const titled: Preset = { ...PRESET, data: { nodes: { a: { meta: { title: 'A' } } } } };
    expect(styled(titled, '', { a: 'x' }).data?.nodes?.a).toEqual({
      meta: { title: 'A' },
      className: 'x',
    });
  });

  it('adds no data.nodes when there are no classes', () => {
    expect(styled(PRESET, '.x {}').data).toEqual({ css: '.x {}' });
  });
});

describe('withReorder', () => {
  it('sets reorder on every container that leaves it unset, and on no pane', () => {
    const own: Preset = {
      ...PRESET,
      mechanics: { ...PRESET.mechanics, config: { axis: 'x', reorder: true } },
    };
    const tree = presetTree(withReorder(own, 'handle'));
    expect(tree.config).toEqual({ axis: 'x', reorder: true });
    const [a, inner] = tree.children!;
    expect(a!.config).toBeUndefined();
    expect(inner!.config).toEqual({ reorder: 'handle' });
    expect(own.mechanics.children![1]!.config).toBeUndefined();
  });

  it.each([
    [undefined, 'handle'],
    [false, false],
  ] as const)('sets a default on a drop wrapper with reorder %s', (own, expected) => {
    const input: Preset = {
      ...PRESET,
      mechanics: {
        ...PRESET.mechanics,
        config: {
          reorder: undefined,
          drop: { wrap: { strategyId: 'stack', config: { reorder: own } } },
        },
      },
    };
    expect(presetTree(withReorder(input, 'handle')).config).toMatchObject({
      reorder: 'handle',
      drop: { wrap: { config: { reorder: expected } } },
    });
  });

  it('sets a default on wrappers that further split drops create', () => {
    const tabs = { strategyId: 'stack' };
    const input: Preset = {
      ...PRESET,
      mechanics: {
        ...PRESET.mechanics,
        config: {
          drop: {
            split: true,
            wrap: {
              strategyId: 'strip',
              config: { reorder: false, drop: { split: true, wrap: tabs } },
            },
          },
        },
      },
    };
    expect(presetTree(withReorder(input, 'handle')).config).toEqual({
      reorder: 'handle',
      drop: {
        split: true,
        wrap: {
          strategyId: 'strip',
          config: {
            reorder: false,
            drop: { split: true, wrap: { ...tabs, config: { reorder: 'handle' } } },
          },
        },
      },
    });
  });

  it('defaults stack item templates while preserving data child overrides', () => {
    const input: Preset = {
      ...PRESET,
      mechanics: { id: 'dock', strategy: 'strip', item: { strategy: 'stack' } },
      data: {
        children: {
          dock: [
            {
              id: 'regular',
              config: { reorder: undefined, drop: { wrap: { strategyId: 'stack' } } },
            },
            { id: 'fixed', config: { reorder: false } },
            { id: 'split', strategy: 'strip' },
          ],
          regular: [{ id: 'a' }, { id: 'b' }],
          fixed: [{ id: 'c' }, { id: 'd' }],
        },
      },
    };
    const store = presetToStore(withReorder(input, 'handle'));
    expect(store.getContainerView(asNodeId('dock'))?.config).toMatchObject({ reorder: 'handle' });
    expect(store.getContainerView(asNodeId('regular'))?.config).toMatchObject({
      reorder: 'handle',
      drop: { wrap: { strategyId: 'stack', config: { reorder: 'handle' } } },
    });
    expect(store.getContainerView(asNodeId('fixed'))?.config).toMatchObject({ reorder: false });
    expect(store.getContainerView(asNodeId('split'))?.config).toMatchObject({ reorder: 'handle' });
    expect(input.mechanics.item?.config).toBeUndefined();
  });

  it('applies object lock overrides to a boolean item template by axis', () => {
    const store = presetToStore({
      ...PRESET,
      mechanics: { id: 'dock', strategy: 'strip', item: { lock: true } },
      data: { children: { dock: [{ id: 'panel', lock: { resize: false } }] } },
    });
    expect(store.truth.getNode(asNodeId('panel'))?.lock).toEqual({
      move: true,
      destroy: true,
      arrange: true,
    });
  });
});

describe('initial focus is judged by the layout a load leaves', () => {
  const focusing = (mechanics: RootPresetNode, initialFocus: string): Preset => ({
    ...PRESET,
    mechanics,
    data: { initialFocus },
  });
  /** The load is refused with `reason`, and the store neither changes nor says anything. */
  const refuses = async (preset: Preset, reason: string, store = new Store()) => {
    const heard: string[] = [];
    store.events.on('node.registered', ({ id }) => heard.push(id));
    store.events.on('node.unregistered', ({ id }) => heard.push(id));
    const off = store.subscribe(() => heard.push('change'));
    const before = [...store.truth.nodes.keys()];
    expect(() => presetToStore(preset, store)).toThrow(reason);
    // The store notifies on a microtask.
    await Promise.resolve();
    await Promise.resolve();
    off();
    expect([...store.truth.nodes.keys()]).toEqual(before);
    expect(heard).toEqual([]);
  };
  it('leaves the selected tab alone when a registration listener changes it', () => {
    const preset = focusing(
      {
        id: 'tabs',
        strategy: 'stack',
        config: { activeId: 'a' },
        children: [{ id: 'a' }, { id: 'b' }],
      },
      'a',
    );
    const store = new Store();
    store.events.on('node.registered', ({ id }) => {
      if (id === 'tabs') store.updateContainerConfig(id, { activeId: 'b' });
    });
    presetToStore(preset, store);
    expect(store.getContainerView(asNodeId('tabs'))?.config).toMatchObject({ activeId: 'b' });
    expect(store.focusedId).toBeNull();
  });

  it('raises the preset focus when both desktop windows remain enterable', () => {
    const store = presetToStore(
      focusing(
        {
          id: 'desk',
          strategy: 'desktop',
          config: { raise: 'focus' },
          children: [
            { id: 'first', placement: { size: { w: 100, h: 100 } } },
            { id: 'second', placement: { size: { w: 100, h: 100 } } },
          ],
        },
        'first',
      ),
    );
    expect(store.focusedId).toBe('first');
    expect(store.getPlacement(asNodeId('first')).rank).toBeGreaterThan(1);
  });

  it('admits and raises initial focus with the same viewport', () => {
    const preset = focusing({ ...crowded, config: { ...crowded.config, raise: 'focus' } }, 'first');
    const store = presetToStore({ ...preset, viewport: { w: 300, h: 200 } });
    expect(store.focusedId).toBe('first');
    expect(store.getContainerView(asNodeId('row'))?.childOrder).toEqual(['first', 'second']);
  });

  const wide = { size: { w: 200 } };
  const crowded = {
    id: 'row',
    strategy: 'strip',
    config: { axis: 'x', overflowMode: 'unplaced' },
    children: [
      { id: 'first', placement: wide },
      { id: 'second', placement: wide },
    ],
  } satisfies RootPresetNode;

  it('refuses a strip pane the viewport has no room for', async () => {
    await refuses(focusing(crowded, 'second'), 'row shows first instead of second');
    expect(presetToStore(focusing(crowded, 'first')).focusedId).toBe('first');
    const roomy = { ...focusing(crowded, 'second'), viewport: { w: 400, h: 200 } };
    expect(presetToStore(roomy).focusedId).toBe('second');
  });

  it('lays a nested container out at the box its parent gives it', async () => {
    const nested = (w: number): RootPresetNode => ({
      id: 'root',
      strategy: 'strip',
      config: { axis: 'x' },
      children: [{ id: 'side', placement: { size: { w: 500 - w } } }, crowded],
    });
    const at = (w: number) => ({
      ...focusing(nested(w), 'second'),
      viewport: { w: 500, h: 200 },
    });
    await refuses(at(300), 'row shows first instead of second');
    expect(presetToStore(at(420)).focusedId).toBe('second');
  });

  it('refuses a grid cell past the count cap', async () => {
    const grid: RootPresetNode = {
      id: 'grid',
      strategy: 'grid',
      config: { cols: 2, maxItems: 1 },
      children: [{ id: 'first' }, { id: 'second' }],
    };
    await refuses(focusing(grid, 'second'), 'grid shows first instead of second');
    expect(presetToStore(focusing(grid, 'first')).focusedId).toBe('first');
  });

  it('refuses a pane too small to enter', async () => {
    const sliver: RootPresetNode = {
      id: 'row',
      strategy: 'strip',
      config: { fill: true },
      children: [{ id: 'sliver', placement: { size: { w: 0.5 } } }, { id: 'rest' }],
    };
    await refuses(focusing(sliver, 'sliver'), 'row leaves sliver too small to enter');
  });

  it('asks the collapse policy about the config a hidden tab leaves', async () => {
    const root: RootPresetNode = {
      id: 'root',
      strategy: 'strip',
      config: { zoom: 'tabs' },
      children: [
        {
          id: 'tabs',
          strategy: 'stack',
          config: { activeId: 'old', fallback: 'first' },
          children: [{ id: 'old', hidden: true }],
        },
        { id: 'editor' },
      ],
    };
    const collapsePolicy: CollapsePolicy = ({ id, getNode }) =>
      id === 'tabs' && (getNode(id)?.container?.config as { activeId?: string })?.activeId
        ? { extent: 0 }
        : null;
    await refuses(
      focusing(root, 'editor'),
      'root shows tabs instead of editor',
      new Store({ collapsePolicy }),
    );
  });

  it('judges the strategy the store registers under an id, not the id', async () => {
    const root: RootPresetNode = {
      id: 'root',
      strategy: 'stack',
      config: { fill: true },
      children: [{ id: 'a' }, { id: 'b' }],
    };
    const strategies = new Map([['stack', stripStrategy as never]]);
    expect(presetToStore(focusing(root, 'b'), new Store({ strategies })).focusedId).toBe('b');
    await refuses(focusing(root, 'b'), 'root shows a instead of b');
  });

  it('hides siblings one at a time while a fallback picks the tab', async () => {
    const root: RootPresetNode = {
      id: 'root',
      strategy: 'stack',
      config: { activeId: 'old', fallback: 'next', zoom: 'tools' },
      children: [
        { id: 'first' },
        { id: 'closed', hidden: true },
        { id: 'old', hidden: true },
        { id: 'editor' },
        { id: 'tools', strategy: 'strip' },
      ],
    };
    const collapsePolicy: CollapsePolicy = ({ id, getNode }) =>
      id === 'tools' && getNode('closed' as typeof id)?.lifecycle.state === 'hidden'
        ? { extent: 0 }
        : null;
    const store = () => new Store({ collapsePolicy });
    expect(presetToStore(focusing(root, 'editor'), store()).focusedId).toBe('editor');
    await refuses(focusing(root, 'first'), 'root shows editor instead of first', store());
  });

  it('takes a refused load back inside an open transaction, keeping what came before', () => {
    const store = new Store();
    const kept = asNodeId('kept');
    store.transact(() => {
      store.registerNode(createNode({ id: kept }));
      expect(() => presetToStore(focusing(crowded, 'second'), store)).toThrow('row shows first');
      expect([...store.truth.nodes.keys()]).toEqual([kept]);
      presetToStore(focusing(crowded, 'first'), store);
    });
    expect([...store.truth.nodes.keys()]).toEqual([kept, 'row', 'first', 'second']);
    expect(store.focusedId).toBe('first');
  });

  it('accepts a pane in a container no strategy answers for', () => {
    const root: RootPresetNode = {
      id: 'root',
      strategy: 'custom',
      children: [{ id: 'a' }, { id: 'b' }],
    };
    expect(presetToStore(focusing(root, 'b')).focusedId).toBe('b');
  });
});

it.each([
  [undefined, 'hidden'],
  ['next', 'visible'],
  ['first', undefined],
])('reports the stored selection with fallback %s', (fallback, expected) => {
  const preset: Preset = {
    ...PRESET,
    mechanics: {
      id: 'tabs',
      strategy: 'stack',
      config: { activeId: 'hidden', fallback },
      children: [{ id: 'hidden', hidden: true }, { id: 'visible' }],
    },
  };
  const config = presetToStore(preset).getContainerView(asNodeId('tabs'))?.config as
    | { activeId?: string }
    | undefined;
  expect(config?.activeId).toBe(expected);
  const row = presetProperties(preset).find(({ label }) => label === 'Strategy: stack')!.value;
  expect(row.match(/activeId (\w+)/)?.[1]).toBe(expected);
});

it('lists distinct fractional config values at their stored precision', () => {
  const preset: Preset = {
    ...PRESET,
    mechanics: {
      id: 'root',
      strategy: 'strip',
      config: { gap: 0.125 },
      children: [{ id: 'nested', strategy: 'strip', config: { gap: 0.13 } }],
    },
  };
  expect(
    presetProperties(preset).find(({ label }) => label === 'Strategy: strip')?.value,
  ).toContain('gap 0.125 / 0.13');
});

it('skips destroyed registrations, their children, and initial focus', () => {
  const store = new Store();
  store.events.on('node.registered', ({ id }) => {
    if (id === 'gone' || id === 'dead-group') store.truth.getNode(id)!.lifecycle.send('destroy');
  });
  presetToStore(
    {
      ...PRESET,
      mechanics: {
        id: 'root',
        strategy: 'strip',
        children: [
          { id: 'gone', placement: { size: { w: 120 } } },
          { id: 'dead-group', strategy: 'strip', children: [{ id: 'no-parent' }] },
        ],
      },
      data: { initialFocus: 'gone' },
    },
    store,
  );
  expect(store.truth.getNode(asNodeId('gone'))?.lifecycle.state).toBe('destroyed');
  expect(store.truth.getNode(asNodeId('no-parent'))).toBeUndefined();
  expect(store.focusedId).toBeNull();
});

it.each(['container', 'strategy'])(
  'keeps state set by a listener on a replacement %s',
  (replacement) => {
    const store = new Store();
    const root = asNodeId('root');
    store.events.on('node.registered', ({ id }) => {
      if (id !== root) return;
      if (replacement === 'container') {
        store.removeContainer(root);
        store.ensureContainer(root, 'strip', {});
      } else {
        store.setStrategy(root, 'grid');
        store.setStrategy(root, 'strip');
      }
      store.setContainerState(root, { replacement });
    });
    presetToStore(
      {
        ...PRESET,
        mechanics: { id: root, strategy: 'strip', state: { original: true } },
      },
      store,
    );
    expect(store.getContainerState(root)).toEqual({ replacement });
  },
);
