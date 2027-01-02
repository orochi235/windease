import { act, fireEvent, render } from '@testing-library/react';
import { memo, useState } from 'react';
import { describe, expect, it } from 'vitest';
import { asNodeId, createNode, Store, stripStrategy } from '../index.js';
import { Container } from './Container.js';
import {
  type Chrome,
  type ChromeArgs,
  type ChromeMap,
  NodeRenderer,
  Root,
} from './NodeRenderer.js';
import { Context, Provider } from './Provider.js';
import { StrategyRegistryProvider } from './strategies.js';

const chrome: ChromeMap = {
  zone: ({ node, children }) => (
    <div data-testid={`zone-${node.id}`} data-kind="zone">
      {children}
    </div>
  ),
  panel: ({ node, children }) => (
    <div data-testid={`panel-${node.id}`} data-kind="panel">
      <span>{String(node.meta?.title ?? '')}</span>
      {children}
    </div>
  ),
  group: ({ node, children }) => (
    <div data-testid={`group-${node.id}`} data-kind="group">
      {children}
    </div>
  ),
};

it('remounts uncontrolled chrome when a raw provider swaps stores with the same node id', () => {
  const id = asNodeId('editor');
  function document(title: string) {
    const store = new Store();
    store.registerNode(createNode({ id, meta: { title } }));
    store.showNode(id);
    return store;
  }
  const first = document('First');
  const second = document('Second');
  const tree = (store: Store) => (
    <Context.Provider value={store}>
      <NodeRenderer
        id={id}
        chrome={({ node }) => <input aria-label="Editor" defaultValue={String(node.meta?.title)} />}
      />
    </Context.Provider>
  );
  const { getByRole, rerender } = render(tree(first));
  const before = getByRole('textbox') as HTMLInputElement;
  before.value = 'old draft';
  rerender(tree(second));
  const next = getByRole('textbox') as HTMLInputElement;
  expect(next).not.toBe(before);
  expect(next.value).toBe('Second');
});

describe('Root', () => {
  it('mounts hook-using chrome only while its node is visible', () => {
    const store = new Store();
    const id = asNodeId('panel');
    store.registerNode(createNode({ id }));
    store.showNode(id);
    function Chrome() {
      const [label] = useState('hook-owned pane');
      return <span>{label}</span>;
    }
    const view = render(<Root store={store} chrome={Chrome} />);
    expect(view.getByText('hook-owned pane')).toBeTruthy();
    act(() => {
      store.hideNode(id);
      store.flushNow();
    });
    expect(view.queryByText('hook-owned pane')).toBeNull();
  });

  it('keeps mounted roots and children out of chrome until each is shown', () => {
    const store = new Store();
    const root = asNodeId('waiting-root');
    const child = asNodeId('waiting-child');
    store.registerNode(
      createNode({ id: root, kind: 'zone', container: { strategyId: 'stack', config: {} } }),
    );
    store.registerNode(createNode({ id: child, kind: 'panel', parentId: root }));
    const { queryByTestId } = render(<Root store={store} chrome={chrome} />);
    expect(queryByTestId('zone-waiting-root')).toBeNull();
    expect(queryByTestId('panel-waiting-child')).toBeNull();

    act(() => {
      store.showNode(root);
      store.flushNow();
    });
    expect(queryByTestId('zone-waiting-root')).not.toBeNull();
    expect(queryByTestId('panel-waiting-child')).toBeNull();
    act(() => {
      store.showNode(child);
      store.flushNow();
    });
    expect(queryByTestId('panel-waiting-child')).not.toBeNull();
  });

  it('gives different kind handlers their own hook slots', () => {
    const store = new Store();
    const id = asNodeId('pane');
    store.registerNode(createNode({ id, kind: 'first' }));
    store.showNode(id);
    function First() {
      const [label] = useState('first handler');
      return <span>{label}</span>;
    }
    function Second() {
      const [prefix] = useState('second');
      const [suffix] = useState('handler');
      return <span>{`${prefix} ${suffix}`}</span>;
    }
    const view = render(<Root store={store} chrome={{ first: First, second: Second }} />);
    expect(view.getByText('first handler')).toBeTruthy();
    act(() => {
      store.setKind(id, 'second');
      store.flushNow();
    });
    expect(view.getByText('second handler')).toBeTruthy();
  });

  it.each(['kind', 'default', 'function'] as const)(
    'gives different named handlers in the same %s slot separate hooks',
    (slot) => {
      const store = new Store();
      const id = asNodeId('pane');
      store.registerNode(createNode({ id, kind: 'panel' }));
      store.showNode(id);
      function FirstHandler() {
        const [label] = useState('first handler');
        return <span>{label}</span>;
      }
      function SecondHandler() {
        const [label] = useState('second');
        const [suffix] = useState('handler');
        return <span>{`${label} ${suffix}`}</span>;
      }
      const tree = (handler: typeof FirstHandler) => (
        <Root
          store={store}
          chrome={
            slot === 'function' ? handler : { [slot === 'kind' ? 'panel' : 'default']: handler }
          }
        />
      );
      const view = render(tree(FirstHandler));
      expect(view.getByText('first handler')).toBeTruthy();

      view.rerender(tree(SecondHandler));

      expect(view.getByText('second handler')).toBeTruthy();
    },
  );

  it('preserves hook state for a fresh inline handler in the same kind slot', () => {
    const store = new Store();
    const id = asNodeId('pane');
    store.registerNode(createNode({ id, kind: 'panel' }));
    store.showNode(id);
    const tree = (label: string) => (
      <Root
        store={store}
        chrome={{
          panel: () => {
            const [draft, setDraft] = useState('');
            return (
              <input aria-label={label} value={draft} onChange={(e) => setDraft(e.target.value)} />
            );
          },
        }}
      />
    );
    const view = render(tree('Before'));
    const input = view.getByRole('textbox', { name: 'Before' }) as HTMLInputElement;
    fireEvent.change(input, { target: { value: 'draft' } });

    view.rerender(tree('After'));

    expect(view.getByRole('textbox', { name: 'After' })).toBe(input);
    expect(input.value).toBe('draft');
  });

  it('renders a replacement document store on rerender', () => {
    const first = new Store();
    const second = new Store();
    first.registerNode(createNode({ id: asNodeId('first') }));
    second.registerNode(createNode({ id: asNodeId('second') }));
    first.showNode(asNodeId('first'));
    second.showNode(asNodeId('second'));
    const chrome: ChromeMap = { default: ({ node }) => <span>{node.id}</span> };
    const { queryByText, rerender } = render(<Root store={first} chrome={chrome} />);
    expect(queryByText('first')).not.toBeNull();

    rerender(<Root store={second} chrome={chrome} />);

    expect(queryByText('first')).toBeNull();
    expect(queryByText('second')).not.toBeNull();
  });

  it('resets chrome local state when replacement documents share a node id', () => {
    function document(title: string) {
      const store = new Store();
      store.registerNode(createNode({ id: asNodeId('editor'), meta: { title } }));
      store.showNode(asNodeId('editor'));
      return store;
    }
    const first = document('first draft');
    const second = document('second draft');
    const chrome: ChromeMap = {
      default: ({ node }) => <input aria-label="draft" defaultValue={String(node.meta?.title)} />,
    };
    const { getByRole, rerender } = render(<Root store={first} chrome={chrome} />);
    const old = getByRole('textbox') as HTMLInputElement;
    old.value = 'unsaved edit';
    rerender(<Root store={first} chrome={chrome} />);
    expect(getByRole('textbox')).toBe(old);
    rerender(<Root store={second} chrome={chrome} />);
    expect((getByRole('textbox') as HTMLInputElement).value).toBe('second draft');
    expect(getByRole('textbox')).not.toBe(old);
  });

  it('renders a zone with two panels via chrome dispatch', () => {
    const store = new Store();
    store.registerNode(
      createNode({
        kind: 'zone',
        container: { strategyId: 'stack', config: {} },
        id: asNodeId('z'),
      }),
    );
    store.registerNode(
      createNode({
        kind: 'panel',
        focus: true,
        id: asNodeId('a'),
        parentId: asNodeId('z'),
        meta: { title: 'A' },
      }),
    );
    store.registerNode(
      createNode({
        kind: 'panel',
        focus: true,
        id: asNodeId('b'),
        parentId: asNodeId('z'),
        meta: { title: 'B' },
      }),
    );
    store.showNode(asNodeId('z'));
    store.showNode(asNodeId('a'));
    store.showNode(asNodeId('b'));
    const { getByTestId } = render(<Root store={store} chrome={chrome} />);
    expect(getByTestId('zone-z')).toBeDefined();
    expect(getByTestId('panel-a').textContent).toContain('A');
    expect(getByTestId('panel-b').textContent).toContain('B');
  });

  it('recursive panel renders children inside its chrome', () => {
    const store = new Store();
    store.registerNode(
      createNode({
        kind: 'zone',
        container: { strategyId: 'stack', config: {} },
        id: asNodeId('z'),
      }),
    );
    store.registerNode(
      createNode({
        kind: 'panel',
        focus: true,
        id: asNodeId('tray'),
        parentId: asNodeId('z'),
        meta: { title: 'Tray' },
        container: { strategyId: 'stack', config: {} },
      }),
    );
    store.registerNode(
      createNode({
        kind: 'panel',
        focus: true,
        id: asNodeId('leaf'),
        parentId: asNodeId('tray'),
        meta: { title: 'Leaf' },
      }),
    );
    store.showNode(asNodeId('z'));
    store.showNode(asNodeId('tray'));
    store.showNode(asNodeId('leaf'));
    const { getByTestId } = render(<Root store={store} chrome={chrome} />);
    const tray = getByTestId('panel-tray');
    expect(tray).toBeDefined();
    expect(tray.textContent).toContain('Leaf');
  });

  it('hidden nodes do not render', () => {
    const store = new Store();
    store.registerNode(
      createNode({
        kind: 'zone',
        container: { strategyId: 'stack', config: {} },
        id: asNodeId('z'),
      }),
    );
    store.registerNode(
      createNode({
        kind: 'panel',
        focus: true,
        id: asNodeId('a'),
        parentId: asNodeId('z'),
      }),
    );
    store.registerNode(
      createNode({
        kind: 'panel',
        focus: true,
        id: asNodeId('b'),
        parentId: asNodeId('z'),
      }),
    );
    store.showNode(asNodeId('z'));
    store.showNode(asNodeId('a'));
    store.showNode(asNodeId('b'));
    store.hideNode(asNodeId('b'));
    const { queryByTestId } = render(<Root store={store} chrome={chrome} />);
    expect(queryByTestId('panel-a')).not.toBeNull();
    expect(queryByTestId('panel-b')).toBeNull();
  });

  it('chrome can be a single function instead of a kind-keyed map', () => {
    const store = new Store();
    store.registerNode(
      createNode({
        kind: 'zone',
        container: { strategyId: 'stack', config: {} },
        id: asNodeId('z'),
      }),
    );
    store.registerNode(
      createNode({
        kind: 'panel',
        focus: true,
        id: asNodeId('a'),
        parentId: asNodeId('z'),
      }),
    );
    store.showNode(asNodeId('z'));
    store.showNode(asNodeId('a'));
    const single = ({ node, children }: import('./NodeRenderer.js').ChromeArgs) => (
      <div data-testid={`x-${node.id}`}>{children}</div>
    );
    const { getByTestId } = render(<Root store={store} chrome={single} />);
    expect(getByTestId('x-z')).toBeDefined();
    expect(getByTestId('x-a')).toBeDefined();
  });

  it('map chrome falls back to "default" when no kind handler matches', () => {
    const store = new Store();
    store.registerNode(
      createNode({
        kind: 'zone',
        container: { strategyId: 'stack', config: {} },
        id: asNodeId('z'),
      }),
    );
    store.registerNode(
      createNode({
        kind: 'panel',
        focus: true,
        id: asNodeId('a'),
        parentId: asNodeId('z'),
      }),
    );
    store.showNode(asNodeId('z'));
    store.showNode(asNodeId('a'));
    const onlyDefault: ChromeMap = {
      default: ({ node, children }) => <div data-testid={`d-${node.id}`}>{children}</div>,
    };
    const { getByTestId } = render(<Root store={store} chrome={onlyDefault} />);
    expect(getByTestId('d-z')).toBeDefined();
    expect(getByTestId('d-a')).toBeDefined();
  });

  it('matches an empty kind and ignores inherited handler names', () => {
    const store = new Store();
    for (const [id, kind] of [
      ['empty', ''],
      ['constructor-kind', 'constructor'],
      ['proto-kind', '__proto__'],
    ] as const) {
      store.registerNode(createNode({ id: asNodeId(id), kind }));
      store.showNode(asNodeId(id));
    }
    const result = render(
      <Root
        store={store}
        chrome={{
          '': ({ node }) => <div>exact {node.id}</div>,
          default: ({ node }) => <div>fallback {node.id}</div>,
        }}
      />,
    );
    expect(result.getByText('exact empty')).toBeTruthy();
    expect(result.getByText('fallback constructor-kind')).toBeTruthy();
    expect(result.getByText('fallback proto-kind')).toBeTruthy();
  });
});

it('resets local chrome when a standalone renderer switches node ids', () => {
  const store = new Store();
  const first = asNodeId('first');
  const second = asNodeId('second');
  for (const id of [first, second]) {
    store.registerNode(createNode({ id, kind: 'panel', meta: { title: id } }));
    store.showNode(id);
  }
  const chrome: ChromeMap = {
    panel: ({ node }) => <input aria-label="draft" defaultValue={String(node.meta?.title)} />,
  };
  const tree = (id: typeof first) => (
    <Provider store={store}>
      <NodeRenderer id={id} chrome={chrome} />
    </Provider>
  );
  const { getByRole, rerender } = render(tree(first));
  const former = getByRole('textbox') as HTMLInputElement;
  former.value = 'unsaved draft';

  rerender(tree(second));

  expect(getByRole('textbox')).not.toBe(former);
  expect((getByRole('textbox') as HTMLInputElement).value).toBe('second');
});

describe.each(['Root', 'Container'])('%s memoized chrome', (entry) => {
  it.each<(handler: ChromeMap[string]) => Chrome>([
    (handler) => handler,
    (handler) => ({ panel: handler }),
    (handler) => ({ default: handler }),
  ])('renders memoized chrome and passes updated node props', (wrap) => {
    const store = new Store();
    const id = asNodeId('memo-panel');
    const parentId = entry === 'Container' ? asNodeId('memo-container') : undefined;
    if (parentId) {
      store.registerNode(
        createNode({ id: parentId, container: { strategyId: 'strip', config: {} } }),
      );
      store.showNode(parentId);
    }
    store.registerNode(createNode({ id, parentId, kind: 'panel', meta: { title: 'Before' } }));
    store.showNode(id);
    const handler = memo(function MemoPanel({ node }: ChromeArgs) {
      const [prefix] = useState('Panel');
      return (
        <span>
          {prefix}: {String(node.meta?.title)}
        </span>
      );
    });
    const chrome = wrap(handler);
    const view = render(
      parentId ? (
        <Provider store={store}>
          <StrategyRegistryProvider strategies={{ strip: stripStrategy as never }}>
            <Container parentId={parentId} chrome={chrome} viewport={{ w: 100, h: 100 }} />
          </StrategyRegistryProvider>
        </Provider>
      ) : (
        <Root store={store} chrome={chrome} />
      ),
    );
    expect(view.getByText('Panel: Before')).toBeTruthy();
    act(() => {
      store.setMeta(id, { title: 'After' });
      store.flushNow();
    });
    expect(view.getByText('Panel: After')).toBeTruthy();
  });
});
