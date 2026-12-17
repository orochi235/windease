import { type Preset, styled } from '../../preset.js';
import { w } from '../helpers.js';

/** One terminal character cell. */
const TMUX_CELL = 8;

const TMUX_CSS = `
& { width: fit-content; font: 12px 'DejaVu Sans Mono', Menlo, monospace; background: #00b000; }
&::after {
  content: '[0] 0:bash*  1:vim-  2:htop';
  display: block;
  position: sticky;
  inset-inline-start: 0;
  width: max-content;
  padding: 0 4px;
  background: #00b000;
  color: #000;
}
.xs-zone { background: #000; }
[data-affordance] { background: #444; }
.xs-pane { border: 0; background: #000; color: #ccc; font: inherit; }
.xs-pane__title { background: none; border: 0; color: #0c0; font-weight: normal; }
`;

const TMUX_ZOOMED_CSS = `
& { width: fit-content; font: 12px 'DejaVu Sans Mono', Menlo, monospace; background: #00b000; }
&::after {
  content: '[0] 0:dev*';
  display: block;
  position: sticky;
  inset-inline-start: 0;
  width: max-content;
  padding: 0 4px;
  background: #00b000;
  color: #000;
}
&[data-xs-zoomed]::after { content: '[0] 0:dev*Z'; }
.xs-zone { background: #000; }
[data-affordance] { background: #444; }
.xs-pane { border: 0; background: #000; color: #ccc; font: inherit; }
.xs-pane__title { background: none; border: 0; color: #0c0; font-weight: normal; }
`;

export const TMUX_PRESETS: Preset[] = [
  styled(
    {
      id: 'tmux-even-horizontal-40',
      source: 'tmux select-layout even-horizontal with 40 panes on a 1366px-wide terminal',
      stress:
        'one-cell borders and spare 8px cells distributed from the leading pane, with only the partial cell at the end',
      description:
        'tmux runs several shell sessions inside one terminal window, dividing it into panes separated by one-character borders. The even-horizontal layout (select-layout even-horizontal) lines every pane up side by side at equal width. Users resize panes with resize-pane or, with mouse mode on, by dragging a border; when a split would leave a pane too small, tmux refuses it with "no space for new pane".',
      viewport: { w: 1366, h: 768 },
      mechanics: {
        id: 'tmux',
        strategy: 'strip',
        // Sizes and borders in character cells, 8px wide.
        config: { axis: 'x', gap: TMUX_CELL, step: TMUX_CELL, fill: true, resizeMode: 'neighbor' },
        item: { hints: { minSize: w(TMUX_CELL) } },
      },
      data: {
        children: {
          tmux: Array.from({ length: 40 }, (_, i) => ({
            id: `pane-${i}`,
            meta: { title: `%${i}` },
          })),
        },
      },
    },
    TMUX_CSS,
  ),
  styled(
    {
      id: 'tmux-zoomed',
      source:
        'tmux with one of three panes zoomed (resize-pane -Z, prefix-z), on a 1366px-wide terminal',
      stress:
        'a zoomed pane fills the window while its siblings are withheld, keeping the sizes they return to',
      description:
        'tmux can zoom one pane to fill its whole window with resize-pane -Z, bound to prefix z, and the same keys unzoom it. The other panes keep running and keep their sizes, hidden until the zoom ends, and the status line marks the window with a Z. Here an editor between two shells is zoomed.',
      viewport: { w: 1366, h: 768 },
      mechanics: {
        id: 'tmux-z',
        strategy: 'strip',
        config: {
          axis: 'x',
          gap: TMUX_CELL,
          step: TMUX_CELL,
          fill: true,
          resizeMode: 'neighbor',
          zoom: 'tz-vim',
        },
        item: { hints: { minSize: w(TMUX_CELL) } },
      },
      data: {
        children: {
          'tmux-z': [
            {
              id: 'tz-shell',
              meta: { title: '%0 bash' },
              placement: { size: { w: 40 * TMUX_CELL } },
            },
            { id: 'tz-vim', meta: { title: '%1 vim' }, placement: { size: { w: 80 * TMUX_CELL } } },
            { id: 'tz-logs', meta: { title: '%2 tail' } },
          ],
        },
      },
    },
    TMUX_ZOOMED_CSS,
  ),
];
