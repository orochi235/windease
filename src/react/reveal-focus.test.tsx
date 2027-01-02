import { act, fireEvent, render, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { type Affordance, asNodeId, createNode, Store } from '../index.js';
import { FakeClock } from '../test-utils/fake-clock.js';
import { bindFocusRoot, markRenderer } from './focus/domFocusAdapter.js';
import { Context } from './Provider.js';
import { bindPress, containerBinding } from './press-binding.js';
import { RevealHandle } from './RevealHandle.js';
import { revealAndFocus } from './reveal-focus.js';
import { Workspace, WorkspaceRoot } from './Workspace.js';

const ROOT = asNodeId('root');
const PANE = asNodeId('pane');

function mount() {
  const store = new Store();
  store.registerNode(
    createNode({ id: ROOT, kind: 'zone', container: { strategyId: 'strip', config: {} } }),
  );
  store.registerNode(createNode({ id: PANE, kind: 'panel', parentId: ROOT, focus: true }));
  store.showNode(PANE);
  store.hideNode(PANE);
  const affordance: Affordance = {
    id: 'reveal-x-pane',
    kind: 'resize-x',
    rect: { x: 0, y: 0, w: 4, h: 100, z: 0 },
    reveal: { id: PANE, threshold: 24, direction: 1 },
  };
  const { getByRole, getByTestId } = render(
    <main data-testid="outside">
      <div data-testid="scope">
        <RevealHandle
          affordance={affordance}
          binding={bindPress(
            containerBinding(store, store.published, undefined, null),
            store.published,
            affordance,
          )}
          store={store}
          hitPad={0}
          tabStop
          label="Show pane"
          onActiveChange={() => {}}
        />
      </div>
    </main>,
  );
  const handle = getByRole('button', { name: 'Show pane' });
  handle.focus();
  fireEvent.keyDown(handle, { key: 'Enter' });
  expect(store.truth.getNode(PANE)?.lifecycle.state).toBe('visible');
  return { store, handle, scope: getByTestId('scope'), outside: getByTestId('outside') };
}

function setupRoot(bound = false, container?: HTMLElement) {
  const store = new Store();
  store.registerNode(
    createNode({ id: ROOT, kind: 'zone', container: { strategyId: 'strip', config: {} } }),
  );
  store.registerNode(createNode({ id: PANE, kind: 'panel', parentId: ROOT, focus: true }));
  store.showNode(ROOT);
  store.showNode(PANE);
  store.hideNode(ROOT);
  const { getByRole, getByTestId } = render(
    <div className={bound ? 'windease-focus-root' : undefined} data-testid="binding">
      <div className="windease-workspace">
        <button type="button">Show root</button>
        <div data-testid="root" data-workspace-root={ROOT} />
      </div>
      <div data-testid="portal" />
    </div>,
    { container },
  );
  const button = getByRole('button') as HTMLButtonElement;
  const root = getByTestId('root');
  const portal = getByTestId('portal').attachShadow({ mode: 'open' });
  const unbind = bound ? bindFocusRoot(getByTestId('binding'), store) : () => {};
  button.focus();
  return { store, root, portal, unbind, button };
}

async function revealRoot(bound = false) {
  const fixture = setupRoot(bound);
  const { store, button, root } = fixture;
  revealAndFocus(store, ROOT, button, () => store.showNode(ROOT));
  await settle();
  expect(document.activeElement).toBe(root);
  return fixture;
}

function mountPane(parent: Node): HTMLElement {
  const pane = document.createElement('div');
  pane.dataset.node = PANE;
  return parent.appendChild(pane);
}

/** Let mutation observers and the microtasks they queue run. */
const settle = () => act(async () => {});

afterEach(() => {
  vi.useRealTimers();
});

describe('keyboard reveal focus handoff', () => {
  it('returns the borrowed tabindex when a provisional root loses focus', async () => {
    const { root } = await revealRoot();
    expect(root.tabIndex).toBe(-1);
    expect(root.hasAttribute('tabindex')).toBe(true);
    root.dispatchEvent(new FocusEvent('blur'));
    expect(document.activeElement).toBe(root);
    expect(root.hasAttribute('tabindex')).toBe(true);
    root.blur();
    expect(root.hasAttribute('tabindex')).toBe(false);
  });

  it('returns the borrowed tabindex when a provisional root is reparented without blur', async () => {
    const { root } = await revealRoot();
    const foreign = document.body.appendChild(document.createElement('div'));
    try {
      foreign.append(root);
      await waitFor(() => expect(root.hasAttribute('tabindex')).toBe(false));
    } finally {
      foreign.remove();
    }
  });

  it('waits for an unbound pane with a zero-sized box to open', async () => {
    const { store, scope } = mount();
    const pane = mountPane(scope);
    let width = 0;
    vi.spyOn(pane, 'getClientRects').mockImplementation(
      () => [new DOMRect(0, 0, width, 100)] as unknown as DOMRectList,
    );
    await act(async () => {
      await new Promise((resolve) => window.requestAnimationFrame(resolve));
    });
    expect(store.truth.focusedId).toBeNull();
    width = 100;
    await waitFor(() => expect(document.activeElement).toBe(pane));
  });

  it('releases the handoff when its transaction rolls back', () => {
    const { store, handle } = mount();
    store.hideNode(PANE);
    const release = vi.fn();
    expect(() =>
      store.transact(() => {
        revealAndFocus(
          store,
          PANE,
          handle as HTMLButtonElement,
          () => store.showNode(PANE),
          () => release,
        );
        throw new Error('rollback');
      }),
    ).toThrow('rollback');
    expect(release).toHaveBeenCalledOnce();
  });

  it('waits for a provisional root to have a usable focus box', async () => {
    const { store, button, root } = setupRoot();
    let height = 0;
    vi.spyOn(root, 'getClientRects').mockImplementation(
      () => [new DOMRect(0, 0, 100, height)] as unknown as DOMRectList,
    );
    revealAndFocus(store, ROOT, button, () => store.showNode(ROOT));
    await settle();
    expect(document.activeElement).toBe(button);
    height = 100;
    await waitFor(() => expect(document.activeElement).toBe(root));
  });

  it.each([false, true])(
    'tracks reveal focus inside a closed shadow root (interrupted: %s)',
    async (interrupt) => {
      const host = document.body.appendChild(document.createElement('div'));
      const shadow = host.attachShadow({ mode: 'closed' });
      const container = shadow.appendChild(document.createElement('div'));
      try {
        const { store, button, root } = setupRoot(false, container);
        // Model the document's retargeted view of focus inside a closed tree.
        root.addEventListener('focus', () => {
          host.dispatchEvent(new FocusEvent('focusin', { bubbles: true, composed: true }));
        });
        revealAndFocus(store, ROOT, button, () => store.showNode(ROOT));
        if (interrupt) {
          const toolbar = shadow.appendChild(document.createElement('button'));
          toolbar.focus();
          mountPane(root);
          await settle();
          expect(shadow.activeElement).toBe(toolbar);
          expect(store.truth.focusedId).toBeNull();
        } else {
          await settle();
          expect(shadow.activeElement).toBe(root);
          mountPane(root);
          await waitFor(() => expect(store.truth.focusedId).toBe(PANE));
        }
      } finally {
        host.remove();
      }
    },
  );

  it('keeps the button focused when a reveal with mounted DOM rolls back', async () => {
    const { store, button } = setupRoot();
    expect(() =>
      store.transact(() => {
        revealAndFocus(store, ROOT, button, () => store.showNode(ROOT));
        throw new Error('rollback');
      }),
    ).toThrow('rollback');
    await settle();
    expect(document.activeElement).toBe(button);
  });

  it('does not take provisional focus after a show listener blurs the button', async () => {
    const { store, button } = setupRoot();
    store.events.on('node.transitioned', ({ id, to }) => {
      if (id === ROOT && to === 'visible') button.blur();
    });
    revealAndFocus(store, ROOT, button, () => store.showNode(ROOT));
    await settle();
    expect(document.activeElement).toBe(document.body);
  });

  it('ends when show briefly gives the caret to the host', async () => {
    const { store, handle, scope, outside } = mount();
    store.hideNode(PANE);
    const toolbar = outside.appendChild(document.createElement('button'));
    handle.focus();
    revealAndFocus(store, PANE, handle as HTMLButtonElement, () => {
      store.showNode(PANE);
      toolbar.focus();
      toolbar.blur();
    });
    mountPane(scope);
    await act(async () => {
      await new Promise((resolve) => window.requestAnimationFrame(resolve));
    });
    expect(store.truth.focusedId).toBeNull();
  });

  it('moves the DOM caret to the pane when no focus binding does', async () => {
    const { store, scope } = mount();
    const pane = mountPane(scope);
    await waitFor(() => expect(document.activeElement).toBe(pane));
    expect(store.truth.focusedId).toBe(PANE);
  });

  it('ends when the host blurs the handle', async () => {
    const { store, handle, scope } = mount();
    handle.blur();
    await settle();
    mountPane(scope);
    await settle();
    expect(store.truth.focusedId).toBeNull();
    expect(document.activeElement).toBe(document.body);
  });

  it('waits for an ancestor outside its scope to stop being inert', async () => {
    const { store, scope, outside } = mount();
    outside.setAttribute('inert', '');
    const pane = mountPane(scope);
    await settle();
    expect(store.truth.focusedId).toBeNull();
    outside.removeAttribute('inert');
    await waitFor(() => expect(document.activeElement).toBe(pane));
  });

  it('does not hand off focus after the owner retires during show', async () => {
    const store = new Store();
    store.registerNode(createNode({ id: PANE, kind: 'panel', focus: true }));
    store.showNode(PANE);
    store.hideNode(PANE);
    const { container, getByRole } = render(<button type="button">Show pane</button>);
    const button = getByRole('button') as HTMLButtonElement;
    const held = new Set<() => void>();
    button.focus();
    revealAndFocus(
      store,
      PANE,
      button,
      () => {
        store.showNode(PANE);
        for (const cancel of held) cancel();
      },
      (cancel) => {
        held.add(cancel);
        return () => held.delete(cancel);
      },
    );
    mountPane(container);
    await act(async () => {
      await new Promise((resolve) => window.requestAnimationFrame(resolve));
    });
    expect(held.size).toBe(0);
    expect(document.activeElement).toBe(button);
    expect(store.truth.focusedId).toBeNull();
  });

  it('retries when a bound wrapper gains height without a mutation', async () => {
    const { store, root, unbind } = await revealRoot(true);
    const pane = mountPane(root);
    let height = 0;
    vi.spyOn(pane, 'getClientRects').mockImplementation(
      () => [new DOMRect(0, 0, 100, height)] as unknown as DOMRectList,
    );
    try {
      await settle();
      expect(store.truth.focusedId).toBeNull();
      height = 100;
      await waitFor(() => expect(store.truth.focusedId).toBe(PANE));
    } finally {
      unbind();
    }
  });

  it('retries when computed visibility changes without an event', async () => {
    const { store, scope } = mount();
    const pane = mountPane(scope);
    let hidden = true;
    const read = window.getComputedStyle.bind(window);
    const styles = vi.spyOn(window, 'getComputedStyle').mockImplementation((element, pseudo) => {
      const style = read(element, pseudo);
      if (element !== pane) return style;
      return new Proxy(style, {
        get(target, key) {
          if (key === 'visibility' && hidden) return 'hidden';
          return Reflect.get(target, key);
        },
      });
    });
    try {
      await settle();
      expect(store.truth.focusedId).toBeNull();
      hidden = false;
      await waitFor(() => expect(document.activeElement).toBe(pane));
    } finally {
      styles.mockRestore();
    }
  });

  it('finds a pane in a shadow root attached to an existing host', async () => {
    const { store, root } = await revealRoot();
    const host = root.appendChild(document.createElement('div'));
    await settle();
    expect(store.truth.focusedId).toBeNull();
    mountPane(host.attachShadow({ mode: 'open' }));
    await waitFor(() => expect(store.truth.focusedId).toBe(PANE));
  });

  it('waits for a stylesheet edit to make the pane visible', async () => {
    const sheet = document.head.appendChild(document.createElement('style'));
    const rule = sheet.appendChild(document.createTextNode('.late { visibility: hidden }'));
    const { store, scope } = mount();
    const pane = document.createElement('div');
    pane.className = 'late';
    pane.dataset.node = PANE;
    scope.append(pane);
    await settle();
    expect(store.truth.focusedId).toBeNull();
    rule.data = '.late { visibility: visible }';
    await waitFor(() => expect(document.activeElement).toBe(pane));
    sheet.remove();
  });

  it.each(['attribute', 'neighbor', 'transition'] as const)(
    'retries when pane eligibility changes through a %s',
    async (trigger) => {
      const sheet = document.head.appendChild(document.createElement('style'));
      const { store, scope, outside } = mount();
      const marker = outside.insertBefore(document.createElement('div'), scope);
      const shadow =
        trigger === 'transition'
          ? scope.appendChild(document.createElement('div')).attachShadow({ mode: 'open' })
          : undefined;
      const pane = mountPane(shadow ?? scope);
      marker.className = 'loading';
      scope.dataset.scope = '';
      pane.dataset.loading = '';
      const computed = window.getComputedStyle.bind(window);
      const visibility = vi.spyOn(window, 'getComputedStyle');
      let transitioned = false;
      if (trigger === 'transition') {
        visibility.mockImplementation((element, pseudo) => {
          const style = computed(element, pseudo);
          if (element !== pane) return style;
          return new Proxy(style, {
            get(target, key) {
              if (key === 'visibility') return transitioned ? 'visible' : 'hidden';
              return Reflect.get(target, key);
            },
          });
        });
      } else {
        sheet.textContent =
          trigger === 'attribute'
            ? '[data-loading] { visibility: hidden }'
            : '.loading + [data-scope] [data-node] { visibility: hidden }';
      }
      try {
        await settle();
        expect(store.truth.focusedId).toBeNull();
        if (trigger === 'attribute') delete pane.dataset.loading;
        if (trigger === 'neighbor') marker.className = '';
        if (trigger === 'transition') {
          transitioned = true;
          pane.dispatchEvent(new Event('transitionend', { bubbles: true }));
        }
        await waitFor(() =>
          expect(shadow ? shadow.activeElement : document.activeElement).toBe(pane),
        );
      } finally {
        visibility.mockRestore();
        sheet.remove();
      }
    },
  );

  it('follows shadow trees that mount inside shadow trees, and drops removed ones', async () => {
    const { store, scope } = mount();
    const attach = (parent: Node) =>
      parent.appendChild(document.createElement('div')).attachShadow({ mode: 'open' });
    const outer = attach(scope);
    await settle();
    const removed = attach(outer);
    const followed = vi.spyOn(removed, 'addEventListener');
    await waitFor(() => expect(followed).toHaveBeenCalled());
    const released = vi.spyOn(removed, 'removeEventListener');
    removed.host.remove();
    await settle();
    await waitFor(() => expect(released).toHaveBeenCalled());
    const inner = attach(outer);
    await settle();
    const pane = mountPane(inner);
    await waitFor(() => expect(store.truth.focusedId).toBe(PANE));
    expect(inner.activeElement).toBe(pane);
  });

  it.each(['same binding', 'foreign binding'] as const)(
    'takes provisional focus in the owning workspace under a %s',
    async (kind) => {
      const store = new Store();
      const foreign = new Store();
      store.registerNode(
        createNode({ id: ROOT, kind: 'zone', container: { strategyId: 'strip', config: {} } }),
      );
      store.showNode(ROOT);
      store.hideNode(ROOT);
      const { container, getByRole } = render(
        <div className="windease-focus-root">
          <div className="windease-workspace">
            <div data-workspace-root={ROOT} />
          </div>
          <div className="windease-workspace">
            <button type="button">Show root</button>
            <div data-workspace-root={ROOT} />
          </div>
        </div>,
      );
      const binding = container.firstElementChild!;
      const [other, own] = binding.querySelectorAll<HTMLElement>('[data-workspace-root]');
      markRenderer(other!, foreign);
      markRenderer(own!, store);
      const unbind = bindFocusRoot(binding, kind === 'same binding' ? store : foreign);
      try {
        const button = getByRole('button') as HTMLButtonElement;
        button.focus();
        revealAndFocus(store, ROOT, button, () => store.showNode(ROOT));
        await settle();
        expect(document.activeElement).toBe(own);
      } finally {
        unbind();
      }
    },
  );

  it('stops using a provisional root moved out of its workspace', async () => {
    const { store, root } = await revealRoot();
    const foreign = document.body.appendChild(document.createElement('div'));
    foreign.className = 'windease-workspace';
    try {
      foreign.append(root);
      root.focus();
      expect(document.activeElement).toBe(root);
      mountPane(root);
      await new Promise((resolve) => window.requestAnimationFrame(resolve));
      expect(store.truth.focusedId).toBeNull();
    } finally {
      foreign.remove();
    }
  });

  it('keeps watching a binding’s portal after the provisional root takes focus', async () => {
    const { store, portal, unbind } = await revealRoot(true);
    try {
      await settle();
      markRenderer(mountPane(portal), store);
      await waitFor(() => expect(store.truth.focusedId).toBe(PANE));
    } finally {
      unbind();
    }
  });

  it('does not end a workspace handoff on another store’s pane', async () => {
    const { store, root } = await revealRoot();
    markRenderer(mountPane(root), new Store());
    await settle();
    expect(store.truth.focusedId).toBeNull();
    const pane = mountPane(root);
    markRenderer(pane, store);
    await waitFor(() => expect(store.truth.focusedId).toBe(PANE));
  });

  it('moves the caret to the pane when a hidden provisional root lost focus', async () => {
    const { store, root } = await revealRoot();
    await settle();
    root.style.display = 'none';
    document.body.tabIndex = -1;
    document.body.focus();
    document.body.removeAttribute('tabindex');
    await settle();
    expect(document.activeElement).toBe(document.body);
    const pane = mountPane(root);
    root.style.display = '';
    await waitFor(() => expect(document.activeElement).toBe(pane));
    expect(store.truth.focusedId).toBe(PANE);
  });

  it.each(['success', 'cancel', 'expiry'] as const)(
    'clears the pending reveal frame after %s',
    async (end) => {
      vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
      let next = 0;
      const frames = new Map<number, FrameRequestCallback>();
      const request = vi.spyOn(window, 'requestAnimationFrame').mockImplementation((callback) => {
        frames.set(++next, callback);
        return next;
      });
      const cancel = vi.spyOn(window, 'cancelAnimationFrame').mockImplementation((id) => {
        frames.delete(id);
      });
      try {
        const { store, scope } = mount();
        await settle();
        expect(frames.size).toBe(1);
        if (end === 'success') {
          mountPane(scope);
          const [id, retry] = frames.entries().next().value!;
          frames.delete(id);
          retry(0);
          expect(store.truth.focusedId).toBe(PANE);
        }
        if (end === 'cancel') document.dispatchEvent(new Event('pointerdown'));
        if (end === 'expiry') vi.advanceTimersByTime(2000);
        expect(frames.size).toBe(0);
      } finally {
        request.mockRestore();
        cancel.mockRestore();
      }
    },
  );

  it('gives up when the shown pane never mounts', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    const { store, scope } = mount();
    await settle();
    vi.advanceTimersByTime(2000);
    mountPane(scope);
    await settle();
    expect(store.truth.focusedId).toBeNull();
  });

  it('ends when the workspace is given another store', async () => {
    const side = asNodeId('side');
    const main = asNodeId('main');
    const build = () => {
      const store = new Store({ clock: new FakeClock(), throttle: { notifyMs: 100 } });
      for (const id of [side, main]) {
        store.registerNode(
          createNode({
            id,
            kind: 'zone',
            focus: true,
            container: { strategyId: 'strip', config: {} },
          }),
        );
        store.showNode(id);
      }
      store.flushNow();
      return store;
    };
    const old = build();
    old.hideNode(side);
    old.flushNow();
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue(
      new DOMRect(0, 0, 400, 400),
    );
    const tree = (store: Store) => (
      <Context.Provider value={store}>
        <Workspace seams={[{ before: side, after: main, axis: 'x', overshoot: 'hide' }]}>
          <WorkspaceRoot id={side}>
            <div data-node={side} tabIndex={-1} />
          </WorkspaceRoot>
          <WorkspaceRoot id={main} />
        </Workspace>
      </Context.Provider>
    );
    const { container, rerender } = render(tree(old));
    const handle = container.querySelector<HTMLElement>('[data-affordance-hit]')!;
    handle.focus();
    fireEvent.keyDown(handle, { key: 'Enter' });
    expect(old.truth.getNode(side)?.lifecycle.state).toBe('visible');
    expect(old.getNode(side)?.lifecycle.state).toBe('hidden');
    rerender(tree(build()));
    await act(async () => old.flushNow());
    expect(old.truth.focusedId).toBeNull();
    vi.restoreAllMocks();
  });
});
