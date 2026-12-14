import type { Preset } from '../../preset.js';
import { BAR, WINDOW_ITEM, win } from '../helpers.js';

const AMIGA_CSS = `
.xd-root { background: #000; }
.xd-window {
  border: 0;
  box-shadow: 0 -2px 0 #000;
  font: 12px Topaz, 'Topaz New', 'Courier New', monospace;
}
.xd-window__bar { border-bottom: 0; font-weight: bold; }
.xd-window__body { color: inherit; }
.xd-window__bar::after { content: '▣'; width: 20px; text-align: center; }
.amiga-wb { background: #0055aa; color: #fff; }
.amiga-wb .xd-window__bar { background: #fff; color: #0055aa; }
.amiga-wb .xd-window__body { color: #ff8800; }
.amiga-dpaint { background: #000; color: #fff; }
.amiga-dpaint .xd-window__bar { background: #aaa; color: #000; }
.amiga-dpaint .xd-window__body { box-shadow: inset 0 -28px #555; }
.amiga-term { background: #222; color: #fff; }
.amiga-term .xd-window__bar { background: #888; color: #fff; }
`;

export const AMIGA_SCREENS: Preset = {
  id: 'amiga-workbench-screens',
  source: 'AmigaOS 3.1: Workbench and two application screens, front screens dragged down',
  stress: 'full-width screens stacked in z, each pulled down to reveal the one behind',
  description:
    "AmigaOS gives each full-screen program its own screen, a whole display with its own resolution and colors, and stacks the screens one in front of another. Dragging a screen's title bar downward slides the whole screen down to reveal the ones behind it; whatever of it passes the bottom of the display is not shown, and no screen goes above the top. A button at the right of the title bar sends a screen to the back or brings it to the front.",
  viewport: { w: 640, h: 256 },
  mechanics: {
    id: 'amiga-display',
    kind: 'zone',
    strategy: 'desktop',
    // A screen slides only up and down, never above the display's top, and what hangs below is not shown.
    config: { drag: 'y', handleSize: BAR, clamp: 'bar', overflowMode: 'clip', controls: ['depth'] },
    item: WINDOW_ITEM,
  },
  data: {
    css: AMIGA_CSS,
    nodes: {
      'amiga-workbench': { className: 'amiga-wb' },
      'amiga-dpaint': { className: 'amiga-dpaint' },
      'amiga-term': { className: 'amiga-term' },
    },
    children: {
      'amiga-display': [
        win('amiga-workbench', 'Workbench Screen', 640, 256, { x: 0, y: 0 }),
        win('amiga-dpaint', 'Deluxe Paint IV', 640, 256, { x: 0, y: 70 }),
        win('amiga-term', 'NComm', 640, 256, { x: 0, y: 180 }),
      ],
    },
  },
};
