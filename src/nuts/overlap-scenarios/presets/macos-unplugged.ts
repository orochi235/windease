import type { Preset } from '../../preset.js';
import { BAR, WINDOW_ITEM, win } from '../helpers.js';

const MACOS_CSS = `
.xd-root { background: linear-gradient(160deg, #3c6ed6, #8e5bd0 55%, #e9869a); }
.xd-window {
  border: 1px solid rgb(0 0 0 / 25%);
  border-radius: 10px;
  background: #fff;
  box-shadow: 0 12px 32px rgb(0 0 0 / 35%);
  font: 13px -apple-system, 'SF Pro Text', 'Helvetica Neue', sans-serif;
  color: #222;
}
.xd-window__bar { background: #ececec; border-bottom: 1px solid #d0d0d0; font-weight: 600; }
.xd-window__bar::before,
.xd-window__bar::after { content: ''; flex: none; width: 52px; height: 12px; }
.xd-window__bar::before {
  background:
    radial-gradient(circle at 6px 6px, #ff5f57 5px, #0000 5.5px),
    radial-gradient(circle at 26px 6px, #febc2e 5px, #0000 5.5px),
    radial-gradient(circle at 46px 6px, #28c840 5px, #0000 5.5px);
}
.xd-window__body { color: #999; }
`;

export const UNPLUGGED_MONITOR: Preset = {
  id: 'unplugged-second-monitor',
  source: 'macOS laptop after its external displays unplug: windows saved on the lost screens',
  stress: 'saved positions entirely outside the container, left and right of it',
  description:
    "A MacBook that was used with external monitors, now unplugged, running apps that remember where their windows last were. Windows saved on the missing screens have positions far to the left or right of the laptop's own display. The apps keep those saved positions, and macOS pulls each window back onto the laptop's screen, where it fits, so none is left where the user cannot reach it.",
  viewport: { w: 1280, h: 800 },
  mechanics: {
    id: 'laptop-display',
    kind: 'zone',
    strategy: 'desktop',
    config: { drag: true, handleSize: BAR, raise: 'click', clamp: 'all', resizable: true },
    item: WINDOW_ITEM,
  },
  data: {
    css: MACOS_CSS,
    children: {
      'laptop-display': [
        win('mon-mail', 'Mail', 900, 600, { x: 120, y: 80 }),
        win('mon-slack', 'Slack', 1000, 700, { x: 1920, y: 60 }),
        win('mon-xcode', 'Xcode', 1600, 1000, { x: -1800, y: 40 }),
        win('mon-terminal', 'Terminal', 700, 440, { x: 1100, y: 500 }),
      ],
    },
  },
};
