import { runInNewContext } from 'node:vm';
import { describe, expect, it } from 'vitest';
import type { AnyLayoutStrategy, LayoutStrategy } from '../layout-types.js';
import { columnStrategy } from './column.js';
import {
  type ConfigConflict,
  type ConfigSpec,
  checkStrategyConfig,
  ListSpec,
  listOf,
  oneOrList,
  requiredField,
} from './config-check.js';
import { desktopStrategy } from './desktop/index.js';
import { floatingStrategy } from './floating.js';
import { gridStrategy } from './grid/index.js';
import { compositeSpec } from './inner-config.js';
import { justifiedStrategy } from './justified.js';
import { pageStrategy } from './page.js';
import { tilt, warp } from './warp.js';

const SPEC: ConfigSpec = {
  axis: ['x', 'y'],
  gap: 'number',
  fill: 'boolean',
  label: 'string',
  cell: 'object',
};

describe('checkStrategyConfig', () => {
  it('uses a class instance as the active inner options of a composite', () => {
    class ColumnOptions {
      get cols() {
        return 2;
      }
    }
    const strategy = desktopStrategy(columnStrategy);
    const check = (config: unknown) =>
      checkStrategyConfig(strategy.name, config, strategy.configSpec!, strategy.configConflicts);
    expect(check({ cols: 3, columnWidth: 100, inner: new ColumnOptions() })).toEqual([
      "desktop(column): config 'columnWidth' is ignored when 'inner' is set",
      "desktop(column): config 'cols' is ignored when 'inner' is set",
    ]);
    expect(check({ inner: Object.assign(new ColumnOptions(), { columnWidth: 100 }) })).toEqual([
      "desktop(column): config 'inner.cols' and 'inner.columnWidth' are mutually exclusive — set one",
    ]);
  });

  it('validates readable getters declared by the nested spec', () => {
    class InvalidColumns {
      get cols() {
        return 0;
      }
    }
    const strategy = desktopStrategy(columnStrategy);
    expect(
      checkStrategyConfig(strategy.name, { inner: new InvalidColumns() }, strategy.configSpec!),
    ).toEqual(["desktop(column): config 'inner.cols' is 0, expected a finite number at least 1"]);
  });

  it('reports the outer desktop controls conflict even with a nested options bag', () => {
    const strategy = desktopStrategy(desktopStrategy());
    const validate = (inner?: object) =>
      checkStrategyConfig(
        strategy.name,
        { controls: ['zoom'], minimizable: true, inner },
        strategy.configSpec!,
        strategy.configConflicts,
      );
    const warning = "desktop(desktop): config 'minimizable' is ignored when 'controls' is set";
    expect(validate()).toEqual([warning]);
    expect(validate({})).toEqual([warning]);
  });

  it('resolves forwarded conflict keys inside the active inner bag', () => {
    const column = {
      ...columnStrategy,
      configSpec: { ...columnStrategy.configSpec, 'inner.cols': 'number' } satisfies ConfigSpec,
    };
    const desktop = desktopStrategy(column);
    const config = { inner: { cols: 2, columnWidth: 80 } };
    expect(
      checkStrategyConfig(desktop.name, config, desktop.configSpec!, desktop.configConflicts),
    ).toContainEqual(expect.stringMatching(/inner.cols.*inner.columnWidth.*mutually exclusive/));
  });

  it('validates the innermost column after two flat desktop wrappers', () => {
    const desktop = desktopStrategy(desktopStrategy(columnStrategy));
    expect(
      checkStrategyConfig(
        desktop.name,
        { overflowMode: 'clip' },
        desktop.configSpec!,
        desktop.configConflicts,
      ),
    ).toContainEqual(expect.stringMatching(/^column: config 'overflowMode'/));
  });

  it('diagnoses a shorthand ignored by a control list with a misspelled entry', () => {
    const desktop = desktopStrategy(columnStrategy);
    expect(
      checkStrategyConfig(
        desktop.name,
        { controls: ['close', 'minimise'], minimizable: true },
        desktop.configSpec!,
        desktop.configConflicts,
      ),
    ).toEqual(
      expect.arrayContaining([
        expect.stringMatching(/minimise/),
        expect.stringMatching(/minimizable.*ignored/),
      ]),
    );
  });

  it('checks shared flat options against both desktop and column', () => {
    const strategy = desktopStrategy(columnStrategy);
    const check = (config: unknown) =>
      checkStrategyConfig(strategy.name, config, strategy.configSpec!, strategy.configConflicts);

    expect(check({ overflowMode: 'clip' })).toEqual([
      `column: config 'overflowMode' is "clip", expected 'scroll' | 'unplaced'`,
    ]);
    expect(check({ overflowMode: 'unplaced' })).toEqual([
      `desktop(column): config 'overflowMode' is "unplaced", expected 'clip' | 'scroll'`,
    ]);
    expect(check({ overflowMode: 'scroll' })).toEqual([]);
    expect(check({ overflowMode: 'clip', inner: { overflowMode: 'unplaced' } })).toEqual([]);
  });

  it('checks flat conflicts only in the bag each wrapper actually forwards', () => {
    const inner = {
      ...gridStrategy,
      configSpec: { inset: 'number', handleSize: 'number' } satisfies ConfigSpec,
      configConflicts: [
        { kind: 'exclusive', keys: ['inset', 'handleSize'] },
      ] satisfies ConfigConflict[],
    };
    const wrapper = floatingStrategy(inner);
    const check = (strategy: typeof wrapper, config: unknown) =>
      checkStrategyConfig(strategy.name, config, strategy.configSpec!, strategy.configConflicts);
    expect(check(wrapper, { inset: 12, handleSize: 24 })).toHaveLength(1);
    expect(check(wrapper, { inset: 12, handleSize: 24, inner: {} })).toEqual([]);
    const paged = pageStrategy(wrapper);
    const checkPage = (config: unknown) =>
      checkStrategyConfig(paged.name, config, paged.configSpec!, paged.configConflicts);
    expect(checkPage({ inner: { inset: 12, handleSize: 24, inner: {} } })).toEqual([]);
    expect(checkPage({ inner: { inset: 12, handleSize: 24 } })).toHaveLength(1);
  });

  it('preserves shared flat validation through a second wrapper', () => {
    const strategy = floatingStrategy(desktopStrategy(columnStrategy));
    expect(
      checkStrategyConfig(
        strategy.name,
        { overflowMode: 'clip' },
        strategy.configSpec!,
        strategy.configConflicts,
      ),
    ).toContainEqual(expect.stringMatching(/^column: config 'overflowMode'/));
  });

  it('resolves a flat inner conflict by the spec of the strategy that declared it', () => {
    const icons = {
      ...gridStrategy,
      name: 'icons',
      configSpec: {
        overflowMode: ['scroll', 'unplaced'],
        countLimit: 'number',
        minimizable: 'number',
        controls: 'boolean',
      } satisfies ConfigSpec,
      configConflicts: [
        { kind: 'exclusive', keys: ['overflowMode', 'countLimit'] },
        { kind: 'ignored', key: 'minimizable', when: ['controls'] },
      ] satisfies ConfigConflict[],
    };
    const conflicts = (
      strategy: {
        name: string;
        configSpec?: ConfigSpec;
        configConflicts?: readonly ConfigConflict[];
      },
      config: unknown,
    ) =>
      checkStrategyConfig(
        strategy.name,
        config,
        strategy.configSpec!,
        strategy.configConflicts,
      ).filter((problem) => /exclusive|ignored/.test(problem));
    const desk = desktopStrategy(icons);
    const clash = expect.stringMatching(/'overflowMode' and 'countLimit' are mutually exclusive/);
    const ignored = expect.stringMatching(/'minimizable' is ignored when 'controls' is set/);

    for (const strategy of [desk, floatingStrategy(desk), desktopStrategy(desk)]) {
      expect(conflicts(strategy, { overflowMode: 'unplaced', countLimit: 3 })).toEqual([clash]);
      // 'clip' is the desktop's alone, so the icon layer never sees a clash.
      expect(conflicts(strategy, { overflowMode: 'clip', countLimit: 3 })).toEqual([]);
      expect(conflicts(strategy, { minimizable: 2, controls: true })).toEqual([ignored]);
      expect(conflicts(strategy, { minimizable: true, controls: ['zoom'] })).toEqual([ignored]);
      expect(conflicts(strategy, { minimizable: 2, controls: ['zoom'] })).toEqual([]);
    }
    const wrapped = floatingStrategy(desk);
    const nested = { overflowMode: 'unplaced', countLimit: 3 };
    expect(conflicts(wrapped, { inner: nested })).toEqual([
      expect.stringMatching(/'inner.overflowMode' and 'inner.countLimit' are mutually exclusive/),
    ]);
    expect(conflicts(wrapped, { inner: { minimizable: true, controls: ['zoom'] } })).toHaveLength(
      1,
    );
    expect(conflicts(wrapped, { inner: { minimizable: 2, controls: true } })).toHaveLength(1);
  });

  it('keeps desktop overflow active even when the inner float wrapper ignores it', () => {
    const strategy = desktopStrategy(floatingStrategy(gridStrategy));
    expect(
      checkStrategyConfig(
        strategy.name,
        { overflowMode: 'clip', inner: {} },
        strategy.configSpec!,
        strategy.configConflicts,
      ),
    ).toEqual([]);
  });

  it('reports orientation ignored by a fixed grid cell width', () => {
    const check = (cell: { w?: number; h?: number }) =>
      checkStrategyConfig(
        gridStrategy.name,
        { orientation: 'tall', cell },
        gridStrategy.configSpec!,
        gridStrategy.configConflicts,
      );

    expect(check({ w: 100 })).toEqual([
      "grid: config 'orientation' is ignored when 'cell.w' is set",
    ]);
    expect(check({ h: 100 })).toEqual([]);
  });

  it('diagnoses a misspelled justified pocket dimension', () => {
    expect(
      checkStrategyConfig(
        'justified',
        { pocket: { w: 40, height: 40 } },
        justifiedStrategy.configSpec!,
      ),
    ).toContainEqual(expect.stringMatching(/unknown config key 'pocket.height'/));
  });

  it('reports ignored flat keys when an inner wrapper also declares inner', () => {
    const strategy = floatingStrategy(pageStrategy(gridStrategy));
    expect(
      checkStrategyConfig(
        strategy.name,
        { pages: 4, inner: { pages: 2 } },
        strategy.configSpec!,
        strategy.configConflicts,
      ),
    ).toEqual(["floating(page(grid)): config 'pages' is ignored when 'inner' is set"]);
  });

  it('reports a flat controls conflict only once for a nested desktop', () => {
    const strategy = desktopStrategy(desktopStrategy());
    const issues = checkStrategyConfig(
      strategy.name,
      { controls: ['zoom'], minimizable: true },
      strategy.configSpec!,
      strategy.configConflicts,
    );
    expect(
      issues.filter((issue) => issue.includes("'minimizable' is ignored when 'controls'")),
    ).toHaveLength(1);
  });

  it('counts distinct active keys in an exclusive group', () => {
    const conflicts: ConfigConflict[] = [{ kind: 'exclusive', keys: ['gap', 'fill', 'gap'] }];
    expect(checkStrategyConfig('layout', { gap: 4 }, SPEC, conflicts)).toEqual([]);
    expect(checkStrategyConfig('layout', { gap: 4, fill: true }, SPEC, conflicts)).toEqual([
      "layout: config 'gap' and 'fill' are mutually exclusive — set one",
    ]);
  });

  it('checks nested conflicts and keeps flat keys active when inner is malformed', () => {
    const strategy = compositeSpec(
      {},
      {
        name: 'test-inner',
        configSpec: { cols: 'number', columnWidth: 'number' },
        configConflicts: [{ kind: 'exclusive', keys: ['cols', 'columnWidth'] }],
      },
    );
    const check = (config: unknown) =>
      checkStrategyConfig('wrapper', config, strategy.configSpec, strategy.configConflicts);
    expect(check({ inner: { cols: 3, columnWidth: 30 } })[0]).toContain(
      "'inner.cols' and 'inner.columnWidth' are mutually exclusive",
    );
    expect(check({ cols: 3, inner: null })).toEqual([
      "wrapper: config 'inner' is null, expected an object",
    ]);
  });

  it('skips flat conflicts when all of their keys are ignored in favor of nested config', () => {
    const strategy = compositeSpec(
      {},
      {
        name: 'test-inner',
        configSpec: { cols: 'number', columnWidth: 'number' },
        configConflicts: [{ kind: 'exclusive', keys: ['cols', 'columnWidth'] }],
      },
    );
    const problems = checkStrategyConfig(
      'desktop',
      { cols: 3, columnWidth: 30, inner: { cols: 2 } },
      strategy.configSpec,
      strategy.configConflicts,
    );
    expect(problems).toEqual([
      "desktop: config 'cols' is ignored when 'inner' is set",
      "desktop: config 'columnWidth' is ignored when 'inner' is set",
    ]);
  });

  it('treats inherited JavaScript property names as unknown keys', () => {
    expect(checkStrategyConfig('strip', { constructor: 'custom' }, SPEC)).toEqual([
      "strip: unknown config key 'constructor'",
    ]);
  });

  it('reports invalid bigints and circular values without throwing', () => {
    const cyclic: unknown[] = [];
    cyclic.push(cyclic);
    expect(
      checkStrategyConfig(
        'sample',
        { axis: 1n, modes: cyclic },
        {
          axis: ['x', 'y'],
          modes: listOf(['on']),
        },
      ),
    ).toEqual([
      "sample: config 'axis' is a bigint, expected 'x' | 'y'",
      "sample: config 'modes' holds an array, expected 'on'",
    ]);
  });

  it('says nothing about a config that matches', () => {
    expect(checkStrategyConfig('strip', { axis: 'y', gap: 8, fill: true }, SPEC)).toEqual([]);
  });

  it('accepts an empty config, since every key is optional', () => {
    expect(checkStrategyConfig('strip', {}, SPEC)).toEqual([]);
  });

  it('names an unknown key and the nearest real one', () => {
    const [problem] = checkStrategyConfig('strip', { axl: 'y' }, SPEC);
    expect(problem).toContain('axl');
    expect(problem).toContain('axis');
  });

  it('names an unknown key with no near match without guessing', () => {
    const [problem] = checkStrategyConfig('strip', { wobble: 1 }, SPEC);
    expect(problem).toContain('wobble');
    expect(problem).not.toContain('did you mean');
  });

  it('catches a value outside an enum', () => {
    const [problem] = checkStrategyConfig('strip', { axis: 'z' }, SPEC);
    expect(problem).toContain('axis');
    expect(problem).toContain("'x' | 'y'");
  });

  it('accepts a set that mixes booleans and strings, and names both kinds', () => {
    const spec: ConfigSpec = { drag: [true, false, 'x', 'y'] };
    expect(checkStrategyConfig('desktop', { drag: true }, spec)).toEqual([]);
    expect(checkStrategyConfig('desktop', { drag: 'y' }, spec)).toEqual([]);
    const [problem] = checkStrategyConfig('desktop', { drag: 'xy' }, spec);
    expect(problem).toContain("true | false | 'x' | 'y'");
  });

  it('checks a list key entry by entry, and that it is a list at all', () => {
    const spec: ConfigSpec = { controls: listOf(['close', 'zoom']) };
    expect(checkStrategyConfig('desktop', { controls: [] }, spec)).toEqual([]);
    expect(checkStrategyConfig('desktop', { controls: ['zoom', 'close'] }, spec)).toEqual([]);
    expect(checkStrategyConfig('desktop', { controls: ['zoom', 'shut'] }, spec)).toEqual([
      `desktop: config 'controls' holds "shut", expected 'close' | 'zoom'`,
    ]);
    expect(checkStrategyConfig('desktop', { controls: 'zoom' }, spec)).toEqual([
      "desktop: config 'controls' is a string, expected a list of 'close' | 'zoom'",
    ]);
  });

  it('takes one value or a non-empty list of them where the spec says oneOrList', () => {
    const spec: ConfigSpec = { sort: oneOrList(['height', 'width']) };
    for (const sort of ['height', ['height'], ['height', 'width']]) {
      expect(checkStrategyConfig('shelf', { sort }, spec)).toEqual([]);
    }
    for (const sort of ['depth', [], ['height', 'depth'], 3, { height: 1 }]) {
      const [problem] = checkStrategyConfig('shelf', { sort }, spec);
      expect(problem, JSON.stringify(sort)).toContain("'height' | 'width', or a non-empty array");
    }
  });

  it('reads a oneOrList spec as a value, not as nested keys', () => {
    const spec: ConfigSpec = { sort: oneOrList(['height']) };
    expect(checkStrategyConfig('shelf', { sort: 'height' }, spec)).toEqual([]);
  });

  it('catches a wrong primitive type', () => {
    const [problem] = checkStrategyConfig('strip', { gap: '8' }, SPEC);
    expect(problem).toContain('gap');
    expect(problem).toContain('number');
    expect(problem).toContain('string');
  });

  it('accepts a plain object where the spec says object, and nothing else', () => {
    expect(checkStrategyConfig('grid', { cell: { w: 64 } }, SPEC)).toEqual([]);
    expect(checkStrategyConfig('grid', { cell: 64 }, SPEC)).toEqual([
      "grid: config 'cell' is a number, expected an object",
    ]);
    expect(checkStrategyConfig('grid', { cell: [64, 64] }, SPEC)).toEqual([
      "grid: config 'cell' is an array, expected an object",
    ]);
    expect(checkStrategyConfig('grid', { cell: null }, SPEC)).toEqual([
      "grid: config 'cell' is null, expected an object",
    ]);
  });

  it('catches a number that is not finite', () => {
    for (const gap of [Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY]) {
      const [problem] = checkStrategyConfig('strip', { gap }, SPEC);
      expect(problem).toContain('gap');
      expect(problem).toContain('finite');
    }
  });

  it('treats undefined as absent rather than as a wrong type', () => {
    expect(checkStrategyConfig('strip', { gap: undefined }, SPEC)).toEqual([]);
  });

  it('reports every problem, not just the first', () => {
    expect(checkStrategyConfig('strip', { axl: 1, gap: '8', axis: 'z' }, SPEC)).toHaveLength(3);
  });

  it('is quiet on a null or non-object config', () => {
    expect(checkStrategyConfig('strip', null, SPEC)).toEqual([]);
    expect(checkStrategyConfig('strip', 7, SPEC)).toEqual([]);
  });

  it('accepts the container-level keys no strategy declares', () => {
    const config = { axis: 'y', accepts: { kinds: ['panel'], max: 2 }, drop: { stack: true } };
    expect(checkStrategyConfig('strip', config, SPEC)).toEqual([]);
    expect(checkStrategyConfig('strip', { accepts: false }, SPEC)).toEqual([]);
    expect(checkStrategyConfig('strip', { reorder: true }, SPEC)).toEqual([]);
    expect(checkStrategyConfig('strip', { reorder: 'handle' }, SPEC)).toEqual([]);
  });

  it('suggests a container-level key for a near miss', () => {
    const [problem] = checkStrategyConfig('strip', { accept: false }, SPEC);
    expect(problem).toContain("did you mean 'accepts'");
  });
});

const CONFLICTS: readonly ConfigConflict[] = [
  { kind: 'exclusive', keys: ['gap', 'fill'] },
  { kind: 'ignored', key: 'label', when: ['axis', 'gap'] },
];

describe('checkStrategyConfig — conflicting keys', () => {
  it('says nothing when only one of an exclusive pair is set', () => {
    expect(checkStrategyConfig('strip', { gap: 8 }, SPEC, CONFLICTS)).toEqual([]);
  });

  it('names both members of an exclusive pair that are set together', () => {
    const [problem] = checkStrategyConfig('strip', { gap: 8, fill: true }, SPEC, CONFLICTS);
    expect(problem).toContain('mutually exclusive');
    expect(problem).toContain("'gap'");
    expect(problem).toContain("'fill'");
  });

  it('reports a key the config makes irrelevant, naming what shadowed it', () => {
    const [problem] = checkStrategyConfig('strip', { label: 'x', axis: 'y' }, SPEC, CONFLICTS);
    expect(problem).toContain("'label' is ignored when 'axis' is set");
  });

  it('names every key that shadowed it, not just the first', () => {
    const [problem] = checkStrategyConfig(
      'strip',
      { label: 'x', axis: 'y', gap: 4 },
      SPEC,
      CONFLICTS,
    );
    expect(problem).toContain("'axis' and 'gap'");
  });

  it('stays quiet about an ignored key that was never set', () => {
    expect(checkStrategyConfig('strip', { axis: 'y' }, SPEC, CONFLICTS)).toEqual([]);
  });

  it('keeps blockers active when their own blocker is ignored in a precedence chain', () => {
    const spec = {
      profile: 'boolean',
      template: 'boolean',
      preset: 'boolean',
      gap: 'number',
    } as const;
    const conflicts: ConfigConflict[] = [
      { kind: 'ignored', key: 'gap', when: ['preset'] },
      { kind: 'ignored', key: 'preset', when: ['template'] },
      { kind: 'ignored', key: 'template', when: ['profile'] },
    ];
    const config = { profile: true, template: true, preset: true, gap: 4 };
    expect(checkStrategyConfig('custom', config, spec, conflicts)).toEqual([
      "custom: config 'gap' is ignored when 'preset' is set",
      "custom: config 'template' is ignored when 'profile' is set",
    ]);
  });

  it('treats an explicit undefined as absent on both sides of a conflict', () => {
    expect(
      checkStrategyConfig(
        'strip',
        { gap: undefined, fill: true, label: undefined },
        SPEC,
        CONFLICTS,
      ),
    ).toEqual([]);
  });

  it('checks nothing extra when a strategy declares no conflicts', () => {
    expect(checkStrategyConfig('strip', { gap: 8, fill: true }, SPEC)).toEqual([]);
  });
});

describe('strategy config specs', () => {
  it("accepts grid's every orientation, 'fit' included", () => {
    for (const orientation of ['wide', 'tall', 'fit']) {
      expect(checkStrategyConfig('grid', { orientation }, gridStrategy.configSpec!)).toEqual([]);
    }
  });
});

describe('strategy config validation uses the strategy’s supported option shapes', () => {
  const column = (config: unknown) =>
    checkStrategyConfig(
      'column',
      config,
      columnStrategy.configSpec!,
      columnStrategy.configConflicts,
    );

  it('reports an invalid column count without claiming auto justification is ignored', () => {
    expect(column({ cols: 0, justify: 'end' })).toEqual([
      "column: config 'cols' is 0, expected a finite number at least 1",
    ]);
    expect(column({ cols: 1.5, justify: 'end' })).toEqual([
      "column: config 'justify' is ignored when 'cols' is set",
    ]);
  });

  it('rejects zero column width and accepts positive fractions', () => {
    expect(column({ columnWidth: 0 })).toEqual([
      "column: config 'columnWidth' is 0, expected a finite number greater than 0",
    ]);
    expect(column({ columnWidth: 0.5 })).toEqual([]);
  });

  it('checks conflicts in class-backed option bags', () => {
    class Columns {
      cols = 3;
      columnWidth = 100;
    }
    expect(column(new Columns())).toEqual([
      "column: config 'cols' and 'columnWidth' are mutually exclusive — set one",
    ]);
  });

  it('keeps an active grid row cap out of ignored-key diagnostics', () => {
    expect(
      checkStrategyConfig(
        'grid',
        { cols: 3, rows: 2, maxRows: 4 },
        gridStrategy.configSpec!,
        gridStrategy.configConflicts,
      ),
    ).toEqual(["grid: config 'rows' is ignored when 'cols' is set"]);
  });

  it('lays out and accepts children with an inactive maximum column count', () => {
    const options = { cols: 3, maxCols: 4, maxItems: 6 };
    const items = [{ id: 'card' }];
    expect(
      checkStrategyConfig('grid', options, gridStrategy.configSpec!, gridStrategy.configConflicts),
    ).toEqual(["grid: config 'maxCols' is ignored when 'cols' is set"]);
    expect(gridStrategy.canAccept?.(items, options)).toBe(true);
    expect(
      gridStrategy
        .layout({ items, options, state: undefined, container: { w: 300, h: 200 } })
        .placements.has('card'),
    ).toBe(true);
  });

  it('diagnoses a misspelled dimension on a column pocket', () => {
    expect(column({ pocket: { w: 40, height: 40 } })).toEqual([
      "column: unknown config key 'pocket.height' — did you mean 'pocket.h'?",
      "column: missing required config 'pocket.h'",
    ]);
  });

  it('requires both positive dimensions for a supplied column pocket', () => {
    expect(column({})).toEqual([]);
    expect(column({ pocket: { w: 40, h: 0.5 } })).toEqual([]);
    expect(column({ pocket: { w: -1, h: 0 } })).toEqual([
      "column: config 'pocket.w' is -1, expected a finite number greater than 0",
      "column: config 'pocket.h' is 0, expected a finite number greater than 0",
    ]);
  });

  it('rejects non-plain nested config values without rejecting null-prototype records', () => {
    class Cell {
      w = 40;
    }
    const spec: ConfigSpec = { cell: 'object', inner: { cols: 'number' } };
    expect(
      checkStrategyConfig('grid', { cell: new Cell(), inner: new Date(0) }, spec),
    ).toHaveLength(2);
    const inner = Object.assign(Object.create(null) as Record<string, unknown>, { cols: 2 });
    expect(checkStrategyConfig('grid', { inner }, spec)).toEqual([]);
  });

  it('validates nested options supplied by another realm', () => {
    const inner: unknown = runInNewContext('({ cols: 3, gpa: 8 })');
    const spec: ConfigSpec = { inner: { cols: 'number', gap: 'number' } };
    expect(checkStrategyConfig('desktop', { inner }, spec)).toEqual([
      "desktop: unknown config key 'inner.gpa' — did you mean 'inner.gap'?",
    ]);
  });

  it('drops inactive exclusive members and restores keys they would otherwise block', () => {
    const spec: ConfigSpec = {
      preset: 'string',
      columnWidth: 'number',
      cols: 'number',
      justify: 'string',
      gap: 'number',
    };
    expect(
      checkStrategyConfig(
        'layout',
        { preset: 'compact', columnWidth: 100, cols: 3, justify: 'end', gap: 4 },
        spec,
        [
          { kind: 'exclusive', keys: ['cols', 'columnWidth'] },
          { kind: 'ignored', key: 'columnWidth', when: ['preset'] },
          { kind: 'ignored', key: 'justify', when: ['columnWidth'] },
          { kind: 'exclusive', keys: ['justify', 'gap', 'columnWidth'] },
        ],
      ),
    ).toEqual([
      "layout: config 'columnWidth' is ignored when 'preset' is set",
      "layout: config 'justify' and 'gap' are mutually exclusive — set one",
    ]);
  });

  it('ignores descendant conflicts and blockers within an inactive config bag', () => {
    const spec: ConfigSpec = {
      preset: 'string',
      pane: { width: 'number', cols: 'number' },
      width: 'number',
      align: 'string',
    };
    expect(
      checkStrategyConfig(
        'layout',
        { preset: 'compact', pane: { width: 120, cols: 3 }, width: 40, align: 'end' },
        spec,
        [
          { kind: 'ignored', key: 'pane', when: ['preset'] },
          { kind: 'exclusive', keys: ['pane.width', 'pane.cols'] },
          { kind: 'ignored', key: 'width', when: ['pane.width'] },
          { kind: 'exclusive', keys: ['width', 'align'] },
        ],
      ),
    ).toEqual([
      "layout: config 'pane' is ignored when 'preset' is set",
      "layout: config 'width' and 'align' are mutually exclusive — set one",
    ]);
  });

  it('uses literal dotted keys for conflicts when the spec declares them', () => {
    const spec: ConfigSpec = { 'pane.width': 'number', 'pane.count': 'number' };
    const problems = checkStrategyConfig('layout', { 'pane.width': 40, 'pane.count': 2 }, spec, [
      { kind: 'exclusive', keys: ['pane.width', 'pane.count'] },
    ]);
    expect(problems).toEqual([
      "layout: config 'pane.width' and 'pane.count' are mutually exclusive — set one",
    ]);
  });
});

it('lets tracked columns supersede column options without blocking the row cap', () => {
  const check = (options: Record<string, unknown>) =>
    checkStrategyConfig('grid', options, gridStrategy.configSpec!, gridStrategy.configConflicts);
  expect(
    check({ tracks: { cols: [100, 100] }, maxCols: 4, maxItems: 4, orientation: 'fit', rows: 2 }),
  ).toEqual([
    "grid: config 'maxCols' is ignored when 'tracks.cols' is set",
    "grid: config 'orientation' is ignored when 'rows' and 'tracks.cols' is set",
  ]);
  expect(check({ tracks: { cols: [] }, maxCols: 4, maxItems: 4 })).toEqual([
    "grid: config 'maxItems' and 'maxCols' are mutually exclusive — set one",
  ]);
});

it('reports a malformed track list without letting it override other columns options', () => {
  const problems = (options: Record<string, unknown>, strategy: AnyLayoutStrategy) =>
    checkStrategyConfig('s', options, strategy.configSpec!, strategy.configConflicts);
  const desktop = desktopStrategy(gridStrategy) as AnyLayoutStrategy;
  const scalar = { tracks: { cols: 3 }, maxCols: 2, orientation: 'wide' };
  const text = { tracks: { cols: '100, 100' }, maxCols: 4, maxItems: 6 };
  for (const [strategy, wrap, at] of [
    [gridStrategy as AnyLayoutStrategy, (o: object) => o, ''],
    [desktop, (o: object) => o, ''],
    [desktop, (inner: object) => ({ inner }), 'inner.'],
  ] as const) {
    const check = (options: object) => problems({ ...wrap(options) }, strategy);
    expect(check(scalar)).toEqual([`s: config '${at}tracks.cols' is a number, expected a list`]);
    expect(check(text)).toEqual([
      `s: config '${at}tracks.cols' is a string, expected a list`,
      `s: config '${at}maxItems' and '${at}maxCols' are mutually exclusive — set one`,
    ]);
    expect(check({ tracks: { cols: [], rows: [40, { share: 1 }] }, maxCols: 4 })).toEqual([]);
    expect(check({ tracks: { cols: [100, 100] }, maxCols: 4 })).toEqual([
      `s: config '${at}maxCols' is ignored when '${at}tracks.cols' is set`,
    ]);
  }
});

describe('a required option of a wrapped strategy', () => {
  const icons: LayoutStrategy<void, string, unknown> = {
    name: 'icons',
    // `handleSize` is a key desktop declares too.
    configSpec: { scale: requiredField('number > 0'), handleSize: requiredField('number > 0') },
    layout: () => ({ placements: new Map(), affordances: [] }),
  };
  const filled = { scale: 2, handleSize: 8 };
  const missing = (strategy: object, config: Record<string, unknown>) => {
    const { configSpec, configConflicts } = strategy as LayoutStrategy;
    return checkStrategyConfig('s', config, configSpec!, configConflicts)
      .map((problem) => /missing required config '(.*)'/.exec(problem)?.[1] ?? problem)
      .sort();
  };

  it.each([
    ['one flat wrapper', desktopStrategy(icons)],
    ['two flat wrappers', floatingStrategy(desktopStrategy(icons))],
    ['a warped wrapper', warp(desktopStrategy(icons), [tilt()])],
  ])('is missed once, in the bag it is read from, under %s', (_name, strategy) => {
    expect(missing(strategy, {})).toEqual(['handleSize', 'scale']);
    expect(missing(strategy, { scale: 2 })).toEqual(['handleSize']);
    expect(missing(strategy, filled)).toEqual([]);
    expect(missing(strategy, { inner: {} })).toEqual(['inner.handleSize', 'inner.scale']);
    expect(missing(strategy, { inner: filled })).toEqual([]);
  });

  it('stays required of the wrapper that declares it, whatever its inner bag holds', () => {
    const own = compositeSpec(
      { mode: requiredField('string'), scale: requiredField('number') },
      icons,
    );
    const check = (config: Record<string, unknown>) =>
      missing({ configSpec: own.configSpec, configConflicts: own.configConflicts }, config);
    expect(check({ inner: filled })).toEqual(['mode', 'scale']);
    expect(check({ handleSize: 8 })).toEqual(['mode', 'scale']);
    expect(check(filled)).toEqual(['mode']);
  });
});

it('checks required pocket fields only in the options actually forwarded', () => {
  const strategy = desktopStrategy(columnStrategy);
  const check = (config: unknown) =>
    checkStrategyConfig(strategy.name, config, strategy.configSpec!, strategy.configConflicts);
  expect(check({ pocket: { w: 100 }, inner: { pocket: { w: 100, h: 80 } } })).toEqual([
    "desktop(column): config 'pocket' is ignored when 'inner' is set",
  ]);
  expect(check({ inner: { pocket: { w: 100 } } })).toEqual([
    "desktop(column): missing required config 'inner.pocket.h'",
  ]);
});

it('validates class-backed pockets and their readable getters', () => {
  class Dimensions {
    constructor(
      readonly w: number,
      readonly height: number,
    ) {}
    get h() {
      return this.height;
    }
  }
  const check = (pocket: unknown) =>
    checkStrategyConfig(columnStrategy.name, { pocket }, columnStrategy.configSpec!);
  const pocket = (h: number) =>
    Object.create({
      get w() {
        return 80;
      },
      get h() {
        return h;
      },
    });
  expect(check(pocket(40))).toEqual([]);
  expect(check(new Dimensions(80, -1))).toContainEqual(expect.stringMatching(/pocket.h.*expected/));
  expect(check(new Date())).toContainEqual(expect.stringMatching(/pocket.*non-plain object/));
});

it.each(['56', 0, NaN])('rejects grid cell width %s without disabling orientation', (w) => {
  const { name, configSpec, configConflicts } = gridStrategy;
  const check = (cell: unknown) =>
    checkStrategyConfig(name, { cell, orientation: 'tall' }, configSpec!, configConflicts);
  expect(check({ w })).toEqual([expect.stringMatching(/cell.w.*expected/)]);
  expect(check({ w: 56 })).toEqual([expect.stringMatching(/orientation.*ignored/)]);
  expect(check({ h: 56 })).toEqual([]);
});

it('checks misspelled inherited options without reading unrelated getters', () => {
  class BaseOptions {
    get columWidth() {
      return 80;
    }
  }
  class ColumnOptions extends BaseOptions {
    get cols() {
      return 2;
    }
    get unrelated() {
      throw new Error('unrelated getter');
    }
    columWidt() {
      return 90;
    }
  }
  const strategy = desktopStrategy(columnStrategy);
  expect(
    checkStrategyConfig(strategy.name, { inner: new ColumnOptions() }, strategy.configSpec!),
  ).toEqual([
    "desktop(column): unknown config key 'inner.columWidth' — did you mean 'inner.columnWidth'?",
  ]);
});

it.each(['inherited data', 'own getter'] as const)('reports a misspelled %s option', (source) => {
  const inner =
    source === 'inherited data'
      ? Object.create({ columWidth: 80 })
      : Object.defineProperty({}, 'columWidth', {
          get: () => {
            throw new Error('typo value read');
          },
        });
  const strategy = desktopStrategy(columnStrategy);
  expect(checkStrategyConfig(strategy.name, { inner }, strategy.configSpec!)).toEqual([
    "desktop(column): unknown config key 'inner.columWidth' — did you mean 'inner.columnWidth'?",
  ]);
});

it('includes a boolean in diagnostics for fields accepting toggles, values and lists', () => {
  const spec = { resizable: new ListSpec(['n', 's'], true, true) };
  expect(checkStrategyConfig('custom', { resizable: true }, spec)).toEqual([]);
  expect(checkStrategyConfig('custom', { resizable: 'yes' }, spec)[0]).toContain('a boolean');
});

it('treats Object.prototype keys as absent unless the config supplies them', () => {
  const spec: ConfigSpec = Object.fromEntries([['toString', 'string'] as const]);
  const check = (config: unknown) => checkStrategyConfig('example', config, spec);
  class Options {
    get toString() {
      return 'supplied';
    }
  }
  expect(check({})).toEqual([]);
  expect(check(runInNewContext('({})'))).toEqual([]);
  expect(check(Object.assign(Object.create(null), { toString: 'supplied' }))).toEqual([]);
  expect(check(new Options())).toEqual([]);
  expect(check({ toString: 12 })).toEqual([
    "example: config 'toString' is a number, expected a string",
  ]);
});

it('ignores Object.prototype defaults in config conflicts and flat wrapper fields', () => {
  const spec: ConfigSpec = Object.fromEntries([
    ['__proto__', 'object'],
    ['enabled', 'boolean'],
  ] as const);
  const conflicts: ConfigConflict[] = [{ kind: 'exclusive', keys: ['__proto__', 'enabled'] }];
  expect(checkStrategyConfig('example', { enabled: true }, spec, conflicts)).toEqual([]);
  const inner = {
    ...columnStrategy,
    configSpec: Object.fromEntries([['toString', 'string'] as const]),
  };
  const wrapped = desktopStrategy(inner);
  expect(
    checkStrategyConfig(wrapped.name, {}, wrapped.configSpec!, wrapped.configConflicts),
  ).toEqual([]);
});
