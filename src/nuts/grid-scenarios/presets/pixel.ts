import { type Preset, type PresetNode, styled, titles } from '../../preset.js';
import { APP, at, type Halves, icons, tile } from './nodes.js';

const widget = (id: string, cols: number, rows: number, title: string): PresetNode => ({
  ...tile(id, cols, rows, title),
  kind: 'widget',
});

/** `nodes` at the free cells of a `cols`-wide page, row-major, skipping
 *  `taken` (as `col,row` keys): where a user left them. */
function placed(nodes: PresetNode[], cols: number, taken: readonly string[] = []): PresetNode[] {
  const skip = new Set(taken);
  let i = 0;
  return nodes.map((node) => {
    while (skip.has(`${i % cols},${Math.floor(i / cols)}`)) i++;
    const out = at(node, i % cols, Math.floor(i / cols));
    i++;
    return out;
  });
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
            cols: 4,
            maxRows: 5,
            fill: false,
            gap: 8,
            reorder: true,
            touchScroll: 'hold',
            drop: { cell: true, fit: 'refuse' },
            resizable: true,
          },
          item: APP,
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
          item: APP,
        },
        {
          id: 'picker',
          kind: 'group',
          strategy: 'grid',
          config: { cols: 4, gap: 8, reorder: true, touchScroll: 'hold' },
          placement: { size: { h: 96 } },
          item: APP,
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
        page,
        hotseat: icons('dock', 4, ['Phone', 'Messages', 'Chrome', 'Camera']),
        picker: [
          widget(
            'widget-weather',
            weather.cols,
            weather.rows,
            `Weather ${weather.cols}×${weather.rows}`,
          ),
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
        ...placed(icons('app', 12, PIXEL_APPS.slice(4)), 4, [
          '0,0',
          '1,0',
          '2,0',
          '3,0',
          '0,1',
          '1,1',
          '0,2',
          '1,2',
        ]),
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
      ...pixelHome(
        [...placed(icons('app', 3, PIXEL_APPS), 4), at(widget('clock-4x2', 4, 2, 'Clock'), 0, 1)],
        { cols: 3, rows: 3 },
      ),
    },
    PIXEL_CSS,
    { 'clock-4x2': 'px-widget', 'widget-weather': 'px-widget', picker: 'px-picker' },
  ),
];
