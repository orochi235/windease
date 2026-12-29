import { type ChildOrderCommit, storeOrderCommit } from '../../../dnd/controlledOrder.js';
import type { DropIntent } from '../../../dnd/dropIntent.js';
import type { ReservedCell } from '../../../layout/cell-packer.js';
import { resolveTiling } from '../../../layout/grid/tiling.js';
import { layoutRow, UNHOSTED } from '../../../layout-node-adapter.js';
import type { LayoutDropCell, LayoutItem } from '../../../layout-types.js';
import type { NodeId } from '../../../node.js';
import type { ScreenPoint, ScreenRect } from '../../../space.js';
import type { Store } from '../../../store/index.js';
import { trace } from '../../../trace.js';
import { type Preset, type PresetNode, styled, titles } from '../../preset.js';
import { APP, at, type Halves, icons, tile } from './nodes.js';

const widget = (id: string, cols: number, rows: number, title: string): PresetNode => ({
  ...tile(id, cols, rows, title),
  kind: 'widget',
  lock: { resize: false },
});
const PIXEL_APP = { ...APP, lock: { resize: true } };

const PAGE_GRID = { cols: 4, maxRows: 5, fill: false } as const;

/** The cell each page item occupies, its own or the one the flow gives it. */
const pageCells = (items: LayoutItem[]) => resolveTiling(items, PAGE_GRID).cells;

/** Save every item's cell, so a cell stays empty when its occupant leaves. */
function placed(nodes: PresetNode[]): PresetNode[] {
  const cells = pageCells(nodes.map(({ id, placement = {} }) => ({ id, placement })));
  return nodes.map((node) => {
    const cell = cells.get(node.id);
    return cell ? at(node, cell.col, cell.row) : node;
  });
}

interface Held {
  id: NodeId;
  cell: ReservedCell;
  kind: LayoutItem['kind'];
}

const byCell = (a: Held, b: Held) => a.cell.row - b.cell.row || a.cell.col - b.cell.col;
const isIcon = ({ kind }: Held) => kind === 'app';

/** Every page item with the cell it holds, in reading order. */
function heldCells(store: Store, pageId: NodeId) {
  const { items } = layoutRow(store.truth, pageId, UNHOSTED);
  const cells = pageCells(items);
  const held: Held[] = [];
  for (const { id, kind } of items) {
    const cell = cells.get(id);
    if (cell) held.push({ id: id as NodeId, cell, kind });
  }
  return { held: held.sort(byCell), cells };
}

/** The page with its icons dealt over the same icon cells, in the dropped order. */
function iconsReordered(
  page: Held[],
  cells: ReadonlyMap<string, ReservedCell>,
  order: readonly NodeId[],
  movedId: NodeId,
): Held[] {
  const moved = page.find(({ id }) => id === movedId);
  if (!moved || !isIcon(moved)) return page;
  let next = order.indexOf(movedId) + 1;
  while (next < order.length && !cells.has(order[next]!)) next++;
  const rest = page.filter((held) => held !== moved);
  const index = next < order.length ? rest.findIndex(({ id }) => id === order[next]) : rest.length;
  rest.splice(index < 0 ? rest.length : index, 0, moved);
  const slots = page.filter(isIcon).map(({ cell }) => cell);
  return [
    ...page.filter((held) => !isIcon(held)),
    ...rest.filter(isIcon).map(({ id, kind }, i) => ({ id, kind, cell: slots[i] as ReservedCell })),
  ].sort(byCell);
}

/**
 * Commits a drop into or out of a Pixel page, where every item keeps a saved
 * cell. Reordering deals the icons over the cells icons already hold; widgets
 * and vacant cells stay put. An occupied-cell seam identifies the held child
 * that follows the drop in cell reading order, or the end of the page.
 */
export function pixelPageOrder(store: Store): ChildOrderCommit {
  // It writes only the store, so a drag's preview runs it and shows the reflow.
  return storeOrderCommit((order, { movedId, fromParentId, toParentId, toOrder, cell }) => {
    store.transact(() => {
      const arrives = fromParentId !== toParentId;
      if (arrives) {
        store.moveNode(
          movedId,
          toParentId,
          toOrder?.indexOf(movedId),
          cell ? { arrivalPlacement: { cell } } : { clearCell: true },
        );
        // The page is the source, and the rest of it stays where it was.
        if (!order.includes(movedId)) return;
      }
      const { held, cells } = heldCells(store, toParentId);
      const page = arrives ? held : iconsReordered(held, cells, order, movedId);
      for (const { id, cell } of page) {
        store.patchPlacement(id, { cell: { col: cell.col, row: cell.row } });
      }
      if (page.length === order.length) {
        store.setChildOrder(
          toParentId,
          page.map(({ id }) => id),
        );
      }
    }, 'pixelPageOrder');
  });
}

/** What the Pixel page's hit-test reads; a `DropIntentContext` supplies it. */
export interface PixelDropContext {
  rects: readonly { id: string; rect: ScreenRect }[];
  point: ScreenPoint;
  sourceId: NodeId;
  visibleIndex: (seam: number) => number;
  cell: LayoutDropCell | null | undefined;
}

const contains = ({ x, y, w, h }: ScreenRect, point: ScreenPoint) =>
  point.x >= x && point.x <= x + w && point.y >= y && point.y <= y + h;

/**
 * The Pixel page's hit-test. A vacant cell the item fits is a cell drop. An
 * icon already on the page, held over another icon, drops at the seam before
 * or after it, by which half the point is in; `pixelPageOrder` then deals the
 * icons over their cells in the new order. Anything else over an occupied
 * cell is refused: an arrival, a widget, or a point over a widget.
 */
export function pixelPageDropIntent(
  store: Store,
  pageId: NodeId,
): (context: PixelDropContext) => DropIntent {
  return ({ rects, point, sourceId, visibleIndex, cell }) => {
    if (cell) return { kind: 'cell', cell };
    const seam = rects.findIndex(({ rect }) => contains(rect, point));
    const over = rects[seam];
    if (!over) return { kind: 'reject' };
    const { held } = heldCells(store, pageId);
    let source: Held | undefined;
    let hovered: Held | undefined;
    let next: Held | undefined;
    for (const item of held) {
      if (item.id === sourceId) source = item;
      else if (item.id === over.id) hovered = item;
      else if (hovered && !next) next = item;
    }
    if (!source || !hovered || !isIcon(source) || !isIcon(hovered)) return { kind: 'reject' };
    const after = point.x >= over.rect.x + over.rect.w / 2;
    trace('dnd', `pixel: ${sourceId} over ${over.id}, seam ${after ? 'after' : 'before'} it`);
    const before = after ? next : hovered;
    const at = after && before ? rects.findIndex(({ id }) => id === before.id) : seam;
    return { kind: 'insert', index: visibleIndex(before && at >= 0 ? at : rects.length) };
  };
}

// Pixel Launcher: a 4×5 workspace, a 4-slot hotseat, and the widget picker.
const PIXEL_APPS = [
  'Phone',
  'Messages',
  'Chrome',
  'Camera',
  'Gmail',
  'Maps',
  'Photos',
  'YouTube',
  'Drive',
  'Calendar',
  'Clock',
  'Settings',
  'Play Store',
  'Files',
  'Keep',
  'Meet',
  'Wallet',
  'Fit',
  'News',
  'Podcasts',
] as const;

/**
 * The launcher's page, hotseat and picker are mechanics; the icons and widgets
 * on them are the user's, each on the page at the cell it was left in.
 * Launcher3 divides the workspace into cells rather than fixing their size,
 * so these grids do too. The hotseat takes apps only.
 */
function pixelHome(page: PresetNode[], weather = { cols: 4, rows: 2 }): Halves {
  return {
    mechanics: {
      id: 'launcher',
      strategy: 'strip',
      config: { axis: 'y', fill: true, gap: 8, padding: 8, accepts: false },
      children: [
        {
          id: 'page',
          kind: 'group',
          strategy: 'grid',
          config: {
            ...PAGE_GRID,
            gap: 8,
            reorder: true,
            touchScroll: 'hold',
            drop: { cell: true, fit: 'refuse' },
            resizable: true,
          },
          item: PIXEL_APP,
          meta: { savedPixelCells: true },
        },
        {
          id: 'hotseat',
          kind: 'group',
          strategy: 'grid',
          config: {
            cols: 4,
            maxRows: 1,
            gap: 8,
            accepts: { kinds: ['app'] },
            reorder: true,
            touchScroll: 'hold',
          },
          placement: { size: { h: 72 } },
          item: PIXEL_APP,
        },
        {
          id: 'picker',
          kind: 'group',
          strategy: 'grid',
          config: { cols: 4, gap: 8, reorder: true, touchScroll: 'hold' },
          placement: { size: { h: 96 } },
          item: PIXEL_APP,
        },
      ],
    },
    data: {
      nodes: titles({
        page: 'Home screen',
        hotseat: 'Hotseat',
        picker: 'Widgets and apps to drag in',
      }),
      children: {
        page: placed(page),
        hotseat: icons('dock', 4, ['Phone', 'Messages', 'Chrome', 'Camera']),
        picker: [
          widget('widget-weather', weather.cols, weather.rows, 'Weather'),
          tile('new-app', 1, 1, 'Recorder'),
        ],
      },
    },
  };
}

const PIXEL_CSS = `
& { background: linear-gradient(170deg, #3b4b61, #7b8fa8 60%, #c9b8a4); border-radius: 0; }
.xg-group { background: none; }
.xg-group__title { color: rgb(255 255 255 / 70%); font: 500 11px 'Google Sans', Roboto, system-ui, sans-serif; }
.xg-tile {
  align-items: center;
  justify-content: flex-end;
  background: radial-gradient(circle at 50% calc(50% - 8px), #e8def8 0 22px, #0000 23px);
  font: 11px Roboto, system-ui, sans-serif;
  text-shadow: 0 1px 2px rgb(0 0 0 / 50%);
}
.xg-tile.px-widget {
  justify-content: center;
  border-radius: 24px;
  background: rgb(232 222 248 / 92%);
  color: #1d192b;
  font-size: 14px;
  text-shadow: none;
}
.px-picker { border-radius: 24px 24px 0 0; background: #1c1b1f; }
`;

export const PIXEL_PRESETS: Preset[] = [
  styled(
    {
      id: 'android-full-by-cells',
      source:
        'Pixel Launcher (Android 14) 4×5 home screen with At a Glance and a 2×2 weather widget',
      stress:
        'page full by cells (20/20) but only 14 children; a 4×2 widget arriving must be refused by cell count, not item count',
      description:
        'The Pixel Launcher home screen on Android is a grid four columns wide and five rows tall. App icons take one cell each, while widgets span several: here the At a Glance date-and-weather strip across the top row and a 2×2 weather widget. Below the page sits the hotseat, a row of four favorite apps that stays the same on every page. Users long-press an icon or widget to drag it, and add widgets by dragging them in from a widget picker.',
      viewport: { w: 412, h: 915 },
      ...pixelHome([
        at(widget('glance', 4, 1, 'At a Glance'), 0, 0),
        at(widget('weather-2x2', 2, 2, 'Weather'), 0, 1),
        ...icons('app', 12, PIXEL_APPS.slice(4)),
      ]),
    },
    PIXEL_CSS,
    {
      glance: 'px-widget',
      'weather-2x2': 'px-widget',
      'widget-weather': 'px-widget',
      picker: 'px-picker',
    },
  ),
  styled(
    {
      id: 'android-full-by-count',
      source: 'Pixel Launcher (Android 14) 4×5 home screen packed with 20 app icons',
      stress: 'page full by count; any arrival, icon or widget, has nowhere to go',
      description:
        'A Pixel Launcher home screen, four columns by five rows, with an app icon in every one of its 20 cells and the four-app hotseat below. Users long-press an icon to drag it around, and dropping one icon on another makes a folder.',
      viewport: { w: 412, h: 915 },
      ...pixelHome(icons('app', 20, PIXEL_APPS)),
    },
    PIXEL_CSS,
    { 'widget-weather': 'px-widget', picker: 'px-picker' },
  ),
  styled(
    {
      id: 'android-fragmented',
      source: 'Pixel Launcher 4×5 home screen with three icons above a 4×2 clock widget',
      stress:
        'nine free cells, but no three contiguous rows: a 3×3 widget fits by count and not by shape',
      description:
        'A Pixel Launcher home screen, four columns by five rows, with three app icons along the top row and a clock widget two rows tall across the full width beneath them. A new widget needs an empty rectangle of cells in its own shape, not just enough empty cells, and widgets can be resized after they are placed.',
      viewport: { w: 412, h: 915 },
      ...pixelHome([...icons('app', 3, PIXEL_APPS), at(widget('clock-4x2', 4, 2, 'Clock'), 0, 1)], {
        cols: 3,
        rows: 3,
      }),
    },
    PIXEL_CSS,
    { 'clock-4x2': 'px-widget', 'widget-weather': 'px-widget', picker: 'px-picker' },
  ),
];
