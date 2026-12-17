import { type Preset, type PresetNode, styled } from '../../preset.js';
import { w } from '../helpers.js';

const FIREFOX_TAB_MIN = 76;
const FIREFOX_TAB_MAX = 225;
const PINNED_WIDTH = 40;
const PINNED_COUNT = 3;
const PINNED_EXTENT = PINNED_WIDTH * PINNED_COUNT;
const PINNED_STRIP = 'firefox-pinned';
const FIREFOX_TAB = { hints: { minSize: w(FIREFOX_TAB_MIN), maxSize: w(FIREFOX_TAB_MAX) } };
const firefoxTab = (i: number): PresetNode => ({ id: `tab-${i}`, meta: { title: `Tab ${i}` } });
/** A tab the user pinned, which Firefox draws icon-sized. */
const firefoxPinned = (i: number): PresetNode => ({
  id: `pinned-${i}`,
  kind: 'pinned-tab',
  hints: { minSize: w(PINNED_WIDTH), maxSize: w(PINNED_WIDTH) },
  meta: { title: `Pinned ${i}` },
});

const FIREFOX_CSS = `
& { width: fit-content; }
.xs-zone { background: #f0f0f4; }
[data-affordance] { background: none; }
.xs-pane {
  border: solid #0000;
  border-width: 4px 2px;
  border-radius: 8px;
  background: none;
  background-clip: padding-box;
  color: #15141a;
  font: 12px system-ui, sans-serif;
}
.xs-pane[aria-selected='true'] { background-color: #fff; }
.xs-pane[aria-selected] { padding: 0; text-align: start; }
.xs-pane[aria-selected='false']:hover { background-color: #e0e0e6; }
.xs-pane__title { display: block; padding: 8px 8px; background: none; border: 0; font-weight: normal; }
.xs-pane__title::before { content: '◍ '; color: #5b5b66; }
/* Pinned tabs stay put while the rest scroll under them. */
&:not([data-xs-zoomed]):has([data-node="${PINNED_STRIP}"]) { scroll-padding-inline-start: ${PINNED_EXTENT}px; }
[data-node="${PINNED_STRIP}"] { background: #f0f0f4; }
.ff-pinned .xs-pane__title { font-size: 0; }
.ff-pinned .xs-pane__title::before { font-size: 14px; }
`;

export const FIREFOX_PRESETS: Preset[] = [
  styled(
    {
      id: 'firefox-100-tabs',
      source: 'Firefox tab strip with 3 pinned tabs and 97 tabs at the default 76px minimum width',
      stress: 'floors far past the container under scroll mode, with a per-tab maximum width',
      description:
        "Firefox's tab strip runs along the top of the window: pinned tabs, shown as small icon-only tabs, sit at the left, and ordinary tabs follow. Tabs shrink as more open, down to a minimum width; past that the strip scrolls sideways, with arrow buttons at its ends. Users click a tab to switch to it and drag tabs to reorder them.",
      viewport: { w: 1280, h: 40 },
      mechanics: {
        id: 'firefox',
        strategy: 'strip',
        config: {
          axis: 'x',
          overflowMode: 'scroll',
          resizable: false,
          reorder: true,
          touchScroll: 'hold',
          accepts: { kinds: ['panel'] },
        },
        item: FIREFOX_TAB,
        children: [
          {
            id: PINNED_STRIP,
            strategy: 'strip',
            placement: { size: { w: PINNED_EXTENT }, sticky: true, pinned: 0 },
            hints: { minSize: w(PINNED_EXTENT) },
            lock: { move: true },
            config: {
              axis: 'x',
              fill: true,
              resizable: false,
              reorder: true,
              touchScroll: 'hold',
              accepts: { kinds: ['pinned-tab'] },
            },
          },
        ],
      },
      data: {
        children: {
          [PINNED_STRIP]: Array.from({ length: PINNED_COUNT }, (_, i) => firefoxPinned(i + 1)),
          firefox: Array.from({ length: 97 }, (_, i) => firefoxTab(i + 1)),
        },
      },
    },
    FIREFOX_CSS,
    {
      'pinned-1': 'ff-pinned',
      'pinned-2': 'ff-pinned',
      'pinned-3': 'ff-pinned',
      'tab-5': 'ff-initial',
    },
  ),
  styled(
    {
      id: 'firefox-3-tabs',
      source: 'Firefox tab strip with three tabs on a 1280px window, tabs capped at 225px',
      stress:
        'unconstrained panes with a maxSize and plenty of room: the cap is the only thing holding them',
      description:
        'With only a few tabs open, Firefox gives each tab its full width of about 225 pixels and leaves the rest of the tab strip empty rather than stretching tabs to fill it. Tabs start to shrink only once more are open than fit at that width.',
      viewport: { w: 1280, h: 40 },
      mechanics: {
        id: 'firefox-few',
        strategy: 'strip',
        config: {
          axis: 'x',
          fill: true,
          justify: 'start',
          resizable: false,
          reorder: true,
          touchScroll: 'hold',
        },
        item: FIREFOX_TAB,
      },
      data: { children: { 'firefox-few': [1, 2, 3].map(firefoxTab) } },
    },
    FIREFOX_CSS,
    { 'tab-1': 'ff-initial' },
  ),
];
