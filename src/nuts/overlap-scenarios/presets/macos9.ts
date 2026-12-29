import type { Preset } from '../../preset.js';
import { BAR, icon, WINDOW_ITEM, win } from '../helpers.js';

const MACOS9_CSS = `
.xd-root { background: #6666a8; }
.xd-window {
  border: 1px solid #000;
  background: #ddd;
  box-shadow: 1px 1px 0 #333;
  font: bold 12px Charcoal, Chicago, Geneva, 'Helvetica Neue', sans-serif;
  color: #000;
}
.xd-window__bar {
  background:
    repeating-linear-gradient(#fff 0 1px, #999 1px 2px) 6px 4px / calc(100% - 32px) 11px no-repeat,
    #ddd;
  border-bottom: 1px solid #888;
}
.xd-window__title { margin-inline: auto; padding: 0 6px; background: #ddd; }
[data-affordance-hit^="desktop:minimize:"][aria-label^="minimize "]::before,
[data-affordance-hit^="desktop:minimize:"][aria-label^="restore "]::before { background: #ddd; }
[data-affordance-hit^="desktop:minimize:"][aria-label^="restore "]::before {
  content: "▢";
  position: absolute;
  inset: 0;
  display: grid;
  place-items: center;
  pointer-events: none;
}
.xd-window__body { margin: 0 5px 5px; background: #fff; border: 1px solid #777; font-weight: normal; }
.xd-icon {
  flex-direction: column;
  align-items: center;
  background: none;
  font: 11px Geneva, 'Helvetica Neue', sans-serif;
  text-shadow: 0 0 3px #fff, 0 0 3px #fff;
}
.xd-icon::before {
  content: '';
  width: 34px;
  height: 24px;
  margin-bottom: 4px;
  border: 1px solid #000;
  border-radius: 2px;
  background: linear-gradient(#f4f4f4, #aaa);
}
`;

export const MACOS9_WINDOWSHADE: Preset = {
  id: 'macos9-windowshade',
  source: 'Mac OS 9.2 Platinum desktop with WindowShade',
  stress: 'shaded windows keep x, y and w and drop to a title bar; a palette shorter than the bar',
  description:
    'The Mac OS 9 desktop shows disk and Trash icons down the right side and overlapping windows, which the user drags by the title bar and resizes from the bottom-right corner. WindowShade, a double-click on the title bar or a click on its collapse box, rolls a window up so only its title bar stays where it was, and doing it again rolls it back down. Small floating palettes, such as the Application Switcher torn off the application menu, sit over the windows.',
  viewport: { w: 640, h: 480 },
  mechanics: {
    id: 'mac-desktop',
    kind: 'zone',
    strategy: 'desktop-grid',
    config: {
      minimize: 'shade',
      shadeHeight: BAR,
      // The disks and Trash, one column down the right edge.
      inner: { cols: 1, cell: { w: 64, h: 64 }, gap: 12, padding: 12 },
      iconFrom: 'top-right',
      drag: true,
      clamp: 'bar',
      handleSize: BAR,
      raise: 'click',
      minimizable: true,
      resizable: ['se'],
      edgeSize: 4,
    },
    item: WINDOW_ITEM,
  },
  data: {
    css: MACOS9_CSS,
    children: {
      'mac-desktop': [
        icon('mac-hd', 'Macintosh HD'),
        icon('mac-trash', 'Trash'),
        win('mac-finder', 'Macintosh HD', 360, 240, { x: 40, y: 40 }),
        win('mac-simpletext', 'Read Me — SimpleText', 300, 260, {
          x: 180,
          y: 110,
          minimized: true,
        }),
        win('mac-calculator', 'Calculator', 120, 150, { x: 480, y: 60 }),
        // The Application Switcher tear-off is a 16px strip, under the 20px bar.
        win('mac-app-switcher', 'Application Switcher', 180, 16, {
          x: 420,
          y: 440,
          minimized: true,
          layer: 'top',
        }),
        win('mac-notepad', 'Note Pad', 220, 200, { x: 100, y: 200 }),
      ],
    },
  },
};
