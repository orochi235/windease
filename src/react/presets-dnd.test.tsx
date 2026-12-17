import { cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { asNodeId, gridStrategy, Store } from '../index.js';
import { DragProvider } from './dnd/DragProvider.js';
import { Provider } from './Provider.js';
import { Panel, Zone } from './presets/index.js';
import { StrategyRegistryProvider } from './strategies.js';

afterEach(cleanup);

describe('declarative DnD opt-in props', () => {
  it('uses the Panel shell as the whole-pane grip', () => {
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
    const panel = container.querySelector('[data-testid="p1"]');
    expect(panel?.getAttribute('data-windease-drag-handle')).toBe('p1');
    expect(panel?.querySelector('[data-testid="p1-content"]')).toBeTruthy();
  });

  it('marks a display-contents Panel grip to claim touch on the pane content', () => {
    const { getByTestId } = render(
      <Provider store={new Store()}>
        <DragProvider>
          <Zone hints={{ render: 'flow' }}>
            <Panel draggable style={{ display: 'contents' }} data-testid="pane">
              <div data-testid="body" />
            </Panel>
          </Zone>
        </DragProvider>
      </Provider>,
    );
    const pane = getByTestId('pane');
    expect(pane.hasAttribute('data-windease-contents-grip')).toBe(true);
    expect(getByTestId('body').parentElement?.hasAttribute('data-windease-measure-contents')).toBe(
      true,
    );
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
    expect(panel?.hasAttribute('data-windease-drag-handle')).toBe(false);
    expect(panel?.querySelector('[data-testid="p1-content"]')).toBeTruthy();
  });

  it('keeps the editor element when draggable is toggled', () => {
    const store = new Store();
    const tree = (draggable: boolean) => (
      <Provider store={store}>
        <DragProvider>
          <Zone hints={{ render: 'flow' }}>
            <Panel
              id={asNodeId('editor-pane')}
              draggable={draggable}
              hints={{ render: 'flow' }}
              style={{ display: 'flex' }}
              data-testid="editor-pane"
            >
              <input data-testid="editor" defaultValue="initial" />
            </Panel>
          </Zone>
        </DragProvider>
      </Provider>
    );
    const { rerender, getByTestId } = render(tree(false));
    const editor = getByTestId('editor') as HTMLInputElement;
    const pane = getByTestId('editor-pane');
    const content = editor.parentElement;
    expect(content?.style.display).toBe('contents');
    expect(content?.parentElement).toBe(pane);
    editor.value = 'edited';
    editor.focus();
    rerender(tree(true));
    expect(getByTestId('editor')).toBe(editor);
    expect(editor.value).toBe('edited');
    expect(document.activeElement).toBe(editor);
    expect(editor.closest('[data-windease-drag-handle]')).toBe(pane);
    expect(editor.parentElement).toBe(content);
    expect(content?.style.display).toBe('contents');
    expect(pane.style.display).toBe('flex');
    expect(pane.style.getPropertyValue('touch-action') || pane.style.touchAction).toBe('none');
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
