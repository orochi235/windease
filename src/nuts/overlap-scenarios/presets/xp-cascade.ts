import type { Preset } from '../../preset.js';
import { BAR, WINDOW_ITEM, win } from '../helpers.js';

const XP_CSS = `
.xd-root { background: linear-gradient(#2d6fd6, #a9cdf5 58%, #6aa843 58.5%, #2f6e1b); }
.xd-window {
  border: 3px solid #0831d9;
  border-top: 0;
  border-radius: 7px 7px 0 0;
  background: #ece9d8;
  font: 11px Tahoma, Verdana, sans-serif;
  color: #000;
}
.xd-window__bar {
  background: linear-gradient(#3d95ff, #0058ee 20%, #0053e7 75%, #0a47c9);
  color: #fff;
  font: bold 12px 'Trebuchet MS', Tahoma, sans-serif;
  text-shadow: 1px 1px #0f1089;
  border-bottom: 0;
}
.xd-window__body {
  background: linear-gradient(90deg, #7a96df 0 90px, #fff 90px);
  color: #444;
  padding-left: 98px;
}
`;

const STEP = 24;
const SLOTS = 18;

export const CASCADE_200: Preset = {
  id: 'cascade-200-windows',
  source: 'Windows XP Explorer after 200 "New Window" commands, each cascaded',
  stress: '200 cascading windows wrap back to the top left every 18 windows',
  description:
    'Windows XP places each new window a little below and to the right of the previous one, keeping title bars visible within each run of the cascade. When the next window would run off the screen, the cascade starts again at the top left and later windows cover earlier ones. In this demo, 200 Explorer windows share 18 cascade positions on a 1024×768 screen.',
  viewport: { w: 1024, h: 768 },
  mechanics: {
    id: 'cascade-desktop',
    kind: 'zone',
    strategy: 'desktop',
    config: {
      cascade: STEP,
      wrap: true,
      drag: true,
      clamp: 'bar',
      handleSize: BAR,
      raise: 'click',
    },
    item: WINDOW_ITEM,
  },
  data: {
    css: XP_CSS,
    children: {
      'cascade-desktop': Array.from({ length: 200 }, (_, i) => {
        const offset = (i % SLOTS) * STEP;
        return win(`cascade-${i + 1}`, `My Computer (${i + 1})`, 480, 360, {
          x: offset,
          y: offset,
        });
      }),
    },
  },
};
