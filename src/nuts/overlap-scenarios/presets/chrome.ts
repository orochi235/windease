import type { Preset } from '../../preset.js';
import { tab } from '../helpers.js';

const CHROME_CSS = `
.xd-stack { background: #fff; }
.xd-tabs { gap: 0; padding: 6px 8px 0; box-sizing: border-box; background: #dee1e6; }
.xd-tab { border-radius: 8px 8px 0 0; background: none; }
.xd-tab:has([aria-selected='true']) { background: #fff; }
.xd-tab__label { color: #5f6368; font: 12px 'Segoe UI', system-ui, sans-serif; }
.xd-tab__label[aria-selected='true'] { color: #202124; box-shadow: none; }
.xd-tab__action { color: #5f6368; }
.xd-page { font: 13px system-ui, sans-serif; color: #202124; }
`;

export const CHROME_150_TABS: Preset = {
  id: 'chrome-150-tabs',
  source: 'Chrome with 150 tabs in one window, the last tab active',
  stress: 'a long stack, active tab last; closing it falls back rather than leaving nothing',
  description:
    "Chrome keeps a window's tabs in a strip across the top and shows only the active tab's page below it. With 150 tabs open, the scrolling strip keeps the active tab visible. Closing the active tab makes its previous neighbor active.",
  viewport: { w: 1024, h: 640 },
  mechanics: {
    id: 'chrome-window',
    kind: 'tabs',
    strategy: 'stack',
    config: { headerSize: 34, activeId: 'chrome-tab-150', fallback: 'prev' },
  },
  data: {
    css: CHROME_CSS,
    children: {
      'chrome-window': Array.from({ length: 150 }, (_, i) =>
        tab(`chrome-tab-${i + 1}`, `Tab ${i + 1}`),
      ),
    },
  },
};
