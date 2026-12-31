import { describe, expect, it } from 'vitest';
import { drawnSize, type HeldSizes, leftToFill, regrown, type SizedPane } from './held-sizes.js';

const pane = (
  id: string,
  chosen: number | undefined,
  more: Partial<SizedPane> = {},
): SizedPane => ({
  id,
  sizeless: false,
  chosen,
  ...more,
});
const MAIN = pane('main', undefined, { sizeless: true });

describe('held sizes', () => {
  const held: HeldSizes = new Map([['a', { size: 60, over: 100 }]]);

  it('draws a held size until another is chosen for the pane', () => {
    expect(drawnSize(held, 'a', 100)).toBe(60);
    expect(drawnSize(held, 'a', 80)).toBe(80);
    expect(drawnSize(held, 'b', 50)).toBe(50);
  });

  it('counts what the sized and folded panes leave the fill pane', () => {
    const panes = [MAIN, pane('a', 100), pane('b', 50), pane('c', 90, { extent: 20 })];
    expect(leftToFill(300, panes, held)).toBe(300 - 60 - 50 - 20);
  });

  it('grows held panes back toward their chosen sizes, in order, by the room there is', () => {
    const two: HeldSizes = new Map([
      ['a', { size: 60, over: 100 }],
      ['b', { size: 30, over: 50 }],
    ]);
    const panes = [MAIN, pane('a', 100), pane('b', 50)];
    expect([...regrown(two, panes, 50)]).toEqual([['b', { size: 40, over: 50 }]]);
    expect(regrown(two, panes, 0)).toBe(two);
    expect(regrown(two, panes, -10)).toBe(two);
  });
});
