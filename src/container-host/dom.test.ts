// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createNode } from '../constructors.js';
import { stripStrategy } from '../layout/strip/index.js';
import { asNodeId, type NodeId } from '../node.js';
import { Store } from '../store/index.js';
import { composedParent } from '../view-dom.js';
import { ContainerHost } from './host.js';

const [Z, A, B] = [asNodeId('z'), asNodeId('a'), asNodeId('b')];

const settle = () => new Promise((resolve) => setTimeout(resolve));

function element(className = '', parent: ParentNode = document.body): HTMLElement {
  const el = document.createElement('div');
  el.className = className;
  parent.append(el);
  return el;
}

function host(): ContainerHost {
  const store = new Store();
  store.registerNode(createNode({ id: Z, container: { strategyId: 'strip', config: {} } }));
  for (const id of [A, B]) {
    store.registerNode(createNode({ id, parentId: Z, hints: { sizing: { w: 'content' } } }));
    store.showNode(id);
  }
  return new ContainerHost(store, Z, new Map([['strip', stripStrategy as never]]));
}

describe('an element moved in the composed tree while it is bound', () => {
  let resize: (el: Element) => void;
  let resizeCallbacks: ResizeObserverCallback[];
  let h: ContainerHost;

  beforeEach(() => {
    const callbacks: ResizeObserverCallback[] = [];
    resizeCallbacks = callbacks;
    vi.stubGlobal(
      'ResizeObserver',
      class {
        constructor(callback: ResizeObserverCallback) {
          callbacks.push(callback);
        }
        observe() {}
        unobserve() {}
        disconnect() {}
      },
    );
    resize = (target) =>
      callbacks[0]!(
        [{ target, contentRect: { width: 50, height: 20 } } as unknown as ResizeObserverEntry],
        {} as never,
      );
    h = host();
  });

  afterEach(() => {
    h.destroy();
    document.body.replaceChildren();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  /** Text is 200px wide inside a `wide` ancestor, and 100px elsewhere. */
  function measure(id: NodeId, el: Element) {
    h.observeNatural(id, el, undefined, { width: 'max-content' });
    resize(el);
  }

  function fontByAncestor() {
    vi.spyOn(window, 'getComputedStyle').mockImplementation((el) => {
      let wide = false;
      for (let at: Element | null = el; at; at = composedParent(at))
        wide ||= at.classList.contains('wide');
      return { width: wide ? '200px' : '100px', writingMode: '' } as CSSStyleDeclaration;
    });
  }

  it('captures scroll offsets once even inside nested slots', () => {
    fontByAncestor();
    const outer = element();
    let inner = outer;
    for (let depth = 0; depth < 4; depth++) {
      inner.attachShadow({ mode: 'open' }).append(document.createElement('slot'));
      inner = element('', inner);
    }
    const readScroll = vi.fn(() => 0);
    Object.defineProperty(inner, 'scrollTop', { get: readScroll });
    measure(A, outer);
    expect(readScroll).toHaveBeenCalledTimes(1);
  });

  it('keeps the width of inline fragments during a chrome-only resize', async () => {
    const chrome = element();
    const span = document.createElement('span');
    span.style.cssText = 'display: inline; width: 300px';
    chrome.append(span);
    Object.defineProperties(span, {
      offsetWidth: { value: 80 },
      offsetHeight: { value: 20 },
    });
    h.observeNatural(A, span, chrome);
    expect(h.naturalSize(A)?.w).toBe(80);
    chrome.style.paddingLeft = '10px';
    resizeCallbacks[1]!([], {} as ResizeObserver);
    expect(h.naturalSize(A)?.w).toBe(90);
    await settle();
  });

  it('measures an initially hidden span when it becomes inline', async () => {
    const span = document.createElement('span');
    span.style.display = 'none';
    document.body.append(span);
    Object.defineProperties(span, {
      offsetWidth: { value: 120 },
      offsetHeight: { value: 20 },
    });
    h.observeNatural(A, span);
    span.style.display = 'inline';
    await settle();
    expect(h.naturalSize(A)).toEqual({ w: 120, h: 20 });
  });

  it('watches the new ancestors after another measurement takes the move’s record', async () => {
    fontByAncestor();
    const [from, to] = [element(), element()];
    const [moved, other] = [element('', from), element()];
    measure(A, moved);
    measure(B, other);
    to.append(moved);
    resize(other);
    await settle();
    expect(h.naturalSize(A)?.w).toBe(100);
    to.className = 'wide';
    await settle();
    expect(h.naturalSize(A)?.w).toBe(200);
  });

  it.each([
    [
      'the slots swap names',
      (narrow: HTMLSlotElement, wide: HTMLSlotElement) => {
        narrow.name = 'other';
        wide.name = 'pane';
      },
    ],
    [
      'an earlier slot takes the name',
      (_narrow: HTMLSlotElement, wide: HTMLSlotElement) => {
        wide.name = 'pane';
      },
    ],
  ])('remeasures slotted content when %s', async (_, change) => {
    fontByAncestor();
    const outer = element();
    const root = outer.attachShadow({ mode: 'open' });
    const slotIn = (className: string, name: string) => {
      const slot = document.createElement('slot');
      slot.name = name;
      element(className, root).append(slot);
      return slot;
    };
    const wide = slotIn('wide', 'other');
    const narrow = slotIn('', 'pane');
    const el = element('', outer);
    el.slot = 'pane';
    measure(A, el);
    expect(h.naturalSize(A)?.w).toBe(100);
    await settle();
    change(narrow, wide);
    await settle();
    expect(h.naturalSize(A)?.w).toBe(200);
  });

  it('remeasures text assigned to a slot inside the measurement box', async () => {
    const outer = element();
    const group = element('', outer.attachShadow({ mode: 'open' }));
    const slot = document.createElement('slot');
    group.append(slot);
    const label = element('', outer);
    const text = document.createTextNode('short');
    label.append(text);
    vi.spyOn(window, 'getComputedStyle').mockImplementation(
      () =>
        ({
          width: `${text.length * 10}px`,
          writingMode: '',
        }) as CSSStyleDeclaration,
    );
    measure(A, group);
    await settle();
    expect(h.naturalSize(A)?.w).toBe(50);

    text.data = 'long label';
    await settle();
    expect(h.naturalSize(A)?.w).toBe(100);
  });

  it('tracks a pointer over chrome that stops motion events from bubbling', () => {
    const el = element();
    const chrome = element('', el);
    el.getBoundingClientRect = () => new DOMRect(0, 0, 100, 100);
    Object.defineProperties(el, { offsetWidth: { value: 100 }, offsetHeight: { value: 100 } });
    h.setViewport({ w: 100, h: 100 });
    h.observePointer(el);
    h.layout();
    const notified = vi.fn();
    h.subscribe(notified);
    chrome.addEventListener('pointermove', (event) => event.stopPropagation());
    chrome.dispatchEvent(
      new MouseEvent('pointermove', { bubbles: true, clientX: 10, clientY: 40 }),
    );
    expect(notified).toHaveBeenCalledOnce();
  });

  it('follows a stationary pointer’s element to its new scroll ancestors', async () => {
    vi.spyOn(window, 'requestAnimationFrame').mockReturnValue(0);
    const scrollerIn = () => {
      const root = element().attachShadow({ mode: 'open' });
      return { root, scroller: element('', root) };
    };
    const [from, to] = [scrollerIn(), scrollerIn()];
    const el = element('', from.scroller);
    let top = 0;
    el.getBoundingClientRect = () => new DOMRect(0, top, 100, 100);
    Object.defineProperties(el, { offsetWidth: { value: 100 }, offsetHeight: { value: 100 } });
    h.setViewport({ w: 100, h: 100 });
    h.observePointer(el);
    const released = vi.spyOn(from.root, 'removeEventListener');
    el.dispatchEvent(new MouseEvent('pointermove', { clientX: 10, clientY: 40 }));
    to.scroller.append(el);
    await settle();
    expect(released).toHaveBeenCalledWith('scroll', expect.anything(), true);

    const notified = vi.fn();
    h.subscribe(notified);
    h.layout();
    top = -10;
    to.scroller.dispatchEvent(new Event('scroll'));
    expect(notified).toHaveBeenCalledTimes(1);
  });
});
