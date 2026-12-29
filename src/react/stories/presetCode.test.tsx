import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { collapse } from '../../collapse.js';
import { stackStrategy } from '../../layout/stack.js';
import { stripStrategy } from '../../layout/strip/index.js';
import { asNodeId, type Node } from '../../node.js';
import { PRESETS as GRID } from '../../nuts/grid-scenarios/index.js';
import { PRESETS as OVERLAP } from '../../nuts/overlap-scenarios/index.js';
import { PRESETS as PACK, packItemCount } from '../../nuts/pack-scenarios/index.js';
import { type Preset, presetNodes, presetToStore } from '../../nuts/preset.js';
import { PRESETS as STRIP } from '../../nuts/strip-scenarios/index.js';
import { PRESETS as TREES } from '../../nuts/tree-scenarios/index.js';
import { Store } from '../../store/index.js';
import { Provider } from '../Provider.js';
import { StrategyRegistryProvider } from '../strategies.js';
import { JSX_OWNER_META_KEY } from '../useNodeBinding.js';
import { PresetCode, presetElement, presetJsx, presetLiteral } from './presetCode.js';
import { shareLabel } from './share-label.js';

afterEach(cleanup);

/** What a preset promises about each node, read back from a store. */
function shape(store: Store, preset: Preset) {
  return presetNodes(preset).map(({ node: { id } }) => {
    const n = store.getNode(id as Node['id'])!;
    const { [JSX_OWNER_META_KEY]: _owner, ...meta } = n.meta ?? {};
    return {
      id,
      kind: n.kind,
      parentId: n.membership?.parentId,
      placement: n.membership?.placement ?? {},
      childOrder: n.container?.childOrder,
      strategyId: n.container?.strategyId,
      config: n.container?.config ?? (n.container ? {} : undefined),
      state: n.container?.state,
      allowsPinning: n.container?.allowsPinning,
      autoPrune: n.container?.autoPrune ?? false,
      autoUnsplit: n.container?.autoUnsplit ?? false,
      hints: n.hints ?? {},
      meta,
      lock: n.lock,
      hidden: n.lifecycle.state === 'hidden',
    };
  });
}

const PRESETS = [...STRIP, ...GRID, ...PACK, ...OVERLAP, ...TREES].filter(
  (p) => presetNodes(p).length <= 400,
);

describe('the generated JSX rebuilds its preset', () => {
  for (const preset of PRESETS) {
    it(preset.id, () => {
      const store = new Store();
      render(<Provider store={store}>{presetElement(preset)}</Provider>);
      const imperative = presetToStore(preset);
      expect(shape(store, preset)).toEqual(shape(imperative, preset));
      expect(store.focusedId).toBe(imperative.focusedId);
    });
  }
});

it.each([
  GRID.find(({ id }) => id === 'launchpad-overflow')!,
  OVERLAP.find(({ id }) => id === 'photoshop-panel-dock')!,
  OVERLAP.find(({ id }) => id === 'win31-minimized-icons')!,
  {
    ...STRIP[0]!,
    data: {},
    mechanics: { id: 'root', strategy: 'desktop', config: { minimizable: true } },
  },
])('enables strategy affordances in $id', (preset) => {
  const strategy = preset.id === 'launchpad-overflow' ? 'page-grid' : preset.mechanics.strategy;
  expect(presetJsx(preset, 40)).toMatch(
    new RegExp(`strategyId="${strategy}"\\s+affordances=\\{true\\}`),
  );
});

it('focuses a replacement pane with the same id', () => {
  const preset: Preset = {
    ...STRIP[0]!,
    mechanics: {
      id: 'workspace-a',
      strategy: 'strip',
      config: { fill: true },
      children: [{ id: 'editor' }],
    },
    data: { initialFocus: 'editor' },
  };
  const store = new Store();
  const tree = (current: Preset) => <Provider store={store}>{presetElement(current)}</Provider>;
  const { rerender } = render(tree(preset));
  expect(store.focusedId).toBe('editor');
  rerender(tree({ ...preset, mechanics: { ...preset.mechanics, id: 'workspace-b' } }));
  expect(store.focusedId).toBe('editor');
});

it('reserves numeric slots before assigning implicit preset pins', () => {
  const { data: _data, ...base } = GRID[0]!;
  const preset: Preset = {
    ...base,
    mechanics: {
      id: 'root',
      strategy: 'grid',
      children: [
        { id: 'toolbar', placement: { pinned: true } },
        { id: 'editor', placement: { pinned: 0 } },
      ],
    },
  };
  const store = new Store();

  render(<Provider store={store}>{presetElement(preset)}</Provider>);

  expect(shape(store, preset)).toEqual(shape(presetToStore(preset), preset));
  expect(presetJsx(preset)).toContain("id={asNodeId('toolbar')} pinned={1}");
  expect(presetJsx(preset)).toContain("id={asNodeId('editor')} pinned={0}");
});

it.each([
  ['a slot two children claim', 0, /both pin slot 0/],
  ['a slot past the last child', 2, /2/],
])('rejects a numeric pin on %s, as the store loader does', (_, pinned, message) => {
  const { data: _data, ...base } = GRID[0]!;
  const preset: Preset = {
    ...base,
    mechanics: {
      id: 'root',
      strategy: 'grid',
      children: [
        { id: 'a', placement: { pinned: 0 } },
        { id: 'b', placement: { pinned } },
      ],
    },
  };
  expect(() => presetToStore(preset)).toThrow(message);
  expect(() => presetElement(preset)).toThrow(message);
  expect(() => presetJsx(preset)).toThrow(message);
});

it('initializes a hidden active tab after its visible siblings finish mounting', () => {
  const { data: _data, ...base } = STRIP[0]!;
  const preset: Preset = {
    ...base,
    mechanics: {
      id: 'root',
      strategy: 'stack',
      config: { activeId: 'b', fallback: 'next' },
      children: [{ id: 'a' }, { id: 'b', hidden: true }, { id: 'c' }],
    },
  };
  const store = new Store();

  render(<Provider store={store}>{presetElement(preset)}</Provider>);

  expect(store.getContainerView(asNodeId('root'))?.config).toMatchObject({ activeId: 'c' });
  expect(shape(store, preset)).toEqual(shape(presetToStore(preset), preset));
});

it('adds and removes initial focus without remounting preset nodes', () => {
  const { data: _data, ...base } = STRIP[0]!;
  const preset: Preset = {
    ...base,
    mechanics: { id: 'root', strategy: 'strip', children: [{ id: 'editor' }, { id: 'other' }] },
  };
  const store = new Store();
  const editor = asNodeId('editor');
  const tree = (current: Preset) => <Provider store={store}>{presetElement(current)}</Provider>;
  const { rerender } = render(tree(preset));
  const lifecycle = store.truth.getNode(editor)?.lifecycle;
  store.patchPlacement(editor, { size: { w: 240 } });

  rerender(tree({ ...preset, data: { initialFocus: editor } }));

  expect(store.truth.focusedId).toBe(editor);
  expect(store.truth.getNode(editor)?.lifecycle).toBe(lifecycle);
  expect(store.getPlacement(editor)).toEqual({ size: { w: 240 } });
  rerender(tree(preset));
  expect(store.truth.getNode(editor)?.lifecycle).toBe(lifecycle);
});

it.each(['missing', 'hidden'] as const)(
  'rejects a %s focus target before mounting',
  (initialFocus) => {
    const { data: _data, ...base } = STRIP[0]!;
    const preset: Preset = {
      ...base,
      mechanics: { id: 'root', strategy: 'strip', children: [{ id: 'hidden', hidden: true }] },
      data: { initialFocus },
    };
    const store = new Store();
    expect(() => render(<Provider store={store}>{presetElement(preset)}</Provider>)).toThrow(
      new RegExp(`initialFocus ${initialFocus}`),
    );
    expect(store.truth.nodes.size).toBe(0);
  },
);

it('focuses the first tab of an arrange-locked stack, whose declared pins do not apply', () => {
  const { data: _data, ...base } = STRIP[0]!;
  const preset: Preset = {
    ...base,
    mechanics: {
      id: 'root',
      strategy: 'stack',
      lock: { arrange: true },
      children: [{ id: 'a' }, { id: 'b', placement: { pinned: 0 } }],
    },
    data: { initialFocus: 'a' },
  };
  const store = new Store();
  render(<Provider store={store}>{presetElement(preset)}</Provider>);
  expect(store.getContainerView(asNodeId('root'))?.childOrder).toEqual(['a', 'b']);
  expect(store.focusedId).toBe('a');
  expect(() => presetToStore(preset)).toThrow('root shows b instead of a');
});

it.each(['loaded', 'declared'])(
  'focuses the active tab of a %s stack zoomed on a pane the store collapses',
  (how) => {
    const { data: _data, ...base } = STRIP[0]!;
    const preset: Preset = {
      ...base,
      mechanics: {
        id: 'root',
        strategy: 'stack',
        config: { zoom: 'tools', activeId: 'editor' },
        children: [
          { id: 'tools', strategy: 'strip', children: [{ id: 'palette', hidden: true }] },
          { id: 'editor' },
        ],
      },
      data: { initialFocus: 'editor' },
    };
    const load = (store: Store) => {
      if (how === 'loaded') presetToStore(preset, store);
      else render(<Provider store={store}>{presetElement(preset)}</Provider>);
      return store.focusedId;
    };
    expect(load(new Store({ collapsePolicy: collapse() }))).toBe('editor');
    expect(() => load(new Store())).toThrow('root shows tools instead of editor');
  },
);

describe('initial focus on a declared preset', () => {
  const { data: _data, ...base } = STRIP[0]!;
  const focusing = (mechanics: Preset['mechanics'], initialFocus?: string): Preset => ({
    ...base,
    mechanics,
    ...(initialFocus === undefined ? {} : { data: { initialFocus } }),
  });

  it('gives a collapse policy starting state even with an arrange lock', () => {
    const preset = (arrange: boolean) =>
      focusing(
        {
          id: 'root',
          strategy: 'stack',
          config: { zoom: 'tools', activeId: 'editor' },
          children: [
            { id: 'tools', strategy: 'strip', state: { docked: true }, lock: { arrange } },
            { id: 'editor' },
          ],
        },
        'editor',
      );
    const newStore = () =>
      new Store({
        collapsePolicy: ({ id, getNode }) =>
          (getNode(id)?.container?.state as { docked?: boolean } | undefined)?.docked
            ? { extent: 0 }
            : null,
      });
    const load = (current: Preset, store: Store) =>
      render(<Provider store={store}>{presetElement(current)}</Provider>);
    const locked = newStore();
    const heard: string[] = [];
    locked.events.on('node.registered', ({ id }) => heard.push(id));
    load(preset(true), locked);
    expect(locked.focusedId).toBe('editor');
    expect(heard).toContain('editor');
    const refused = new Store();
    const refusedEvents: string[] = [];
    refused.events.on('node.registered', ({ id }) => refusedEvents.push(id));
    expect(() => load(preset(true), refused)).toThrow('root shows tools instead of editor');
    expect(refused.truth.nodes.size).toBe(0);
    expect(refusedEvents).toEqual([]);
    const open = newStore();
    load(preset(false), open);
    expect(open.focusedId).toBe('editor');
    expect(presetToStore(preset(true), newStore()).focusedId).toBe('editor');
  });

  it('respects a tab selected during live registration', () => {
    const store = new Store();
    store.events.on('node.registered', ({ id }) => {
      if (id === 'root') store.updateContainerConfig(id, { activeId: 'b' });
    });
    const preset = focusing(
      {
        id: 'root',
        strategy: 'stack',
        config: { activeId: 'a' },
        children: [{ id: 'a' }, { id: 'b' }],
      },
      'a',
    );
    render(
      <Provider store={store}>
        <StrategyRegistryProvider strategies={{ stack: stackStrategy }}>
          {presetElement(preset)}
        </StrategyRegistryProvider>
      </Provider>,
    );
    expect(store.getContainerView(asNodeId('root'))?.config).toMatchObject({ activeId: 'b' });
    expect(store.focusedId).toBeNull();
  });

  it("judges the provider's strategies, whatever their ids", () => {
    const load = (preset: Preset, strategies: Record<string, unknown>) => {
      const store = new Store();
      render(
        <Provider store={store}>
          <StrategyRegistryProvider strategies={strategies as never}>
            {presetElement(preset)}
          </StrategyRegistryProvider>
        </Provider>,
      );
      return store;
    };
    const children = [{ id: 'a' }, { id: 'old', hidden: true }, { id: 'b' }];
    const row = focusing({ id: 'root', strategy: 'stack', config: { fill: true }, children }, 'b');
    expect(load(row, { stack: stripStrategy }).focusedId).toBe('b');
    expect(load(row, {}).focusedId).toBe('b');
    expect(() => load(row, { stack: stackStrategy })).toThrow('root shows a instead of b');
    const config = { activeId: 'old', fallback: 'next' };
    const tabs = (focus: string) =>
      focusing({ id: 'root', strategy: 'tabs', config, children }, focus);
    const loaded = load(tabs('b'), { tabs: stackStrategy });
    expect(loaded.focusedId).toBe('b');
    expect(loaded.getContainerView(asNodeId('root'))?.config).toMatchObject({ activeId: 'b' });
    expect(() => load(tabs('a'), { tabs: stackStrategy })).toThrow('root shows b instead of a');
  });

  it('checks a mounted preset against the tab in front now', () => {
    const mechanics = {
      id: 'root',
      strategy: 'stack',
      config: { activeId: 'a' },
      children: [{ id: 'a' }, { id: 'b' }],
    };
    const store = new Store();
    const tree = (focus?: string) => (
      <Provider store={store}>{presetElement(focusing(mechanics, focus))}</Provider>
    );
    const { rerender } = render(tree());
    act(() => store.updateContainerConfig(asNodeId('root'), { activeId: 'b' }));
    rerender(tree('b'));
    expect(store.focusedId).toBe('b');
    act(() => store.updateContainerConfig(asNodeId('root'), { activeId: 'a' }));
    expect(() => rerender(tree('b'))).not.toThrow();
    expect(() => {
      rerender(tree());
      rerender(tree('b'));
    }).toThrow('root shows a instead of b');
  });
});

it('displays small positive shares without rounding them to zero', () => {
  expect(shareLabel({ w: 0, h: 1 / 2144 })).toBe('w 0.000, h <0.001');
});

describe('listings', () => {
  const big = PACK.find((p) => packItemCount(p) > 100)!;

  it('keeps the focused pane in an abbreviated listing and shows how to focus it', () => {
    const preset = TREES.find(({ id }) => id === 'dockview-vscode')!;
    const focus = preset.data?.initialFocus;
    expect(focus).toBeDefined();
    const jsx = presetJsx(preset, 1);
    expect(jsx).toContain(`id={asNodeId('${focus}')}`);
    expect(jsx).toContain(`store.focusNode(asNodeId('${focus}'))`);
  });

  it('elide a long child list to the first few, a count, and the last', () => {
    const jsx = presetJsx(big);
    const n = packItemCount(big);
    expect(jsx).toContain(`{/* …${n - 8} more like these */}`);
    expect(jsx.split('\n').length).toBeLessThan(40);
    expect(presetLiteral(big.data)).toContain(`/* …${n - 8} more */`);
  });

  it('print every prop the element tree receives', () => {
    const preset = STRIP[0]!;
    const jsx = presetJsx(preset);
    expect(jsx).toContain(`id={asNodeId('${preset.mechanics.id}')}`);
    expect(jsx).toContain(`strategyId="${preset.mechanics.strategy}"`);
    expect(jsx).toContain('affordances={true}');
    expect(jsx).toContain(`meta={{ title: 'Top bar', className: 'bl-bar' }}`);
  });

  it('brands quoted IDs and preserves raw entity text and full prop arrays', () => {
    const { data: _data, ...base } = STRIP[0]!;
    const preset: Preset = {
      ...base,
      mechanics: {
        id: 'report"&amp;',
        kind: 'stack"&amp;',
        strategy: 'grid',
        config: { tracks: { cols: [10, 11, 12, 13, 14, 15, 16, 17, 18] } },
        children: [{ id: 'leaf', strategy: 'stack' }],
      },
    };
    const jsx = presetJsx(preset, 3);
    expect(jsx).toContain(String.raw`id={asNodeId('report\"&amp;')}`);
    expect(jsx).toContain(String.raw`parentId={asNodeId('report\"&amp;')}`);
    expect(jsx).toContain(String.raw`kind={'stack\"&amp;'}`);
    expect(jsx).toContain('cols: [10, 11, 12, 13, 14, 15, 16, 17, 18]');
  });

  it('escapes line breaks in prop literals and elides arrays without holes', () => {
    const preset = {
      ...STRIP[0]!,
      mechanics: { ...STRIP[0]!.mechanics, meta: { title: 'Editor\nPreview' } },
    };
    expect(presetJsx(preset)).toContain(String.raw`{ title: 'Editor\nPreview' }`);
    expect(presetLiteral([0, 1, 2, 3, 4], 3)).toBe('[0, 1, /* …2 more */ 4]');
  });

  it('pins a shown pane to its displayed slot in an abbreviated JSX listing', () => {
    const { data: _data, ...base } = STRIP[0]!;
    const preset: Preset = {
      ...base,
      mechanics: {
        id: 'root',
        strategy: 'strip',
        children: Array.from({ length: 9 }, (_, index) => ({
          id: `pane-${index}`,
          ...(index === 8 ? { placement: { pinned: 8 } } : {}),
        })),
      },
    };
    expect(presetJsx(preset)).toContain("id={asNodeId('pane-8')} pinned={7}");
    expect(presetJsx(preset, 9)).toContain("id={asNodeId('pane-8')} pinned={8}");
  });

  it('uses a surviving resolved pin slot even when it differs from declaration order', () => {
    const { data: _data, ...base } = STRIP[0]!;
    const preset: Preset = {
      ...base,
      mechanics: {
        id: 'root',
        strategy: 'strip',
        children: Array.from({ length: 10 }, (_, index) => ({
          id: `pane-${index}`,
          ...(index === 0 ? { placement: { pinned: 2 } } : {}),
        })),
      },
    };
    const jsx = presetJsx(preset);
    expect(jsx).toContain("id={asNodeId('pane-0')} pinned={2}");
    expect(jsx.indexOf("id={asNodeId('pane-2')}")).toBeLessThan(
      jsx.indexOf("id={asNodeId('pane-0')}"),
    );
  });

  it('keeps the selected tab when abbreviation would otherwise elide it', () => {
    const { data: _data, ...base } = STRIP[0]!;
    const preset: Preset = {
      ...base,
      mechanics: {
        id: 'root',
        strategy: 'stack',
        config: { activeId: 'tab-8' },
        children: Array.from({ length: 10 }, (_, index) => ({ id: `tab-${index}` })),
      },
    };
    expect(presetJsx(preset)).toContain("id={asNodeId('tab-8')}");
    expect(presetJsx(preset)).toContain("id={asNodeId('tab-9')}");
    expect(presetJsx(preset, 1)).toContain("id={asNodeId('tab-8')}");
    expect(presetJsx(preset, 1)).not.toContain("id={asNodeId('tab-9')}");
  });

  it('retains the first visible tab and a zoomed strip pane when abbreviating', () => {
    const { data: _data, ...base } = STRIP[0]!;
    const stack: Preset = {
      ...base,
      mechanics: {
        id: 'root',
        strategy: 'stack',
        children: Array.from({ length: 10 }, (_, i) => ({ id: `tab-${i}`, hidden: i < 8 })),
      },
    };
    const strip: Preset = {
      ...base,
      mechanics: {
        id: 'root',
        strategy: 'strip',
        config: { zoom: 'editor' },
        children: [{ id: 'shell' }, { id: 'editor' }, { id: 'logs' }],
      },
    };
    expect(presetJsx(stack)).toContain("id={asNodeId('tab-8')}");
    expect(presetJsx(strip, 2)).toContain("id={asNodeId('editor')}");
  });

  it.each([
    GRID.find(({ id }) => id === 'grafana-node-exporter')!,
    OVERLAP.find(({ id }) => id.includes('amiga'))!,
  ])('opts into the configured strategy affordances for $id', (preset) => {
    expect(presetJsx(preset)).toContain('affordances={true}');
  });

  it('prints an own prototype-named key as a computed property', () => {
    expect(presetLiteral({ nodes: { ['__proto__']: { title: 'Editor' } } })).toContain(
      "['__proto__']: { title: 'Editor' }",
    );
  });
});

it('renders strip affordances and restores an explicitly shown preset pane', () => {
  const store = new Store();
  const { data: _data, ...base } = STRIP[0]!;
  function tree(hidden: boolean) {
    const preset: Preset = {
      ...base,
      mechanics: {
        id: 'root',
        strategy: 'strip',
        config: { axis: 'x', gap: 8 },
        children: [{ id: 'editor', hidden }, { id: 'preview' }],
      },
    };
    return (
      <Provider store={store}>
        <StrategyRegistryProvider strategies={{ strip: stripStrategy as never }}>
          {presetElement(preset)}
        </StrategyRegistryProvider>
      </Provider>
    );
  }
  const { rerender } = render(tree(true));
  expect(store.truth.getNode(asNodeId('editor'))?.lifecycle.state).toBe('hidden');
  act(() => {
    rerender(tree(false));
    store.flushNow();
  });
  expect(store.truth.getNode(asNodeId('editor'))?.lifecycle.state).toBe('visible');
  expect(screen.getByRole('separator')).toBeTruthy();
});

describe('the Mechanics and Data tabs', () => {
  it('uses one keyboard tab stop and moves selection with arrows, Home and End', () => {
    const preset = STRIP[0]!;
    render(
      <Provider store={presetToStore(preset)}>
        <PresetCode preset={preset} />
      </Provider>,
    );
    const properties = screen.getByRole('tab', { name: 'Properties' });
    const jsx = screen.getByRole('tab', { name: 'JSX' });
    const data = screen.getByRole('tab', { name: 'Data' });
    properties.focus();
    fireEvent.keyDown(properties, { key: 'ArrowRight' });
    expect(document.activeElement).toBe(jsx);
    expect(jsx.getAttribute('aria-selected')).toBe('true');
    expect(properties.tabIndex).toBe(-1);
    expect(fireEvent.keyDown(jsx, { key: 'Home', ctrlKey: true })).toBe(true);
    expect(document.activeElement).toBe(jsx);
    expect(jsx.getAttribute('aria-selected')).toBe('true');
    fireEvent.keyDown(jsx, { key: 'End' });
    expect(document.activeElement).toBe(data);
    fireEvent.keyDown(data, { key: 'Home' });
    expect(document.activeElement).toBe(properties);
    fireEvent.keyDown(properties, { key: 'ArrowLeft' });
    expect(document.activeElement).toBe(data);
    expect(screen.getAllByRole('tab').filter((tab) => tab.tabIndex === 0)).toEqual([data]);
  });

  it.each([true, false])('follows the rendered horizontal direction (reversed: %s)', (reversed) => {
    const preset = STRIP[0]!;
    render(
      <div dir="rtl">
        <Provider store={presetToStore(preset)}>
          <PresetCode preset={preset} />
        </Provider>
      </div>,
    );
    const tabs = screen.getAllByRole('tab');
    tabs.forEach((tab, index) => {
      tab.getBoundingClientRect = () =>
        new DOMRect((reversed ? tabs.length - index : index) * 40, 0, 40, 20);
    });
    const jsx = screen.getByRole('tab', { name: 'JSX' });
    jsx.focus();
    fireEvent.keyDown(jsx, { key: 'ArrowRight' });
    expect(document.activeElement).toBe(tabs[reversed ? 0 : 2]);
    fireEvent.keyDown(document.activeElement!, { key: 'ArrowLeft' });
    expect(document.activeElement).toBe(jsx);
  });

  it('prints the viewport supplied to the preset details', () => {
    const preset = STRIP[0]!;
    render(
      <Provider store={presetToStore(preset)}>
        <PresetCode preset={preset} viewport={{ w: 321, h: 654 }} />
      </Provider>,
    );

    expect(screen.getByRole('row', { name: 'Viewport 321 × 654' }).textContent).toBe(
      'Viewport321 × 654',
    );

    fireEvent.click(screen.getByRole('tab', { name: 'JSX' }));

    expect(screen.getByRole('tabpanel').textContent).toContain('viewport={{ w: 321, h: 654 }}');
  });

  it('starts a newly selected listing at the top and gives its panel a tab stop', () => {
    const preset = STRIP[0]!;
    render(
      <Provider store={presetToStore(preset)}>
        <PresetCode preset={preset} />
      </Provider>,
    );
    fireEvent.click(screen.getByRole('tab', { name: 'JSX' }));
    const jsx = screen.getByRole('tabpanel');
    expect(jsx.tabIndex).toBe(0);
    jsx.scrollTop = 100;
    fireEvent.click(screen.getByRole('tab', { name: 'Mechanics' }));
    const mechanics = screen.getByRole('tabpanel');
    expect(mechanics.tabIndex).toBe(0);
    expect(mechanics.scrollTop).toBe(0);
  });

  it('links each detail panel to the tabs in its own instance', () => {
    const preset = STRIP[0]!;
    render(
      <Provider store={presetToStore(preset)}>
        <PresetCode preset={preset} />
        <PresetCode preset={preset} />
      </Provider>,
    );
    const [first, second] = screen.getAllByRole('region', { name: 'Preset details' });
    const firstPanel = within(first!).getByRole('tabpanel');
    const dataTab = within(second!).getByRole('tab', { name: 'Data' });
    fireEvent.click(dataTab);
    const secondPanel = within(second!).getByRole('tabpanel', { name: 'Data' });
    expect(secondPanel.id).not.toBe(firstPanel.id);
    expect(dataTab.getAttribute('aria-controls')).toBe(secondPanel.id);
    expect(secondPanel.getAttribute('aria-labelledby')).toBe(dataTab.id);
  });

  const open = (preset: Preset, tab: string) => {
    render(
      <Provider store={presetToStore(preset)}>
        <PresetCode preset={preset} />
      </Provider>,
    );
    fireEvent.click(screen.getByRole('tab', { name: tab }));
    return screen.getByTestId('preset-code').textContent ?? '';
  };

  it('show the mechanics without the titles, and the titles as data', () => {
    const preset = STRIP[0]!;
    const mechanics = open(preset, 'Mechanics');
    expect(mechanics).toContain(`id: '${preset.mechanics.id}'`);
    expect(mechanics).not.toContain('Top bar');
    cleanup();
    expect(open(preset, 'Data')).toContain(`title: 'Top bar'`);
  });

  it('abbreviates mechanics children while retaining every configured grid track', () => {
    const { data: _data, ...base } = GRID[0]!;
    const preset: Preset = {
      ...base,
      mechanics: {
        id: 'root',
        strategy: 'grid',
        config: { tracks: { cols: [10, 11, 12, 13, 14, 15, 16, 17, 18] } },
        children: Array.from({ length: 9 }, (_, index) => ({ id: `pane-${index}` })),
      },
    };
    const mechanics = open(preset, 'Mechanics');
    expect(mechanics).toContain('cols: [10, 11, 12, 13, 14, 15, 16, 17, 18]');
    expect(mechanics).toContain("/* …1 more */ { id: 'pane-8' }");
  });

  it('abbreviates data children and keeps every track inside a retained child', () => {
    const { data: _data, ...base } = GRID[0]!;
    const preset: Preset = {
      ...base,
      mechanics: { id: 'root', strategy: 'strip' },
      data: {
        children: {
          root: [
            {
              id: 'grid',
              strategy: 'grid',
              config: { tracks: { cols: [10, 11, 12, 13, 14, 15, 16, 17, 18, 19] } },
              children: Array.from({ length: 9 }, (_, index) => ({ id: `pane-${index}` })),
            },
          ],
        },
      },
    };
    const data = open(preset, 'Data');
    expect(data).toContain('cols: [10, 11, 12, 13, 14, 15, 16, 17, 18, 19]');
    expect(data).toContain("/* …1 more */ { id: 'pane-8' }");
  });

  it('say so when a preset has no data', () => {
    const { data: _data, ...bare } = STRIP[0]!;
    expect(open(bare, 'Data')).toBe('No sample data');
  });

  it('show css beside the data', () => {
    const styled: Preset = { ...STRIP[0]!, data: { css: '.x { color: red; }' } };
    expect(open(styled, 'Data')).toBe('.x { color: red; }');
  });
});
