import { beforeEach, describe, expect, it } from 'vitest';
import { DragEngine } from '../../../dnd/DragEngine/index.js';
import { visibleSeamOf } from '../../../dnd/seamIndex.js';
import { gridStrategy } from '../../../layout/grid/index.js';
import { stripStrategy } from '../../../layout/strip/index.js';
import type { LayoutCell } from '../../../layout-types.js';
import { asNodeId } from '../../../node.js';
import { onScreen, type ScreenRectInput } from '../../../space.js';
import type { Store } from '../../../store/index.js';
import { presetToStore } from '../../preset.js';
import { PIXEL_PRESETS, pixelPageDropIntent, pixelPageOrder } from './pixel.js';

const PAGE = asNodeId('page');
const PICKER = asNodeId('picker');
const bounds = (): ScreenRectInput => ({ x: 0, y: 0, z: 0, w: 400, h: 500 });

let store: Store;
const open = (id: string) => {
  store = presetToStore(PIXEL_PRESETS.find((preset) => preset.id === id)!);
};
const order = (id = PAGE) => store.truth.getChildren(id).map((node) => node.id as string);
const cellOf = (id: string) => {
  const cell = store.truth.getNode(asNodeId(id))?.membership?.placement.cell as
    | LayoutCell
    | undefined;
  return cell && [cell.col, cell.row];
};

/** Drops `source` on `target` before the child `before`, at a cell, or at the end. */
function drop(source: string, target: typeof PAGE, to: { before?: string; cell?: LayoutCell }) {
  const engine = new DragEngine(store, {
    getStrategy: (id) => ({ grid: gridStrategy, strip: stripStrategy })[id] as never,
  });
  engine.registerOrderControl(PAGE, pixelPageOrder(store));
  // An insert index counts the children without the dragged one.
  const others = order(target).filter((id) => id !== source);
  const index = to.before === undefined ? others.length : others.indexOf(to.before);
  engine.addDropTarget(target, {
    bounds,
    getDropIntent: () => (to.cell ? { kind: 'cell', cell: to.cell } : { kind: 'insert', index }),
  });
  engine.tryBegin(asNodeId(source));
  engine.updateHoverByPoint(200, 250);
  expect(engine.state()?.hover?.accepted).toBe(true);
  engine.drop();
}

describe('a Pixel page full of icons', () => {
  beforeEach(() => open('android-full-by-count'));

  it('sends an app to the picker slot it was dropped at', () => {
    drop('app-1', PICKER, { before: 'widget-weather' });
    expect(order(PICKER)).toEqual(['app-1', 'widget-weather', 'new-app']);
    expect(cellOf('app-2')).toEqual([1, 0]);
  });

  it('reorders around the seam after an icon left and came back', () => {
    drop('app-1', PICKER, {});
    drop('app-1', PAGE, { cell: { col: 0, row: 0 } });
    expect(order()[0]).toBe('app-1');
    drop('app-3', PAGE, { before: 'app-1' });
    expect(['app-3', 'app-1', 'app-2', 'app-4', 'app-20'].map(cellOf)).toEqual([
      [0, 0],
      [1, 0],
      [2, 0],
      [3, 0],
      [3, 4],
    ]);
  });

  it('reorders around the seam after an icon moved to a vacant cell', () => {
    drop('app-1', PICKER, {});
    drop('app-20', PAGE, { cell: { col: 0, row: 0 } });
    drop('app-3', PAGE, { before: 'app-20' });
    expect(['app-3', 'app-20', 'app-2', 'app-4'].map(cellOf)).toEqual([
      [0, 0],
      [1, 0],
      [2, 0],
      [3, 0],
    ]);
  });

  it('saves the vacant cell an app flows into, so it stays there', () => {
    drop('app-1', PICKER, {});
    drop('app-6', PICKER, {});
    drop('new-app', PAGE, { before: 'app-9' });
    expect(cellOf('new-app')).toEqual([0, 0]);
  });
});

describe('a Pixel reorder onto an occupied icon cell', () => {
  beforeEach(() => open('android-full-by-count'));

  it('previews the reflow it commits', () => {
    const engine = new DragEngine(store, {
      getStrategy: (id) => ({ grid: gridStrategy, strip: stripStrategy })[id] as never,
    });
    engine.registerOrderControl(PAGE, pixelPageOrder(store));
    const others = order().filter((id) => id !== 'app-1');
    engine.addDropTarget(PAGE, {
      bounds,
      getDropIntent: () => ({ kind: 'insert', index: others.length }),
    });
    engine.tryBegin(asNodeId('app-1'));
    engine.updateHoverByPoint(200, 250);
    expect(engine.state()?.hover?.accepted).toBe(true);
    const preview = engine.previewOutcome?.reader;
    const previewed = (id: string) => {
      const cell = preview?.getNode(asNodeId(id))?.membership?.placement.cell as LayoutCell;
      return cell && [cell.col, cell.row];
    };
    const shown = ['app-1', 'app-2', 'app-20'].map(previewed);
    expect(shown).toEqual([
      [3, 4],
      [0, 0],
      [2, 4],
    ]);
    expect(cellOf('app-1')).toEqual([0, 0]);
    engine.drop();
    expect(['app-1', 'app-2', 'app-20'].map(cellOf)).toEqual(shown);
  });
});

describe('the Pixel page hit-test', () => {
  const rect = (col: number, row: number) =>
    onScreen({ x: col * 100, y: row * 100, z: 0, w: 90, h: 90 });
  const intent = (
    sourceId: string,
    over: { x: number; y: number },
    cell: LayoutCell | null | undefined,
  ) => {
    const rects = order()
      .filter(
        (id) => id !== sourceId && store.truth.getNode(asNodeId(id))?.lifecycle.state === 'visible',
      )
      .flatMap((id) => {
        const at = cellOf(id);
        return at ? [{ id, rect: rect(at[0]!, at[1]!) }] : [];
      });
    return pixelPageDropIntent(
      store,
      PAGE,
    )({
      rects,
      point: onScreen(over),
      sourceId: asNodeId(sourceId),
      visibleIndex: (seam) =>
        visibleSeamOf(
          store,
          PAGE,
          asNodeId(sourceId),
          rects.map(({ id }) => id),
          seam,
        ),
      cell,
    });
  };

  const hit = intent;

  const moveOver = (source: string, over: string, right: boolean, expected: number[]) => {
    const position = cellOf(over)!;
    const x = position[0]! * 100 + (right ? 80 : 10);
    const y = position[1]! * 100 + 40;
    const sourceId = asNodeId(source);
    const engine = new DragEngine(store, { getStrategy: () => gridStrategy as never });
    engine.registerOrderControl(PAGE, pixelPageOrder(store));
    engine.addDropTarget(PAGE, { bounds, getDropIntent: () => hit(source, { x, y }, undefined) });
    engine.tryBegin(sourceId);
    engine.updateHoverByPoint(x, y);
    expect(engine.state()?.hover?.accepted).toBe(true);
    const cell = engine.previewOutcome?.reader.getNode(sourceId)?.membership?.placement
      .cell as LayoutCell;
    expect(cell && [cell.col, cell.row]).toEqual(expected);
    engine.drop();
    expect(cellOf(source)).toEqual(expected);
  };

  it.each([
    ['app-19', true, [3, 4]],
    ['app-19', false, [2, 4]],
    ['app-20', true, [1, 0]],
    ['app-20', false, [0, 0]],
  ] as const)('uses cell reading order around %s (right half %s)', (over, right, expected) => {
    open('android-full-by-count');
    drop('app-1', PICKER, {});
    drop('app-20', PAGE, { cell: { col: 0, row: 0 } });
    moveOver('app-3', over, right, [...expected]);
  });

  it('commits a cell reorder at the original child-order index', () => {
    open('android-fragmented');
    drop('app-1', PAGE, { cell: { col: 3, row: 4 } });
    // With app-1 removed, app-2 is at index 0, app-1's original raw index.
    moveOver('app-1', 'app-2', false, [1, 0]);
  });

  it.each(['app-20', 'app-10'])('skips hidden %s when reordering', (hidden) => {
    open('android-full-by-count');
    store.hideNode(asNodeId(hidden));
    if (hidden === 'app-20') moveOver('app-1', 'app-19', true, [2, 4]);
    else moveOver('app-1', 'app-9', true, [0, 2]);
  });

  it('keeps the resized one-cell clock a widget', () => {
    open('android-fragmented');
    const clock = asNodeId('clock-4x2');
    store.patchPlacement(clock, { span: { cols: 1, rows: 1 } });
    for (const x of [10, 80])
      expect(hit('app-1', { x, y: 140 }, undefined)).toEqual({ kind: 'reject' });
    expect(hit(clock, { x: 10, y: 40 }, undefined)).toEqual({ kind: 'reject' });
    drop('app-3', PAGE, { before: 'app-1' });
    expect(cellOf(clock)).toEqual([0, 1]);
  });

  it('keeps a drop on a cell the item fits', () => {
    open('android-full-by-count');
    expect(hit('app-1', { x: 45, y: 45 }, { col: 0, row: 0 })).toEqual({
      kind: 'cell',
      cell: { col: 0, row: 0 },
    });
  });

  it('turns an occupied icon cell into the seam on the side the point is in', () => {
    open('android-full-by-count');
    // Without app-1, app-20 is the 19th child: index 18.
    expect(hit('app-1', { x: 310, y: 440 }, undefined)).toEqual({ kind: 'insert', index: 18 });
    expect(hit('app-1', { x: 380, y: 440 }, undefined)).toEqual({ kind: 'insert', index: 19 });
  });

  it('still refuses an icon arriving on an occupied cell', () => {
    open('android-full-by-count');
    drop('app-1', PICKER, {});
    expect(hit('app-1', { x: 380, y: 440 }, undefined)).toEqual({ kind: 'reject' });
  });

  it('refuses an icon over a widget, and a widget over an icon', () => {
    open('android-full-by-cells');
    expect(hit('app-1', { x: 45, y: 45 }, undefined)).toEqual({ kind: 'reject' });
    expect(hit('weather-2x2', { x: 345, y: 445 }, undefined)).toEqual({ kind: 'reject' });
  });
});

describe('a Pixel page mixing icons and widgets', () => {
  beforeEach(() => open('android-full-by-cells'));

  it('leaves the cell of a removed icon vacant', () => {
    drop('app-1', PICKER, {});
    expect(['app-2', 'app-12'].map(cellOf)).toEqual([
      [3, 1],
      [3, 4],
    ]);
  });

  it('reorders icons without moving a widget', () => {
    drop('app-12', PAGE, { before: 'glance' });
    expect(['glance', 'weather-2x2', 'app-12', 'app-1', 'app-11'].map(cellOf)).toEqual([
      [0, 0],
      [0, 1],
      [2, 1],
      [3, 1],
      [3, 4],
    ]);
  });
});
