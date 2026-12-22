import { afterEach, expect, it, vi } from 'vitest';
import { type StylesheetWatch, watchStylesheets } from './stylesheet-watch.js';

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
