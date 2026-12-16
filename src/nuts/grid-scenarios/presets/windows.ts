import { type Preset, type PresetNode, styled, titles } from '../../preset.js';
import { at, type Halves, span, tile } from './nodes.js';

// Windows 10 Start: small 1×1, medium 2×2, wide 4×2, large 4×4, in small-tile units.
const small = (id: string, title = id) => tile(id, 1, 1, title);
const medium = (id: string, title = id) => tile(id, 2, 2, title);
const wide = (id: string, title = id) => tile(id, 4, 2, title);
const large = (id: string, title = id) => tile(id, 4, 4, title);

const WIN10_TILE_GAP = 4;
const WIN10_TILE_HEIGHT = 56;
export const WIN10_GROUP_TITLE_HEIGHT = 28;

/** The Start menu's two groups are mechanics; the tiles pinned in them are the user's. */
function win10Start(groupCols: 6 | 8): Halves {
  const group = (id: string): PresetNode => ({
    id,
    kind: 'group',
    strategy: 'grid',
    config: {
      cols: groupCols,
      gap: WIN10_TILE_GAP,
      cell: { h: WIN10_TILE_HEIGHT },
      overflowMode: 'scroll',
      resizable: true,
      reorder: true,
    },
  });
  return {
    mechanics: {
      id: 'start',
      strategy: 'strip',
      config: { axis: 'x', fill: true, gap: 24, padding: 12, accepts: false },
      children: [group('productivity'), group('explore')],
    },
    data: {
      nodes: titles({ productivity: 'Productivity', explore: 'Explore' }),
      children: {
        productivity: [
          large('news', 'News'),
          medium('calendar', 'Calendar'),
          wide('mail', 'Mail'),
          medium('weather', 'Weather'),
          medium('xbox', 'Xbox Console Companion'),
          wide('store', 'Microsoft Store'),
          small('calc', 'Calculator'),
          small('alarms', 'Alarms & Clock'),
          small('maps', 'Maps'),
          small('camera', 'Camera'),
        ],
        explore: [
          wide('edge', 'Microsoft Edge'),
          wide('photos', 'Photos'),
          wide('movies', 'Movies & TV'),
          small('groove', 'Groove Music'),
        ],
      },
    },
  };
}

const WIN10_CSS = `
& { background: #1f1f1f; border-radius: 0; }
.xg-group { background: none; }
.xg-group__title { box-sizing: border-box; height: ${WIN10_GROUP_TITLE_HEIGHT}px; padding: 4px 0 8px; color: #fff; font: 13px/16px 'Segoe UI', system-ui, sans-serif; }
.xg-tile {
  flex-direction: column-reverse;
  padding: 6px 8px;
  border-radius: 0;
  background: #0063b1;
  font: 12px 'Segoe UI', system-ui, sans-serif;
}
.xg-tile:hover { box-shadow: inset 0 0 0 2px rgb(255 255 255 / 45%); }
`;

const WIN8_CSS = `
& { background: #1e0a47; border-radius: 0; }
.xg-tile {
  flex-direction: column-reverse;
  padding: 6px 8px;
  border-radius: 0;
  background: #1264b6;
  font: 12px 'Segoe UI', system-ui, sans-serif;
}
[data-node]:nth-child(5n + 2) .xg-tile { background: #007a00; }
[data-node]:nth-child(5n + 3) .xg-tile { background: #a73d1b; }
[data-node]:nth-child(5n + 4) .xg-tile { background: #603cba; }
[data-node]:nth-child(5n) .xg-tile { background: #007878; }
`;

const WIN11_SNAP_CSS = `
& { background: radial-gradient(ellipse at 60% 115%, #7eb0ff, #1a4fc4 45%, #0b1d5a); border-radius: 0; }
.xg-tile {
  padding: 8px 12px;
  border: 1px solid rgb(0 0 0 / 15%);
  border-radius: 8px;
  background: linear-gradient(#f3f3f3 0 32px, #fff 32px);
  box-shadow: 0 8px 24px rgb(0 0 0 / 30%);
  color: #1b1b1b;
  font: 12px 'Segoe UI Variable', 'Segoe UI', system-ui, sans-serif;
}
`;

export const WINDOWS_START_PRESETS: Preset[] = [
  styled(
    {
      id: 'win10-start-6',
      source: 'Windows 10 Start menu, two live-tile groups at the default 6-small-tile width',
      stress:
        'mixed 1×1/2×2/4×2/4×4 spans; Groove fits beside Edge, leaving gaps beside the three wide Explore tiles',
      description:
        'The Windows 10 Start menu shows app tiles in named groups beside the list of installed apps. Each tile comes in one of four sizes, small, medium, wide or large, picked from its right-click menu, and users drag tiles to rearrange them or to start a new group. By default each group is three medium tiles wide.',
      viewport: { w: 760, h: 560 },
      ...win10Start(6),
    },
    WIN10_CSS,
  ),
  styled(
    {
      id: 'win10-start-8',
      source: 'Windows 10 Start menu with "Show more tiles" on (8-small-tile groups)',
      stress:
        'Edge and Photos share two full rows; Movies and Groove leave three and four open cells in the next two rows',
      description:
        'The same Windows 10 Start menu with the "Show more tiles" setting on, which widens each group from three medium tiles to four. The same small, medium, wide and large tiles reflow into the wider groups.',
      viewport: { w: 960, h: 560 },
      ...win10Start(8),
    },
    WIN10_CSS,
  ),
  styled(
    {
      id: 'win8-start-screen',
      source:
        'Windows 8.1 Start screen: tiles flow in columns under a fixed row count and scroll sideways',
      stress: 'column-major flow with four fixed rows and no column cap grows the grid sideways',
      description:
        "The Windows 8.1 Start screen fills the whole display with app tiles arranged in columns that run left to right, and the user scrolls sideways to see more. Tiles come in small, medium, wide and large sizes; users drag them to rearrange and resize them from a menu. The number of tile rows is set by the screen's height, so more tiles make the screen longer, never taller.",
      viewport: { w: 1366, h: 768 },
      mechanics: {
        id: 'start8',
        kind: 'group',
        strategy: 'grid',
        config: {
          rows: 4,
          flow: 'column',
          fill: false,
          gap: 8,
          padding: 40,
          overflowMode: 'scroll',
          reorder: true,
          resizable: true,
        },
      },
      data: {
        nodes: titles({ start8: 'Start' }),
        children: {
          start8: [
            wide('desktop', 'Desktop'),
            medium('ie', 'Internet Explorer'),
            medium('store8', 'Store'),
            large('people', 'People'),
            wide('weather8', 'Weather'),
            medium('skydrive', 'SkyDrive'),
            small('mail8', 'Mail'),
            small('calendar8', 'Calendar'),
          ].map((tile) => ({ ...tile, hints: { minSize: { w: 120, h: 0 } } })),
        },
      },
    },
    WIN8_CSS,
  ),
];

export const WINDOWS_SNAP_PRESETS: Preset[] = [
  styled(
    {
      id: 'win11-snap-left-tall',
      source: 'Windows 11 Snap Layouts, "one tall left, two stacked right"',
      stress: 'a 1×2 span in a 2×2 capped grid; a fourth window must be refused',
      description:
        "Windows 11 Snap Layouts appear when the user hovers over a window's maximize button and offer a few ways to divide the screen; this one puts one tall window on the left and two stacked on the right. Clicking a zone snaps the current window into it, and Windows then offers the other open windows to fill the remaining zones. This demo holds the three zones in place once the windows are snapped.",
      viewport: { w: 1280, h: 720 },
      mechanics: {
        id: 'snap',
        kind: 'group',
        strategy: 'grid',
        config: { maxCols: 2, maxRows: 2, reorder: false },
        children: [
          at(span('snap-left', 1, 2), 0, 0),
          at(span('snap-tr', 1, 1), 1, 0),
          at(span('snap-br', 1, 1), 1, 1),
        ],
      },
      data: {
        nodes: titles({
          snap: 'Snap layout',
          'snap-left': 'Edge',
          'snap-tr': 'Terminal',
          'snap-br': 'Explorer',
        }),
      },
    },
    WIN11_SNAP_CSS,
  ),
];
