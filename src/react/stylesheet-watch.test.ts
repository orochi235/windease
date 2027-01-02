import { afterEach, expect, it, vi } from 'vitest';
import {
  type StylesheetWatch,
  watchComputedStyle,
  watchStyleInputs,
  watchStylesheets,
} from './stylesheet-watch.js';

let watch: StylesheetWatch | undefined;

afterEach(() => {
  watch?.stop();
  document.head.replaceChildren();
  document.body.replaceChildren();
});

const deliver = () => new Promise((resolve) => setTimeout(resolve));

function shadowTree(): ShadowRoot {
  return document.body.appendChild(document.createElement('div')).attachShadow({ mode: 'open' });
}

it('reports a stylesheet that loads from the body, and one removed with its parent', async () => {
  const section = document.body.appendChild(document.createElement('section'));
  const link = section.appendChild(document.createElement('link'));
  const report = vi.fn();
  watch = watchStylesheets(document, report);
  link.dispatchEvent(new Event('load'));
  expect(report).toHaveBeenCalledTimes(1);
  section.remove();
  await deliver();
  expect(report).toHaveBeenCalledTimes(2);
});

it('keeps an undelivered stylesheet edit when the followed trees change', async () => {
  const style = document.head.appendChild(document.createElement('style'));
  const text = style.appendChild(document.createTextNode('.a {}'));
  const [kept, dropped] = [shadowTree(), shadowTree()];
  const report = vi.fn();
  watch = watchStylesheets(document, report);
  watch.follow([kept, dropped]);
  await deliver();
  report.mockClear();

  for (const trees of [[kept, dropped], [kept]]) {
    text.data += ' .b {}';
    watch.follow(trees);
    await deliver();
    expect(report).toHaveBeenCalledTimes(1);
    report.mockClear();
  }

  dropped.append(document.createElement('style'));
  await deliver();
  expect(report).not.toHaveBeenCalled();
  kept.append(document.createElement('style'));
  await deliver();
  expect(report).toHaveBeenCalledTimes(1);
});

it('reports a computed style watch only for an attribute that ends up different', async () => {
  const frame = document.body.appendChild(document.createElement('div'));
  const el = frame.appendChild(document.createElement('div'));
  frame.style.cssText = 'margin-left: 5px;';
  const report = vi.fn();
  const { stop } = watchComputedStyle(el, report);
  try {
    frame.style.marginLeft = '';
    frame.style.cssText = 'margin-left: 5px;';
    await deliver();
    expect(report).not.toHaveBeenCalled();

    frame.style.marginLeft = '';
    frame.style.marginLeft = '6px';
    await deliver();
    expect(report).toHaveBeenCalledTimes(1);

    // Read part way through, by a resize, then put back: the reader holds the wrong style.
    frame.style.marginLeft = '7px';
    window.dispatchEvent(new Event('resize'));
    frame.style.marginLeft = '6px';
    await deliver();
    expect(report).toHaveBeenCalledTimes(3);
  } finally {
    stop();
  }
});

it('reports a stylesheet title change', async () => {
  const link = document.head.appendChild(document.createElement('link'));
  const report = vi.fn();
  watch = watchStylesheets(document, report);
  link.title = 'alternative';
  await deliver();
  expect(report).toHaveBeenCalledTimes(1);
});

it('follows sibling selectors and the composed ancestry after a slot changes', async () => {
  const shadow = shadowTree();
  shadow.innerHTML = '<div><slot name="first"></slot></div><div><slot name="second"></slot></div>';
  const el = shadow.host.appendChild(document.createElement('div'));
  el.slot = 'first';
  const marker = document.body.insertBefore(document.createElement('div'), shadow.host);
  await deliver();
  const report = vi.fn();
  const { stop } = watchComputedStyle(el, report);
  try {
    marker.className = 'loading';
    await deliver();
    expect(report).toHaveBeenCalled();
    report.mockClear();
    marker.style.width = '20px';
    await deliver();
    expect(report).toHaveBeenCalledTimes(1);
    report.mockClear();
    marker.style.width = '30px';
    await deliver();
    expect(report).not.toHaveBeenCalled();
    marker.removeAttribute('style');
    await deliver();
    expect(report).toHaveBeenCalledTimes(1);
    report.mockClear();
    el.slot = 'second';
    await deliver();
    expect(report).toHaveBeenCalled();
    report.mockClear();
    shadow.lastElementChild!.setAttribute('style', 'margin: 2px');
    await deliver();
    expect(report).toHaveBeenCalled();
  } finally {
    stop();
  }
});

it('reports interaction state without a DOM mutation', async () => {
  const el = document.body.appendChild(document.createElement('button'));
  const report = vi.fn();
  const { stop } = watchComputedStyle(el, report);
  try {
    for (const type of [
      'pointerover',
      'pointerout',
      'focusin',
      'focusout',
      'pointerdown',
      'pointerup',
      'pointercancel',
      'input',
      'change',
      'reset',
      'toggle',
    ]) {
      el.dispatchEvent(new Event(type, { bubbles: true }));
      await new Promise((resolve) => requestAnimationFrame(resolve));
    }
    expect(report).toHaveBeenCalledTimes(11);
  } finally {
    stop();
  }
});

it('batches descendant selector changes and ignores descendant frame writes', async () => {
  const el = document.body.appendChild(document.createElement('div'));
  const child = el.appendChild(document.createElement('div'));
  const report = vi.fn();
  const { stop } = watchComputedStyle(el, report);
  const frame = () => new Promise((resolve) => requestAnimationFrame(resolve));
  try {
    child.className = 'rtl';
    child.classList.add('editor');
    await deliver();
    expect(report).not.toHaveBeenCalled();
    await frame();
    expect(report).toHaveBeenCalledTimes(1);
    child.style.transform = 'scale(2)';
    child.setAttribute('aria-valuenow', '12');
    child.setAttribute('data-windease-overflow', '');
    await deliver();
    await frame();
    expect(report).toHaveBeenCalledTimes(1);
  } finally {
    stop();
  }
});

it('delivers a pending style input in a retained shadow tree', async () => {
  const [kept, dropped] = [shadowTree(), shadowTree()];
  const child = kept.appendChild(document.createElement('div'));
  const report = vi.fn();
  watch = watchStyleInputs(document, report);
  watch.follow([kept, dropped]);
  child.className = 'hidden';
  watch.follow([kept]);
  await deliver();
  expect(report).toHaveBeenCalledTimes(1);
});

it('invalidates computed styles and stylesheet readers after fragment navigation', () => {
  const computed = vi.fn();
  const stylesheet = vi.fn();
  const { stop } = watchComputedStyle(document.body, computed);
  watch = watchStylesheets(document, stylesheet);
  try {
    window.dispatchEvent(new HashChangeEvent('hashchange'));
    expect(computed).toHaveBeenCalledOnce();
    expect(stylesheet).toHaveBeenCalledOnce();
  } finally {
    stop();
  }
});

it('reports stylesheet media changes and releases the listeners', () => {
  const query = '(prefers-color-scheme: dark)';
  const condition = new EventTarget();
  const match = vi.fn(() => condition);
  vi.stubGlobal('matchMedia', match);
  const style = document.head.appendChild(document.createElement('style'));
  style.textContent = `@media ${query} { .pane { visibility: hidden } }`;
  const stylesheet = vi.fn();
  const computed = vi.fn();
  watch = watchStylesheets(document, stylesheet);
  const { stop } = watchComputedStyle(document.body, computed);
  try {
    expect(match).toHaveBeenCalledWith(query);
    condition.dispatchEvent(new Event('change'));
    expect(stylesheet).toHaveBeenCalledOnce();
    expect(computed).toHaveBeenCalledOnce();
    watch.stop();
    stop();
    condition.dispatchEvent(new Event('change'));
    expect(stylesheet).toHaveBeenCalledOnce();
    expect(computed).toHaveBeenCalledOnce();
  } finally {
    stop();
    vi.unstubAllGlobals();
  }
});

it('subscribes to media in a stylesheet drained by a synchronous resize', () => {
  const condition = new EventTarget();
  vi.stubGlobal(
    'matchMedia',
    vi.fn(() => condition),
  );
  const report = vi.fn();
  watch = watchStyleInputs(document, report);
  try {
    const style = document.createElement('style');
    style.textContent = '@media (prefers-color-scheme: dark) { .pane { visibility: hidden } }';
    document.head.append(style);
    window.dispatchEvent(new Event('resize'));
    expect(report).toHaveBeenCalledOnce();
    condition.dispatchEvent(new Event('change'));
    expect(report).toHaveBeenCalledTimes(2);
  } finally {
    watch.stop();
    vi.unstubAllGlobals();
  }
});

it('reports marker attribute edits as topology changes in both delivery paths', async () => {
  const marker = document.body.appendChild(document.createElement('div'));
  const report = vi.fn();
  watch = watchStyleInputs(document, report);

  marker.setAttribute('data-node', 'pane');
  await deliver();
  expect(report).toHaveBeenLastCalledWith(true);

  report.mockClear();
  marker.removeAttribute('data-node');
  window.dispatchEvent(new Event('hashchange'));
  expect(report).toHaveBeenLastCalledWith(true);
});
