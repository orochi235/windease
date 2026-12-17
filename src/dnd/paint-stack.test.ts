// @vitest-environment jsdom

import { describe, expect, it } from 'vitest';
import { asNodeId } from '../index.js';
import { topmostAt } from './paint-stack.js';

function cards() {
  const back = document.createElement('div');
  const front = document.createElement('div');
  const title = document.createElement('span');
  front.append(title);
  document.body.append(back, front);
  const els = new Map([
    [asNodeId('back'), back],
    [asNodeId('front'), front],
  ]);
  return { back, front, title, elementOf: (id: string) => els.get(asNodeId(id)) ?? null };
}

describe('topmostAt', () => {
  it('picks the target holding the topmost hit, whichever registered first', () => {
    const { back, title, elementOf } = cards();
    Object.assign(document, { elementsFromPoint: () => [title, back, document.body] });
    expect(topmostAt([asNodeId('back'), asNodeId('front')], 5, 5, elementOf)).toBe('front');
  });

  it('keeps the first candidate when two targets share one painted element', () => {
    const { front, title } = cards();
    Object.assign(document, { elementsFromPoint: () => [title, front] });
    const candidates = [asNodeId('first'), asNodeId('second')];
    expect(topmostAt(candidates, 5, 5, () => front)).toBe('first');
  });

  it.each(['open', 'closed'] as const)(
    'descends into a %s shadow host before testing the target behind it',
    (mode) => {
      const back = document.createElement('div');
      const host = document.createElement('div');
      const root = host.attachShadow({ mode });
      const front = document.createElement('div');
      root.append(front);
      document.body.append(back, host);
      Object.assign(document, { elementsFromPoint: () => [host, back] });
      Object.assign(root, { elementsFromPoint: () => [front, host, back] });
      const owners = new Map([
        [asNodeId('back'), back],
        [asNodeId('front'), front],
      ]);

      expect(topmostAt([...owners.keys()], 4, 6, (id) => owners.get(id) ?? null)).toBe('front');
      host.remove();
      back.remove();
    },
  );

  it('answers nothing where the environment does no hit testing', () => {
    const { elementOf } = cards();
    Object.assign(document, { elementsFromPoint: undefined });
    expect(topmostAt([asNodeId('back'), asNodeId('front')], 5, 5, elementOf)).toBeUndefined();
  });
});
