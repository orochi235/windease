import { act, fireEvent, render, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { asNodeId, createNode, Store, stripStrategy } from '../../index.js';
import { FakeClock } from '../../test-utils/fake-clock.js';
import { Container } from '../Container.js';
import { Provider } from '../Provider.js';
import { Zone } from '../presets/index.js';
import { StrategyRegistryProvider } from '../strategies.js';
import { FocusProvider } from './FocusProvider.js';
import { GeometryProvider } from './useGeometrySource.js';

beforeEach(() => {
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue(
    new DOMRect(0, 0, 200, 100),
  );
});

afterEach(() => vi.restoreAllMocks());

function makeStore(s = new Store(), panels = ['a', 'b']): Store {
  const z = asNodeId('z');
  s.registerNode(
    createNode({
      kind: 'zone',
      container: { strategyId: 'strip', config: { axis: 'x', fill: true } },
      id: z,
    }),
  );
  s.showNode(z);
  for (const c of panels) {
    const nid = asNodeId(c);
    s.registerNode(createNode({ kind: 'panel', focus: true, id: nid, parentId: z }));
    s.showNode(nid);
  }
  return s;
}

function tree(store: Store) {
  return (
    <Provider store={store}>
      <StrategyRegistryProvider strategies={{ strip: stripStrategy as never }}>
        <GeometryProvider>
          <FocusProvider>
            <button type="button">Workspace toolbar</button>
            <Container parentId={asNodeId('z')} chrome={() => null} viewport={{ w: 200, h: 100 }} />
          </FocusProvider>
        </GeometryProvider>
      </StrategyRegistryProvider>
    </Provider>
  );
}

describe('keymap', () => {
  it('starts keyboard navigation from the focused wrapper during publication dwell', () => {
    const clock = new FakeClock();
    const store = makeStore(
      new Store({ clock, throttle: { notifyMs: 10, dwell: { focus: 150 } } }),
      ['a', 'b', 'c'],
    );
    store.focusNode(asNodeId('a'));
    store.flushNow();
    const { container } = render(tree(store));
    const second = container.querySelector<HTMLElement>('[data-node="b"]')!;
    act(() => second.focus());
    expect(store.focusedId).toBe(asNodeId('a'));
    expect(store.truth.focusedId).toBe(asNodeId('b'));
    fireEvent.keyDown(second, { key: 'ArrowRight' });
    expect(store.truth.focusedId).toBe(asNodeId('c'));
  });

  it('ignores Shift+Arrow on a nonfocusable wrapper', () => {
    const store = makeStore();
    const group = asNodeId('group');
    const zone = asNodeId('z');
    store.registerNode(createNode({ kind: 'group', id: group, parentId: zone }));
    store.showNode(group);
    store.focusNode(asNodeId('a'));
    const { container } = render(tree(store));
    const wrapper = container.querySelector<HTMLElement>('[data-node="group"]')!;
    act(() => wrapper.focus());
    fireEvent.keyDown(wrapper, { key: 'ArrowRight', shiftKey: true });
    expect(store.truth.getNode(zone)?.container?.childOrder).toEqual(['a', 'b', 'group']);
    expect(store.truth.focusedId).toBe(asNodeId('a'));
  });

  it('leaves a workspace toolbar focused after an unrelated store update', async () => {
    const store = makeStore();
    store.focusNode(asNodeId('a'));
    const { getByRole } = render(tree(store));
    const toolbar = getByRole('button', { name: 'Workspace toolbar' });
    act(() => toolbar.focus());
    await act(async () => store.setMeta(asNodeId('b'), { title: 'Renamed' }));
    expect(document.activeElement).toBe(toolbar);
  });

  it('moves focus from content to its wrapper when F6 has only one destination', () => {
    const store = makeStore(new Store(), ['a']);
    store.focusNode(asNodeId('a'));
    const { container } = render(tree(store));
    const wrapper = container.querySelector<HTMLElement>('[data-node="a"]')!;
    const input = wrapper.appendChild(document.createElement('input'));
    act(() => input.focus());
    fireEvent.keyDown(input, { key: 'F6' });
    expect(document.activeElement).toBe(wrapper);
  });

  it('moves the caret from a separator to the selected pane a policy answers with', () => {
    const selected = asNodeId('a');
    const store = makeStore(new Store({ navigationPolicy: () => selected }));
    store.focusNode(selected);
    const { container, getByRole } = render(tree(store));
    const separator = getByRole('button', { name: 'Workspace toolbar' });
    separator.setAttribute('data-affordance-hit', 'gutter');
    separator.setAttribute('aria-orientation', 'horizontal');
    act(() => separator.focus());
    fireEvent.keyDown(separator, { key: 'ArrowRight' });
    expect(document.activeElement).toBe(container.querySelector('[data-node="a"]'));
  });

  it('ArrowRight on a wrapper moves focus', async () => {
    const store = makeStore();
    store.focusNode(asNodeId('a'));
    const { container } = render(tree(store));
    const wrapper = container.querySelector('[data-node="a"]') as HTMLElement;
    wrapper.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
    await waitFor(() => expect(store.focusedId).toBe(asNodeId('b')));
  });

  it('ArrowRight inside content does NOT move focus', async () => {
    const store = makeStore();
    store.focusNode(asNodeId('a'));
    const { container } = render(tree(store));
    const wrapper = container.querySelector('[data-node="a"]') as HTMLElement;
    const input = document.createElement('input');
    wrapper.appendChild(input);
    input.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
    await new Promise((r) => setTimeout(r, 0));
    expect(store.focusedId).toBe(asNodeId('a'));
  });

  it('Shift+ArrowRight rearranges instead of navigating', async () => {
    const store = makeStore();
    store.focusNode(asNodeId('a'));
    const { container } = render(tree(store));
    const wrapper = container.querySelector('[data-node="a"]') as HTMLElement;
    wrapper.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'ArrowRight', shiftKey: true, bubbles: true }),
    );
    await waitFor(() =>
      expect(store.getNode(asNodeId('z'))?.container?.childOrder.map(String)).toEqual(['b', 'a']),
    );
    expect(store.focusedId).toBe(asNodeId('a'));
  });

  it('Shift+ArrowRight reorders store-owned panes in plain CSS flow', async () => {
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (
      this: HTMLElement,
    ) {
      const node = this.getAttribute('data-node');
      return node === 'a' || node === 'b'
        ? new DOMRect(node === 'a' ? 0 : 100, 0, 100, 100)
        : new DOMRect(0, 0, 200, 100);
    });
    const store = new Store();
    const id = asNodeId('flow');
    const { getByRole } = render(
      <Provider store={store}>
        <StrategyRegistryProvider strategies={{}}>
          <GeometryProvider>
            <FocusProvider>
              <Zone
                id={id}
                hints={{ render: 'flow' }}
                style={{ display: 'flex' }}
                renderImperative={(node) => node.id}
              />
            </FocusProvider>
          </GeometryProvider>
        </StrategyRegistryProvider>
      </Provider>,
    );
    await act(async () => {
      for (const name of ['a', 'b']) {
        const child = asNodeId(name);
        store.registerNode(
          createNode({ id: child, parentId: id, focus: true, meta: { title: name } }),
        );
        store.showNode(child);
      }
      store.focusNode(asNodeId('a'));
    });
    fireEvent.keyDown(getByRole('group', { name: 'a' }), { key: 'ArrowRight', shiftKey: true });
    await waitFor(() => expect(store.getContainerView(id)?.childOrder).toEqual(['b', 'a']));
  });

  it('Shift+ArrowRight at the edge leaves the order alone', async () => {
    const store = makeStore();
    store.focusNode(asNodeId('b'));
    const { container } = render(tree(store));
    const wrapper = container.querySelector('[data-node="b"]') as HTMLElement;
    wrapper.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'ArrowRight', shiftKey: true, bubbles: true }),
    );
    await new Promise((r) => setTimeout(r, 0));
    expect(store.getNode(asNodeId('z'))?.container?.childOrder.map(String)).toEqual(['a', 'b']);
  });

  it('F6 cycles from inside content', async () => {
    const store = makeStore();
    store.focusNode(asNodeId('a'));
    const { container } = render(tree(store));
    const wrapper = container.querySelector('[data-node="a"]') as HTMLElement;
    const input = document.createElement('input');
    wrapper.appendChild(input);
    input.dispatchEvent(new KeyboardEvent('keydown', { key: 'F6', bubbles: true }));
    await waitFor(() => expect(store.focusedId).toBe(asNodeId('b')));
  });

  it('F6 from content leaves the pane the caret is in, not a selection yet to be presented', () => {
    const clock = new FakeClock();
    const store = makeStore(
      new Store({ clock, throttle: { notifyMs: 10, dwell: { focus: 150 } } }),
      ['a', 'b', 'c'],
    );
    store.focusNode(asNodeId('a'));
    store.flushNow();
    const { container } = render(tree(store));
    const input = container
      .querySelector('[data-node="a"]')!
      .appendChild(document.createElement('input'));
    act(() => input.focus());
    act(() => store.focusNode(asNodeId('b')));
    fireEvent.keyDown(input, { key: 'F6' });
    expect(store.truth.focusedId).toBe(asNodeId('b'));
    expect(document.activeElement).toBe(container.querySelector('[data-node="b"]'));
  });

  it('leaves F6 to content which consumes it', () => {
    const store = makeStore();
    store.focusNode(asNodeId('a'));
    const { container } = render(tree(store));
    const wrapper = container.querySelector('[data-node="a"]')!;
    const input = wrapper.appendChild(document.createElement('input'));
    input.addEventListener('keydown', (event) => event.preventDefault());
    input.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'F6', bubbles: true, cancelable: true }),
    );
    expect(store.focusedId).toBe(asNodeId('a'));
  });
});
