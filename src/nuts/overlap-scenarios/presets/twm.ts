import type { Preset } from '../../preset.js';
import { BAR, WINDOW_ITEM, win } from '../helpers.js';

const TWM_CSS = `
.xd-root { background: repeating-conic-gradient(#000 0 25%, #fff 0 50%) 0 0 / 2px 2px; }
.xd-window {
  border: 2px solid #000;
  box-shadow: none;
  background: #fff;
  font: bold 12px Helvetica, Arial, sans-serif;
  color: #000;
}
.xd-window__bar { gap: 8px; background: #fff; border-bottom: 2px solid #000; }
.xd-window__bar::after {
  content: '';
  flex: 1;
  height: 10px;
  background: repeating-linear-gradient(#000 0 1px, #fff 1px 2px);
}
.xd-window__glyph { order: 1; }
.xd-window__body { font: 12px 'DejaVu Sans Mono', monospace; color: #000; }
.xd-icon, .xd-icon--window {
  justify-content: flex-start;
  align-items: center;
  padding: 0 6px;
  border: 1px solid #000;
  background: #fff;
  font: bold 12px Helvetica, Arial, sans-serif;
}
`;

export const TWM_ICON_MANAGER: Preset = {
  id: 'twm-icon-manager',
  source: 'X11 twm with an icon manager: iconified xterms listed as one-line entries',
  stress: 'icon size far from the window size; eight initially iconified xterms in the icon box',
  description:
    'twm is the classic minimal window manager for the X Window System. It can show an icon manager, a small window listing each application window as one line of text; with it, iconified windows can leave the desktop entirely and come back with a click on their line. Small programs like xclock and xload stay open in a corner of the screen. In this demo, the icon manager lists only iconified windows, and restoring a window removes its line.',
  viewport: { w: 1024, h: 768 },
  mechanics: {
    id: 'twm-root',
    kind: 'zone',
    strategy: 'desktop-grid',
    config: {
      minimize: 'icon',
      iconWidth: 160,
      iconHeight: 20,
      inner: { cols: 1, cell: { w: 160, h: 20 }, gap: 0, padding: 0 },
      drag: true,
      clamp: 'bar',
      handleSize: BAR,
      raise: 'click',
      minimizable: true,
      resizable: true,
    },
    item: WINDOW_ITEM,
  },
  data: {
    css: TWM_CSS,
    children: {
      'twm-root': [
        win('twm-xclock', 'xclock', 164, 164, { x: 850, y: 10 }),
        win('twm-xload', 'xload', 164, 100, { x: 850, y: 190 }),
        ...Array.from({ length: 12 }, (_, i) =>
          win(`twm-xterm-${i + 1}`, `xterm ${i + 1}`, 484, 316, {
            x: 170 + i * 20,
            y: 40 + i * 20,
            minimized: i % 3 !== 0,
          }),
        ),
      ],
    },
  },
};
