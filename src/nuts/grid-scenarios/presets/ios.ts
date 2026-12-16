import { type Preset, styled, titles } from '../../preset.js';
import { APP, iconColors, icons } from './nodes.js';

/** An iPhone app icon, in points, which are the viewport's CSS pixels. */
const IOS_ICON = 60;
const ICON_COLORS = ['ios-silver', 'ios-green', 'ios-blue'];

const IOS_CSS = `
& { background: linear-gradient(160deg, #f6a6b2, #b39ddb 45%, #6fb7e8); border-radius: 0; }
.xg-group { background: none; }
.xg-group__title { color: rgb(255 255 255 / 80%); font: 600 11px -apple-system, 'SF Pro Text', system-ui, sans-serif; }
.xg-tile {
  align-items: center;
  padding: 0;
  background: none;
  font: 11px -apple-system, 'SF Pro Text', system-ui, sans-serif;
  text-shadow: 0 1px 2px rgb(0 0 0 / 35%);
}
.xg-tile::before {
  content: '';
  flex: none;
  width: 60px;
  height: 60px;
  border-radius: 14px;
  background: linear-gradient(#fdfdfd, #d9dde3);
}
.xg-tile.ios-green::before { background: linear-gradient(#5fe07a, #1fb141); }
.xg-tile.ios-blue::before { background: linear-gradient(#5ac8fa, #0a7aff); }
.ios-dockbar { border-radius: 30px; background: rgb(255 255 255 / 30%); backdrop-filter: blur(20px); }
.ios-dockbar .xg-tile { position: relative; }
.ios-dockbar .xg-tile__title {
  position: absolute;
  inset: auto 3px 4px;
  padding: 2px;
  border-radius: 4px;
  background: rgb(0 0 0 / 75%);
  color: white;
  text-align: center;
}
`;

export const IOS_PRESETS: Preset[] = [
  styled(
    {
      id: 'ios-dock',
      source: 'iPhone home screen: a 4×6 page above a one-row, four-slot dock holding three apps',
      stress:
        'fixed 60pt icon cells spaced evenly: three docked apps keep their size and spread across the dock, and a fourth is accepted up to accepts.max',
      description:
        'The iPhone home screen shows pages of app icons, four columns by six rows, above the Dock, a single row of up to four apps that stays in place as the user swipes between pages. Users press and hold an icon to start editing, then drag it around the page or into or out of the Dock. With three apps in the Dock, iOS spaces them evenly across its width.',
      viewport: { w: 390, h: 844 },
      mechanics: {
        id: 'springboard',
        strategy: 'strip',
        config: { axis: 'y', fill: true, gap: 8, padding: 8, accepts: false },
        children: [
          {
            id: 'ios-page',
            kind: 'group',
            strategy: 'grid',
            config: {
              cols: 4,
              maxRows: 6,
              gap: 24,
              padding: 8,
              cell: { w: IOS_ICON, h: IOS_ICON + 16 },
              justify: 'evenly',
              reorder: true,
              touchScroll: 'hold',
            },
            item: APP,
          },
          {
            id: 'ios-dock',
            kind: 'group',
            strategy: 'grid',
            config: {
              cols: 4,
              maxRows: 1,
              padding: 8,
              cell: { w: IOS_ICON, h: IOS_ICON },
              justify: 'evenly',
              accepts: { max: 4 },
              reorder: true,
              touchScroll: 'hold',
            },
            placement: { size: { h: 100 } },
            item: APP,
          },
        ],
      },
      data: {
        nodes: titles({ 'ios-page': 'Home Screen', 'ios-dock': 'Dock' }),
        children: {
          'ios-page': iconColors(
            icons('ios-app', 8, [
              'Mail',
              'Notes',
              'Maps',
              'Photos',
              'Clock',
              'Weather',
              'Music',
              'Podcasts',
            ]),
            ICON_COLORS,
          ),
          'ios-dock': iconColors(
            icons('ios-dock-app', 3, ['Phone', 'Safari', 'Messages']),
            ICON_COLORS,
          ),
        },
      },
    },
    IOS_CSS,
    { 'ios-dock': 'ios-dockbar' },
  ),
];
