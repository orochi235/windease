import { beforeEach, describe, expect, it } from 'vitest';
import { DragEngine } from '../../../dnd/DragEngine/index.js';
import { gridStrategy } from '../../../layout/grid/index.js';
import { stripStrategy } from '../../../layout/strip/index.js';
import type { LayoutCell } from '../../../layout-types.js';
import { asNodeId } from '../../../node.js';
import type { ScreenRectInput } from '../../../space.js';
import type { Store } from '../../../store/index.js';
import { presetToStore } from '../../preset.js';
import { PIXEL_PRESETS, pixelPageOrder } from './pixel.js';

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
