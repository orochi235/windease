import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import type { Node } from '../../node.js';
import { PRESETS as GRID } from '../../nuts/grid-scenarios/index.js';
import { PRESETS as OVERLAP } from '../../nuts/overlap-scenarios/index.js';
import { PRESETS as PACK, packItemCount } from '../../nuts/pack-scenarios/index.js';
import { type Preset, presetNodes, presetToStore } from '../../nuts/preset.js';
import { PRESETS as STRIP } from '../../nuts/strip-scenarios/index.js';
import { PRESETS as TREES } from '../../nuts/tree-scenarios/index.js';
import { Store } from '../../store/index.js';
import { Provider } from '../Provider.js';
import { JSX_OWNER_META_KEY } from '../useNodeBinding.js';
import { PresetCode, presetElement, presetJsx, presetLiteral } from './presetCode.js';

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
      expect(shape(store, preset)).toEqual(shape(presetToStore(preset), preset));
    });
  }
});

describe('listings', () => {
  const big = PACK.find((p) => packItemCount(p) > 100)!;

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
    fireEvent.keyDown(jsx, { key: 'End' });
    expect(document.activeElement).toBe(data);
    fireEvent.keyDown(data, { key: 'Home' });
    expect(document.activeElement).toBe(properties);
    fireEvent.keyDown(properties, { key: 'ArrowLeft' });
    expect(document.activeElement).toBe(data);
    expect(screen.getAllByRole('tab').filter((tab) => tab.tabIndex === 0)).toEqual([data]);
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

  it('say so when a preset has no data', () => {
    const { data: _data, ...bare } = STRIP[0]!;
    expect(open(bare, 'Data')).toBe('No sample data');
  });

  it('show css beside the data', () => {
    const styled: Preset = { ...STRIP[0]!, data: { css: '.x { color: red; }' } };
    expect(open(styled, 'Data')).toBe('.x { color: red; }');
  });
});
