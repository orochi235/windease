import type { Preset } from '../../preset.js';
import { BAR, utility, WINDOW_ITEM, win } from '../helpers.js';

const GIMP_CSS = `
.xd-root { background: #2e3436; }
.xd-window {
  border: 1px solid #1c1c1a;
  border-radius: 5px 5px 0 0;
  background: #edeceb;
  font: 12px Ubuntu, Cantarell, 'DejaVu Sans', sans-serif;
  color: #3c3c3c;
}
.xd-window__bar {
  background: linear-gradient(#57564f, #3c3b37);
  color: #dfdbd2;
  font-weight: bold;
  border-bottom: 1px solid #1c1c1a;
}
.gimp-image .xd-window__body {
  margin: 4px;
  background: repeating-conic-gradient(#999 0 25%, #666 0 50%) 0 0 / 16px 16px;
  color: #eee;
}
.gimp-toolbox .xd-window__body {
  background:
    repeating-linear-gradient(90deg, #0000 0 26px, #c4c2bf 26px 28px),
    repeating-linear-gradient(#0000 0 26px, #c4c2bf 26px 28px),
    #edeceb;
}
`;

export const GIMP_MULTIWINDOW: Preset = {
  id: 'gimp-2.8-multi-window',
  source: 'GIMP 2.8 multi-window mode: image windows under the Toolbox and dock utility windows',
  stress: 'two window classes — utility windows must stay above every image window',
  description:
    'GIMP 2.8 in multi-window mode, its default, opens every image in its own window and keeps the Toolbox and the docked dialogs, such as Layers, Channels and Paths, in separate utility windows. GIMP asks the window manager to keep those utility windows above the image windows, so clicking an image brings it forward but not over the Toolbox.',
  viewport: { w: 800, h: 600 },
  mechanics: {
    id: 'gimp-desktop',
    kind: 'zone',
    strategy: 'desktop',
    config: { drag: true, clamp: 'bar', handleSize: BAR, raise: 'click', resizable: true },
    item: WINDOW_ITEM,
    // GIMP's own utility windows, which it asks the window manager to keep above the images.
    children: [
      utility('gimp-toolbox', 150, 520, { x: 8, y: 20 }),
      utility('gimp-layers', 190, 520, { x: 600, y: 20 }),
    ],
  },
  data: {
    css: GIMP_CSS,
    nodes: {
      'gimp-layers': { meta: { title: 'Layers, Channels, Paths' } },
      'gimp-img-1': { className: 'gimp-image' },
      'gimp-img-2': { className: 'gimp-image' },
      'gimp-img-3': { className: 'gimp-image' },
      'gimp-toolbox': { meta: { title: 'Toolbox' }, className: 'gimp-toolbox' },
    },
    children: {
      'gimp-desktop': [
        win('gimp-img-1', 'wilber.xcf', 440, 340, { x: 170, y: 30 }),
        win('gimp-img-2', 'photo.jpg', 480, 380, { x: 220, y: 90 }),
        win('gimp-img-3', 'untitled-1', 360, 300, { x: 280, y: 180 }),
      ],
    },
  },
};
