import { type Preset, styled, titles } from '../../preset.js';
import { APP, type Halves, iconColors, icons } from './nodes.js';

const MAC_APPS = Array.from({ length: 40 }, (_, i) => `App ${i + 1}`);

/** A Launchpad cell at 1440×900: a 96px icon over its label. */
const LAUNCHPAD_CELL = { w: 112, h: 124 };
/** The page dots under a Launchpad page. */
const LAUNCHPAD_DOTS = 28;
const ICON_COLORS = ['lp-silver', 'lp-orange', 'lp-blue', 'lp-red'];

/**
 * Launchpad's pages above a Dock to drag apps in from; the apps are the
 * user's. Launchpad keeps every icon one size and spreads each 7×5 page across
 * the screen, so a page has fixed cells spaced evenly, and the apps past 35
 * go on to the next page.
 */
function launchpad(n: number): Halves {
  return {
    mechanics: {
      id: 'launchpad-root',
      strategy: 'strip',
      config: { axis: 'y', fill: true, gap: 12, padding: 12, accepts: false },
      children: [
        {
          id: 'lp-page',
          kind: 'group',
          // Apps fill a page in order and spill onto the next, under the dots.
          strategy: 'page-grid',
          config: {
            mode: 'flowed',
            bar: LAUNCHPAD_DOTS,
            reorder: true,
            inner: {
              cols: 7,
              maxRows: 5,
              gap: 16,
              padding: 24,
              cell: LAUNCHPAD_CELL,
              justify: 'evenly',
              align: 'evenly',
            },
          },
          item: APP,
        },
        {
          id: 'mac-dock',
          kind: 'group',
          strategy: 'grid',
          config: { cols: 6, maxRows: 1, gap: 8, reorder: true },
          placement: { size: { h: 80 } },
          item: APP,
        },
      ],
    },
    data: {
      nodes: titles({ 'lp-page': `Launchpad, ${n} apps`, 'mac-dock': 'Dock' }),
      children: {
        'lp-page': iconColors(icons('lp-app', n, MAC_APPS), ICON_COLORS),
        'mac-dock': iconColors(icons('dock-app', 3, ['Finder', 'Safari', 'Mail']), ICON_COLORS),
      },
    },
  };
}

const LAUNCHPAD_CSS = `
& { background: linear-gradient(160deg, #2b3a67, #5b4a8a 50%, #a0637a); border-radius: 0; }
.xg-group { background: none; }
.xg-group__title { color: rgb(255 255 255 / 60%); font: 11px -apple-system, system-ui, sans-serif; }
.xg-tile {
  align-items: center;
  padding: 4px 0 0;
  background: none;
  font: 12px -apple-system, 'SF Pro Text', system-ui, sans-serif;
  text-shadow: 0 1px 3px rgb(0 0 0 / 60%);
}
.xg-tile::before {
  content: '';
  width: 96px;
  height: 96px;
  border-radius: 18px;
  background: linear-gradient(#f5f5f7, #c8ccd4);
  box-shadow: 0 2px 6px rgb(0 0 0 / 30%);
}
.xg-tile.lp-orange::before { background: linear-gradient(#ffcf5c, #ff9500); }
.xg-tile.lp-blue::before { background: linear-gradient(#6ad8ff, #007aff); }
.xg-tile.lp-red::before { background: linear-gradient(#ff8a80, #ff3b30); }
.lp-dock {
  border: 1px solid rgb(255 255 255 / 30%);
  border-radius: 16px;
  background: rgb(255 255 255 / 25%);
  backdrop-filter: blur(24px);
}
.lp-dock .xg-tile::before { width: 44px; height: 44px; border-radius: 10px; }
.lp-dock .xg-tile__title { display: none; }
`;

export const LAUNCHPAD_PRESETS: Preset[] = [
  styled(
    {
      id: 'launchpad-full',
      source: 'macOS Launchpad, one 7×5 page holding exactly 35 apps',
      stress:
        'a page full to the cap must place all 35 fixed cells, spread evenly across the screen',
      description:
        'macOS Launchpad shows every installed app as a full-screen grid of icons, seven across and five down, in pages the user swipes between. Users drag an icon to rearrange it, drop it on another to make a folder, or drag it to the edge of the screen to move it to the next page. This page holds exactly 35 apps, so every cell is full.',
      viewport: { w: 1440, h: 900 },
      ...launchpad(35),
    },
    LAUNCHPAD_CSS,
    { 'mac-dock': 'lp-dock' },
  ),
  styled(
    {
      id: 'launchpad-overflow',
      source: 'macOS Launchpad, 40 apps against a fixed 7×5 page',
      stress: 'exactly 35 on the first page and the other 5 flowed onto a second',
      description:
        'macOS Launchpad with 40 apps, more than one seven-by-five page holds. Launchpad fills the first page and puts the rest on a second page, shown by the dots at the bottom of the screen.',
      viewport: { w: 1440, h: 900 },
      ...launchpad(40),
    },
    LAUNCHPAD_CSS,
    { 'mac-dock': 'lp-dock' },
  ),
  styled(
    {
      id: 'launchpad-thirty',
      source: 'macOS Launchpad, a fixed 7×5 page holding 30 apps',
      stress: 'five cells free, so an app dragged in from the Dock must be accepted',
      description:
        'A macOS Launchpad page holding 30 apps, so five of its 35 cells are still empty and a newly installed app lands on this page rather than starting a new one. The Dock sits below the page.',
      viewport: { w: 1440, h: 900 },
      ...launchpad(30),
    },
    LAUNCHPAD_CSS,
    { 'mac-dock': 'lp-dock' },
  ),
];
