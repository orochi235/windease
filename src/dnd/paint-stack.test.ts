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

  it('answers nothing where the environment does no hit testing', () => {
    const { elementOf } = cards();
    Object.assign(document, { elementsFromPoint: undefined });
    expect(topmostAt([asNodeId('back'), asNodeId('front')], 5, 5, elementOf)).toBeUndefined();
  });
});
