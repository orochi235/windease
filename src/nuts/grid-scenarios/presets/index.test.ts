import { describe, expect, it } from 'vitest';
import { gridStrategy } from '../../../layout/grid/index.js';
import { type Preset, presetTree } from '../../preset.js';
import { PRESETS, presetGridScenarios } from './index.js';

function launchpad() {
  const preset = structuredClone(PRESETS.find(({ id }) => id === 'launchpad-overflow')!);
  const page = preset.mechanics.children!.find(({ id }) => id === 'lp-page')!;
  return { preset, page };
}

const scenarioOf = (preset: Preset) =>
  presetGridScenarios([preset]).find(({ id }) => id.endsWith('/lp-page'))!;

describe('grid preset extraction', () => {
  it('uses the saved selected page and defaults to the first one', () => {
    const { preset, page } = launchpad();
    expect(scenarioOf(preset).items).toHaveLength(35);
    page.state = { page: 1 };
    const ids = Array.from({ length: 5 }, (_, i) => `lp-app-${36 + i}`);
    expect(scenarioOf(preset).items.map(({ id }) => id)).toEqual(ids);
    page.state = { page: 5 };
    expect(scenarioOf(preset).items.map(({ id }) => id)).toEqual(ids);
  });

  it('keeps an unplaced icon in the page scenario so invariants can see it', () => {
    const { preset, page } = launchpad();
    const inner = page.config!.inner as Record<string, unknown>;
    delete inner.cell;
    preset.data!.children!['lp-page']![0]!.hints = { minSize: { w: 0, h: 10_000 } };
    const scenario = scenarioOf(preset);
    expect(scenario.items.map(({ id }) => id)).toEqual(['lp-app-1']);
    expect(gridStrategy.layout({ ...scenario, state: undefined }).unplaced).toEqual(['lp-app-1']);
  });

  it('keeps an empty assigned page the pager shows', () => {
    const { preset, page } = launchpad();
    page.config = { ...page.config, mode: 'assigned', pages: 3 };
    page.state = { page: 2 };
    expect(scenarioOf(preset).items).toEqual([]);
    page.state = { page: 0 };
    expect(scenarioOf(preset).items).toHaveLength(40);
  });

  it('measures a grid tab at the body its stack gives it', () => {
    const preset: Preset = {
      id: 'tabs',
      source: 'a tabbed settings window',
      stress: 'a grid below a stack',
      description: 'A settings window whose open tab is a grid of tiles.',
      viewport: { w: 400, h: 300 },
      mechanics: {
        id: 'window',
        strategy: 'stack',
        config: { headerSize: 30 },
        children: [{ id: 'tab', strategy: 'grid', children: [{ id: 'wifi' }] }],
      },
    };
    const [scenario] = presetGridScenarios([preset]);
    expect(scenario).toMatchObject({ id: 'tabs/tab', container: { w: 400, h: 270 } });
  });

  it('spreads spare Launchpad height between occupied rows and at both edges', () => {
    const { preset } = launchpad();
    const input = scenarioOf(preset);
    const layout = gridStrategy.layout({ ...input, state: undefined });
    const first = layout.placements.get('lp-app-1')!;
    const second = layout.placements.get('lp-app-8')!;
    const last = layout.placements.get('lp-app-35')!;
    expect(first.y).toBeGreaterThan(24);
    expect(second.y - first.y - first.h).toBeGreaterThan(16);
    expect(input.container.h - last.y - last.h).toBeCloseTo(first.y);
  });
});

it('dresses periodic-table singleton categories and runs alike', () => {
  const table = presetTree(PRESETS.find(({ id }) => id === 'periodic-table')!);
  const main = table.children!.find(({ id }) => id === 'main-table')!;
  for (const [symbol, category] of [
    ['Li', 'alkali'],
    ['C', 'nonmetal'],
    ['Cl', 'halogen'],
    ['He', 'noble'],
    ['Sc', 'transition'],
  ]) {
    expect(main.children!.find(({ id }) => id === `el-${symbol}`)?.meta?.className).toBe(
      `pt-${category}`,
    );
  }
});
