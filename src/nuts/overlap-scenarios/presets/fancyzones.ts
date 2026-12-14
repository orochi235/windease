import { type Preset, titles } from '../../preset.js';
import { palette } from '../helpers.js';

const WIN11_ZONES_CSS = `
.xd-root { background: radial-gradient(ellipse at 60% 115%, #7eb0ff, #1a4fc4 45%, #0b1d5a); }
.xd-snap-zone {
  display: grid;
  place-items: center;
  border: 2px solid rgb(255 255 255 / 55%);
  border-radius: 8px;
  background: rgb(0 103 192 / 25%);
  font: 600 28px 'Segoe UI Variable', 'Segoe UI', system-ui, sans-serif;
}
.xd-palette {
  border: 1px solid rgb(0 0 0 / 20%);
  border-radius: 8px;
  background: #f3f3f3;
  box-shadow: 0 8px 24px rgb(0 0 0 / 35%);
  font: 12px 'Segoe UI Variable', 'Segoe UI', system-ui, sans-serif;
  color: #1b1b1b;
}
.xd-palette__bar { background: none; }
.xd-palette__bar::after { content: '─   ☐   ✕'; margin-left: auto; font-size: 10px; }
.xd-palette__body { background: #fff; }
`;

export const FANCYZONES: Preset = {
  id: 'fancyzones-priority-grid',
  source: 'Windows 11 Snap Layouts / PowerToys FancyZones "priority grid"',
  stress:
    'a window released over a tiled zone fills it, and takes its own size back when dragged off',
  description:
    'PowerToys FancyZones, Microsoft\'s free window-arranging utility for Windows, divides the screen into zones; its "priority grid" template makes three columns. Holding Shift while dragging a window shows the zones, and releasing over one snaps the window to fill it. Windows 11\'s Snap Layouts offer similar arrangements built in.',
  viewport: { w: 960, h: 560 },
  mechanics: {
    id: 'fz-desktop',
    kind: 'zone',
    strategy: 'floating-grid',
    config: {
      inner: { cols: 3, gap: 8, padding: 8 },
      snap: 'fill',
      snapThreshold: 24,
      handleSize: 24,
    },
    children: [
      { id: 'fz-zone-left', kind: 'snap-zone' },
      { id: 'fz-zone-center', kind: 'snap-zone' },
      { id: 'fz-zone-right', kind: 'snap-zone' },
    ],
  },
  data: {
    css: WIN11_ZONES_CSS,
    nodes: titles({ 'fz-zone-left': 'Left', 'fz-zone-center': 'Center', 'fz-zone-right': 'Right' }),
    children: {
      'fz-desktop': [
        palette('fz-edge', 'Edge', 300, 220),
        palette('fz-code', 'VS Code', 280, 200, { snapCorners: ['top-left', 'top-right'] }),
      ],
    },
  },
};
