import { expect, it } from 'vitest';
import { physicalEdges } from './logical.js';

const HORIZONTAL = { direction: 'ltr', writingMode: 'horizontal-tb' };

it.each([
  [HORIZONTAL, 'marginLeft', 'marginTop'],
  [{ ...HORIZONTAL, direction: 'rtl' }, 'marginRight', 'marginTop'],
  [{ direction: 'ltr', writingMode: 'vertical-rl' }, 'marginTop', 'marginRight'],
  [{ direction: 'rtl', writingMode: 'vertical-lr' }, 'marginBottom', 'marginLeft'],
  [{ direction: 'ltr', writingMode: 'sideways-lr' }, 'marginBottom', 'marginLeft'],
])('resolves logical starts under %o', (axes, inline, block) => {
  expect(physicalEdges({ marginInlineStart: 3, marginBlockStart: '1em' }, axes)).toEqual({
    [inline]: 3,
    [block]: '1em',
  });
});

it('folds shorthands and longhands in the order they are written', () => {
  expect(
    physicalEdges(
      { insetInline: '1px calc(2px + 3px)', inset: '4px 6px', insetBlockEnd: 9, color: 'red' },
      HORIZONTAL,
    ),
  ).toEqual({ top: '4px', right: '6px', bottom: 9, left: '6px', color: 'red' });
});
