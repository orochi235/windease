import type { Preset } from '../../preset.js';
import { BAR, WINDOW_ITEM, win } from '../helpers.js';

const FIGMA_CSS = `
.xd-root { background: #e5e5e5; }
.xd-window {
  border: 0;
  background: none;
  box-shadow: none;
  font: 11px Inter, system-ui, sans-serif;
  color: #8c8c8c;
}
.xd-window__bar { background: none; border-bottom: 0; padding: 0; align-items: flex-end; }
.xd-window__body { background: #fff; color: #c4c4c4; box-shadow: 0 0 0 1px rgb(0 0 0 / 8%); }
`;

export const FIGMA_CANVAS: Preset = {
  id: 'figma-canvas',
  source: 'Figma / Miro infinite canvas: frames scattered around the origin',
  stress: 'negative coordinates and frames thousands of pixels outside the viewport',
  description:
    'Figma and Miro present an infinite canvas: frames (screens, diagrams, boards) sit anywhere around a starting point, including far above and to the left of it. Users pan and zoom across the canvas and drag frames anywhere, so most of a file lies well outside what is on screen at any moment.',
  viewport: { w: 1440, h: 900 },
  mechanics: {
    id: 'figma-canvas',
    kind: 'zone',
    strategy: 'desktop',
    // No raise: selecting a frame leaves its place in the layer order.
    config: { drag: true, handleSize: BAR, overflowMode: 'scroll' },
    item: WINDOW_ITEM,
  },
  data: {
    css: FIGMA_CSS,
    children: {
      'figma-canvas': [
        win('figma-cover', 'Cover', 1440, 960, { x: -4200, y: -2600 }),
        win('figma-flows', 'User flows', 3200, 1800, { x: -1600, y: -400 }),
        win('figma-mobile', 'iPhone 15 — Home', 393, 852, { x: 120, y: 40 }),
        win('figma-desktop', 'Desktop — Home', 1440, 1024, { x: 640, y: 40 }),
        win('figma-archive', 'Archive', 2400, 1600, { x: 18000, y: 12000 }),
      ],
    },
  },
};
