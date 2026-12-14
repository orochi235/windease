import { cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { asNodeId, gridStrategy, Store } from '../index.js';
import { DragProvider } from './dnd/DragProvider.js';
import { Provider } from './Provider.js';
import { Panel, Zone } from './presets/index.js';
import { StrategyRegistryProvider } from './strategies.js';

afterEach(cleanup);

describe('declarative DnD opt-in props', () => {
  it('Panel with draggable exposes a grip around its children', () => {
    const store = new Store();
    const { container } = render(
      <Provider store={store}>
        <StrategyRegistryProvider strategies={{ grid: gridStrategy }}>
          <DragProvider>
            <Zone
              id={asNodeId('z')}
              strategyId="grid"
              config={{ cols: 1 }}
              viewport={{ w: 200, h: 200 }}
            >
              <Panel id={asNodeId('p1')} draggable data-testid="p1">
                <div data-testid="p1-content">hello</div>
              </Panel>
            </Zone>
          </DragProvider>
        </StrategyRegistryProvider>
      </Provider>,
    );
    // The grip wraps the panel's content and catches its pointer presses.
    const panel = container.querySelector('[data-testid="p1"]');
    expect(panel).toBeTruthy();
    const grip = panel?.querySelector('div[data-windease-drag-handle]');
    expect(grip).toBeTruthy();
    expect(grip?.querySelector('[data-testid="p1-content"]')).toBeTruthy();
  });

  it('Panel without draggable exposes no grip', () => {
    const store = new Store();
    const { container } = render(
      <Provider store={store}>
        <StrategyRegistryProvider strategies={{ grid: gridStrategy }}>
          <Zone
            id={asNodeId('z')}
            strategyId="grid"
            config={{ cols: 1 }}
            viewport={{ w: 200, h: 200 }}
          >
            <Panel id={asNodeId('p1')} data-testid="p1">
              <div data-testid="p1-content">hello</div>
            </Panel>
          </Zone>
        </StrategyRegistryProvider>
      </Provider>,
    );
    const panel = container.querySelector('[data-testid="p1"]');
    expect(panel?.querySelector('div[data-windease-drag-handle]')).toBeNull();
    expect(panel?.querySelector('[data-testid="p1-content"]')).toBeTruthy();
  });

  it('keeps the editor element when draggable is toggled', () => {
    const store = new Store();
    const tree = (draggable: boolean) => (
      <Provider store={store}>
        <DragProvider>
          <Zone hints={{ render: 'flow' }}>
            <Panel id={asNodeId('editor-pane')} draggable={draggable}>
              <input data-testid="editor" defaultValue="initial" />
            </Panel>
          </Zone>
        </DragProvider>
      </Provider>
    );
    const { rerender, getByTestId } = render(tree(false));
    const editor = getByTestId('editor') as HTMLInputElement;
    editor.value = 'edited';
    editor.focus();
    rerender(tree(true));
    expect(getByTestId('editor')).toBe(editor);
    expect(editor.value).toBe('edited');
    expect(document.activeElement).toBe(editor);
    expect(editor.closest('[data-windease-drag-handle]')).toBeTruthy();
    rerender(tree(false));
    expect(getByTestId('editor')).toBe(editor);
    expect(editor.closest('[data-windease-drag-handle]')).toBeNull();
  });

  it('Zone with acceptsDrops renders without throwing when DragProvider is present', () => {
    const store = new Store();
    expect(() =>
      render(
        <Provider store={store}>
          <StrategyRegistryProvider strategies={{ grid: gridStrategy }}>
            <DragProvider>
              <Zone
                id={asNodeId('z')}
                strategyId="grid"
                config={{ cols: 1 }}
                viewport={{ w: 200, h: 200 }}
                acceptsDrops
              >
                <Panel id={asNodeId('p1')} data-testid="p1" />
              </Zone>
            </DragProvider>
          </StrategyRegistryProvider>
        </Provider>,
      ),
    ).not.toThrow();
  });

  it('Zone without acceptsDrops renders without a DragProvider in scope', () => {
    // Regression: PresetShell always calls useDropTarget unconditionally.
    // When acceptsDrops is not set, the hook must tolerate the absence of
    // <DragProvider> rather than throwing.
    const store = new Store();
    expect(() =>
      render(
        <Provider store={store}>
          <StrategyRegistryProvider strategies={{ grid: gridStrategy }}>
            <Zone
              id={asNodeId('z')}
              strategyId="grid"
              config={{ cols: 1 }}
              viewport={{ w: 200, h: 200 }}
            >
              <Panel id={asNodeId('p1')} data-testid="p1" />
            </Zone>
          </StrategyRegistryProvider>
        </Provider>,
      ),
    ).not.toThrow();
  });
});
