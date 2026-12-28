import type { Preset } from '../../preset.js';
import { BAR, icon, WINDOW_ITEM, win } from '../helpers.js';

const WIN31_MINIMIZED = [
  'Clock',
  'Calculator',
  'Cardfile',
  'Calendar',
  'Notepad',
  'Write',
  'Paintbrush',
  'Terminal',
  'Recorder',
  'Character Map',
  'Media Player',
  'Sound Recorder',
  'Solitaire',
  'Minesweeper',
  'Reversi',
];

const WIN31_CSS = `
.xd-root { background: #c0c0c0; }
.xd-window {
  border: 1px solid #000;
  box-shadow: 0 0 0 3px #c0c0c0, 0 0 0 4px #000;
  background: #fff;
  font: bold 12px 'MS Sans Serif', 'Microsoft Sans Serif', Arial, sans-serif;
  color: #000;
}
.xd-window__bar { background: #000080; color: #fff; border-bottom: 1px solid #000; }
.xd-window__title { margin-inline: auto; }
.xd-window__glyph {
  align-self: stretch;
  display: grid;
  place-items: center;
  background: #c0c0c0;
  color: #000;
  border-left: 1px solid #000;
  box-shadow: inset -2px -2px #808080, inset 1px 1px #fff;
}
.xd-window__body { font-weight: normal; color: #000; }
.xd-icon, .xd-icon--window {
  flex-direction: column;
  align-items: center;
  border: 0;
  background: none;
  font: 11px 'MS Sans Serif', 'Microsoft Sans Serif', Arial, sans-serif;
  color: #000;
}
.xd-icon::before {
  content: '';
  width: 30px;
  height: 24px;
  margin-bottom: 3px;
  border: 1px solid #000;
  background: linear-gradient(#000080 0 6px, #fff 6px);
}
`;

export const WIN31_ICONS: Preset = {
  id: 'win31-minimized-icons',
  source: 'Windows 3.1 Program Manager with a row of minimized application icons',
  stress: 'icon layer fills past one row, and minimized windows join it after the real icons',
  description:
    'Windows 3.1 runs programs in overlapping windows over the Program Manager, whose program groups hold the icons that start them. Minimizing a window turns it into a labeled icon along the bottom of the screen, and further icons line up beside it. In this demo a single click restores the window where it was.',
  viewport: { w: 640, h: 480 },
  mechanics: {
    id: 'win31-desktop',
    kind: 'zone',
    strategy: 'desktop-grid',
    config: {
      minimize: 'icon',
      iconWidth: 72,
      iconHeight: 56,
      inner: { cols: 8, cell: { w: 72, h: 56 }, gap: 4, padding: 4 },
      iconFrom: 'bottom-left',
      drag: true,
      clamp: 'bar',
      handleSize: BAR,
      raise: 'click',
      minimizable: true,
      resizable: true,
      edgeSize: 4,
    },
    item: WINDOW_ITEM,
  },
  data: {
    css: WIN31_CSS,
    children: {
      'win31-desktop': [
        icon('win31-recycle', 'Main', 72, 56),
        win('win31-progman', 'Program Manager', 460, 270, { x: 20, y: 65 }),
        win('win31-filemgr', 'File Manager', 420, 240, { x: 140, y: 110 }),
        ...WIN31_MINIMIZED.map((title, i) =>
          win(`win31-app-${i + 1}`, title, 300, 200, {
            x: 60 + i * 8,
            y: 60 + i * 8,
            minimized: true,
          }),
        ),
      ],
    },
  },
};
