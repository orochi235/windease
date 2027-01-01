import { describe, expect, expectTypeOf, it, vi } from 'vitest';
import type { LayoutStrategy } from '../layout-types.js';
import { asNodeId, type NodeId } from '../node.js';
import {
  ALL_NUTS_PRESETS,
  GRID_PRESETS,
  GRID_STRATEGIES,
  OVERLAP_PRESETS,
  OVERLAP_STRATEGIES,
  PACK_PRESETS,
  type Preset,
  presetGridScenarios,
  presetNodes,
  presetToStore,
  STRIP_PRESETS,
  TREE_PRESETS,
  TREE_STRATEGIES,
} from './index.js';
import { malformedRects, outOfBounds, prng, runScenario } from './invariants.js';

describe('windease/nuts', () => {
  it('carries every corpus', () => {
    for (const corpus of [
      GRID_PRESETS,
      STRIP_PRESETS,
      OVERLAP_PRESETS,
      PACK_PRESETS,
      TREE_PRESETS,
    ]) {
      expect(corpus.length).toBeGreaterThan(0);
    }
    const sum =
      GRID_PRESETS.length +
      STRIP_PRESETS.length +
      OVERLAP_PRESETS.length +
      PACK_PRESETS.length +
      TREE_PRESETS.length;
    expect(ALL_NUTS_PRESETS.length).toBe(sum);
  });

  it('flattens nested grids at the size reserved by their parent', () => {
    const nested = presetGridScenarios().find(
      (scenario) => scenario.id === 'win10-start-6/productivity',
    );
    expect(nested?.container).toEqual({ w: 356, h: 536 });
  });

  it('passes explicit null strategy state through without initializing it', () => {
    const initialState = vi.fn(() => 'selected');
    const layout = vi.fn(() => ({ placements: new Map(), affordances: [] }));
    runScenario(
      { name: 'selection', configSpec: {}, initialState, layout },
      { items: [], container: { w: 100, h: 100 }, options: {}, state: null },
    );
    expect(initialState).not.toHaveBeenCalled();
    expect(layout).toHaveBeenCalledWith(expect.objectContaining({ state: null }));
  });

  it('hands the strategy the pointer, preview and hidden children of a layout input', () => {
    const layout = vi.fn(() => ({ placements: new Map(), affordances: [] }));
    const input = {
      items: [{ id: 'a' }],
      hidden: [{ id: 'b', before: 1 }],
      container: { w: 100, h: 100 },
      options: { gain: 2 },
      state: undefined,
      pointer: { x: 10, y: 20 },
      preview: { reorder: false, insertId: 'c', insertIndex: 0, cursor: { x: 10, y: 20 } },
    };
    runScenario({ name: 'recorder', layout }, input);
    expect(layout).toHaveBeenCalledWith(input);
  });

  it('reports a turned placement whose drawn box is malformed', () => {
    const slot = { x: 0, y: 0, z: 0, w: 12, h: 10 };
    const placements = new Map([
      ['sound', { ...slot, turn: { deg: 90, w: 10, h: 12 } }],
      ['negative', { ...slot, turn: { deg: 90, w: -4, h: 10 } }],
      ['unsized', { ...slot, turn: { deg: 90, w: 10, h: Number.NaN } }],
      ['unangled', { ...slot, turn: { deg: Number.NaN, w: 10, h: 12 } }],
    ]);
    expect(malformedRects(placements)).toEqual(['negative', 'unsized', 'unangled']);
  });

  it('keeps generated values within range for negative seeds', () => {
    const first = prng(-1);
    const second = prng(-1);
    for (let sample = 0; sample < 20; sample++) {
      const value = first(1, 4);
      expect(value).toBeGreaterThanOrEqual(1);
      expect(value).toBeLessThanOrEqual(4);
      expect(value).toBe(second(1, 4));
    }
  });

  it('gives every preset a unique id across the corpora', () => {
    const seen = new Map<string, Preset>();
    for (const preset of ALL_NUTS_PRESETS) {
      expect(seen.has(preset.id), `duplicate preset id ${preset.id}`).toBe(false);
      seen.set(preset.id, preset);
    }
  });

  it('builds a store from every preset the entry point ships', () => {
    for (const preset of ALL_NUTS_PRESETS) {
      expect(() => presetToStore(preset), preset.id).not.toThrow();
    }
  });

  it('registers every strategy a grid, overlap or tree preset names in that corpus’s registry', () => {
    for (const [corpus, registry] of [
      [GRID_PRESETS, GRID_STRATEGIES],
      [OVERLAP_PRESETS, OVERLAP_STRATEGIES],
      [TREE_PRESETS, TREE_STRATEGIES],
    ] as const) {
      for (const preset of corpus) {
        for (const { node } of presetNodes(preset)) {
          if (node.strategy)
            expect(registry, `${preset.id}/${node.id}`).toHaveProperty([node.strategy]);
        }
      }
    }
  });

  it('describes every preset for a reader who has not seen the product', () => {
    for (const preset of ALL_NUTS_PRESETS) {
      expect(preset.source.length, preset.id).toBeGreaterThan(0);
      expect(preset.stress.length, preset.id).toBeGreaterThan(0);
      expect(preset.description.length, preset.id).toBeGreaterThan(0);
    }
  });
});

it('preserves typed scenario affordance metadata', () => {
  const strategy: LayoutStrategy<void, string, { axis: 'x' | 'y' }> = {
    name: 'typed handles',
    layout: () => ({
      placements: new Map(),
      affordances: [
        {
          id: 'axis',
          kind: 'resize-x',
          rect: { x: 0, y: 0, z: 0, w: 1, h: 1 },
          meta: { axis: 'x' },
        },
      ],
    }),
  };
  const result = runScenario(strategy, { items: [], container: { w: 1, h: 1 }, options: {} });
  const axis = result.affordances[0]?.meta?.axis;
  expectTypeOf<typeof axis>().toEqualTypeOf<'x' | 'y' | undefined>();
  expect(result.affordances[0]?.meta?.axis).toBe('x');
});

it('keeps the id type of the strategy it runs', () => {
  const id = asNodeId('pane');
  const strategy: LayoutStrategy<void, NodeId> = {
    name: 'typed ids',
    layout: ({ container }) => ({
      placements: new Map([[id, { x: 0, y: 0, z: 0, ...container }]]),
      affordances: [],
    }),
  };
  const container = { w: 1, h: 1 };
  const { placements } = runScenario(strategy, { items: [], container, options: {} });
  expectTypeOf(placements.keys().next().value).toEqualTypeOf<NodeId | undefined>();
  expectTypeOf(malformedRects(placements)).toEqualTypeOf<NodeId[]>();
  expectTypeOf(outOfBounds(placements, container)).toEqualTypeOf<NodeId[]>();
  expect([...placements.keys()]).toEqual([id]);
});
