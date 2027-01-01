import { describe, expect, it } from 'vitest';
import { stripStrategy } from './layout/strip/index.js';
import type {
  AnyLayoutStrategy,
  LayoutItem,
  LayoutStrategy,
  LayoutStrategyHooks,
  StrategyRegistry,
  StrategyRegistryEntry,
} from './layout-types.js';

interface Ratios {
  ratios: number[];
}

const ratioStrategy: LayoutStrategy<Ratios> = {
  name: 'ratio',
  initialState: (items: LayoutItem[]) => ({ ratios: items.map(() => 1 / items.length) }),
  layout: ({ items, state }) => ({
    placements: new Map(
      items.map((item, i) => [
        item.id,
        { x: 0, y: 0, z: 0, w: (state.ratios[i] ?? 0) * 100, h: 10 },
      ]),
    ),
    affordances: [],
  }),
};

describe('LayoutStrategy state', () => {
  it('requires initialState exactly when the state excludes undefined', () => {
    const layout = () => ({ placements: new Map(), affordances: [] });
    // @ts-expect-error state `Ratios` has to be seeded
    const unseeded: LayoutStrategy<Ratios> = { name: 'unseeded', layout };
    // @ts-expect-error `null` is not what a host passes before the first write
    const nullable: LayoutStrategy<Ratios | null> = { name: 'nullable', layout };
    const stateless: LayoutStrategy = { name: 'stateless', layout };
    const optional: LayoutStrategy<Ratios | undefined> = { name: 'optional', layout };
    const unknown: AnyLayoutStrategy = ratioStrategy;
    expect([unseeded, nullable, stateless, optional, unknown]).toHaveLength(5);
  });

  it('requires a seed at registration when layout needs state', () => {
    const unseeded: LayoutStrategyHooks<Ratios> = {
      name: 'unseeded',
      layout: ratioStrategy.layout,
    };
    // @ts-expect-error a concrete state cannot be used on first layout without a seed
    const rejected: StrategyRegistry = new Map([['unseeded', unseeded]]);

    const optional: LayoutStrategy<Ratios | undefined> = {
      name: 'optional',
      layout: (input) =>
        input.state
          ? ratioStrategy.layout({ ...input, state: input.state })
          : { placements: new Map(), affordances: [] },
    };
    const unknown: LayoutStrategy<unknown> = {
      name: 'unknown',
      layout: () => ({ placements: new Map(), affordances: [] }),
    };
    const registered: StrategyRegistry = new Map<string, StrategyRegistryEntry>([
      ['strip', stripStrategy],
      ['ratio', ratioStrategy],
      ['optional', optional],
      ['unknown', unknown],
    ]);
    expect(rejected.size).toBe(1);
    expect(registered.size).toBe(4);
  });

  it('requires a seed when a hook needs state even if layout ignores it', () => {
    const layout = () => ({ placements: new Map(), affordances: [] });
    const command = {
      name: 'command',
      layout,
      command(state: Ratios) {
        return { ratios: state.ratios.slice(1) };
      },
    };
    const reduce = {
      name: 'reduce',
      layout,
      reduce(state: Ratios) {
        return { ratios: state.ratios.slice(1) };
      },
    };
    // @ts-expect-error command receives the unseeded state
    const commandEntry: StrategyRegistryEntry = command;
    // @ts-expect-error reduce receives the unseeded state
    const reduceEntry: StrategyRegistryEntry = reduce;
    expect([commandEntry, reduceEntry]).toHaveLength(2);
  });

  it('requires state-aware handling in optional-state hooks', () => {
    const base = { name: 'unseeded', layout: () => ({ placements: new Map(), affordances: [] }) };
    const dispatchAffordance = {
      ...base,
      dispatchAffordance(_input: { state: Ratios }) {
        return undefined;
      },
    };
    const canAccept = {
      ...base,
      canAccept(_items: LayoutItem[], _options: object, _input: { state: Ratios }) {
        return true;
      },
    };
    const navigate = {
      ...base,
      navigate(_input: { state: Ratios }) {
        return null;
      },
    };
    const cellAt = {
      ...base,
      cellAt(_input: { state: Ratios }) {
        return null;
      },
    };
    // @ts-expect-error dispatchAffordance can receive undefined state
    const dispatchEntry: StrategyRegistryEntry = dispatchAffordance;
    // @ts-expect-error canAccept can receive undefined state
    const acceptEntry: StrategyRegistryEntry = canAccept;
    // @ts-expect-error navigate can receive undefined state
    const navigateEntry: StrategyRegistryEntry = navigate;
    // @ts-expect-error cellAt can receive undefined state
    const cellEntry: StrategyRegistryEntry = cellAt;
    expect([dispatchEntry, acceptEntry, navigateEntry, cellEntry]).toHaveLength(4);
  });

  it('requires strategy hooks to accept each input their callers can supply', () => {
    const layout = () => ({ placements: new Map(), affordances: [] });
    const optional: LayoutStrategy<Ratios | undefined> = {
      name: 'optional',
      layout,
      // @ts-expect-error command must accept uninitialized state
      command: (state: Ratios) => state,
    };
    // @ts-expect-error concrete state cannot be exposed as unknown input
    const erased: LayoutStrategy<unknown> = ratioStrategy;
    const seeded: LayoutStrategy<Ratios> = {
      ...ratioStrategy,
      // @ts-expect-error depart must accept arbitrary child IDs
      depart: (_id: 'first' | 'second', state) => state,
      // @ts-expect-error callers can omit the acceptance context
      canAccept: (_items, _options, { sourceId }: { sourceId?: string }) => !!sourceId,
    };
    const requiredContext = {
      ...ratioStrategy,
      canAccept: (_items: LayoutItem[], _options: object, { sourceId }: { sourceId?: string }) =>
        !!sourceId,
    };
    // @ts-expect-error a seed does not make the acceptance context mandatory
    const entry: StrategyRegistryEntry = requiredContext;
    expect([optional, erased, seeded, entry]).toHaveLength(4);
  });

  it('allows a seeded rename hook to reset concrete state', () => {
    const strategy: LayoutStrategy<Ratios> = {
      ...ratioStrategy,
      renameChild: () => ({ state: undefined }),
    };
    expect(strategy.renameChild).toBeDefined();
  });

  it('feeds its own initialState straight into layout without narrowing', () => {
    const items: LayoutItem[] = [{ id: 'a' }, { id: 'b' }];
    const state = ratioStrategy.initialState(items);
    const result = ratioStrategy.layout({
      items,
      container: { w: 100, h: 10 },
      state,
      options: {},
    });
    expect(result.placements.get('a')?.w).toBe(50);
  });
});

it('keeps store-managed pins out of strategy placement patches', () => {
  const generic: Record<string, unknown> = { page: 1 };
  const valid: NonNullable<LayoutStrategy['renameChild']> = () => ({ placement: generic });
  const invalid: NonNullable<LayoutStrategy['renameChild']> = () => ({
    // @ts-expect-error the store carries any pin separately
    placement: { pinned: true },
  });
  expect([valid, invalid]).toHaveLength(2);
});

it('accepts stateless hooks that return no state and rejects accidental results', () => {
  const legal: LayoutStrategy<void> = {
    ...stripStrategy,
    command() {},
    reduce() {},
  };
  // @ts-expect-error a stateless command cannot produce a new value
  const command: LayoutStrategy<void>['command'] = () => true;
  // @ts-expect-error a stateless reducer cannot produce a new value
  const reduce: LayoutStrategy['reduce'] = () => 1;
  expect([legal.command, command, reduce]).toHaveLength(3);
});
