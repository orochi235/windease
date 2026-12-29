import { expect, it } from 'vitest';
import type { LayoutStrategy } from './layout-types.js';

it('keeps host hook inputs broad when strategy result IDs are narrow', () => {
  type Strategy = LayoutStrategy<void, 'left' | 'right'>;
  const depart: NonNullable<Strategy['depart']> = (id) => {
    // @ts-expect-error the host can supply any child ID
    const slot: 'left' | 'right' = id;
    expect(slot).toBe('notes');
  };
  const rename: NonNullable<Strategy['renameChild']> = ({ from, to, hasChild }) => {
    expect([from, to]).toEqual(['notes', 'draft']);
    expect(hasChild?.('other')).toBe(false);
    return {};
  };
  const accept: NonNullable<Strategy['canAccept']> = (_items, _options, context) =>
    context?.sourceId === 'notes';
  const navigate: NonNullable<Strategy['navigate']> = ({ from }) =>
    from === 'notes' ? 'left' : undefined;
  depart('notes', undefined);
  rename({
    from: 'notes',
    to: 'draft',
    hasChild: () => false,
    items: [],
    state: undefined,
    options: {},
  });
  expect(accept([], {}, { sourceId: 'notes' })).toBe(true);
  expect(navigate({ from: 'notes', direction: 'left', items: [], options: {} })).toBe('left');
});
