import { type Preset, styled } from '../../preset.js';
import { w } from '../helpers.js';

const EMACS_CSS = `
.xs-zone, [data-affordance] { background: #7f7f7f; }
.xs-pane {
  display: flex;
  flex-direction: column-reverse;
  border: 0;
  background: #fff;
  color: #000;
  font: 12px 'DejaVu Sans Mono', Menlo, monospace;
}
.xs-pane__title { background: #e5e5e5; border-bottom: 0; border-top: 1px solid #bfbfbf; font-weight: normal; }
[data-node]:first-child .xs-pane__title { background: #bfbfbf; }
.xs-pane__title::before { content: '-UUU:---  '; }
`;

export const EMACS_PRESETS: Preset[] = [
  styled(
    {
      id: 'emacs-balanced-past-min',
      source:
        'GNU Emacs with 18 balanced windows made by 17 splits in a wide frame, then narrowed to 1366px',
      stress: 'equal placement.share panes whose floors sum past the frame width',
      description:
        "GNU Emacs divides its frame (the operating system's window) into windows, each showing a buffer. C-x 3 splits the current window into two side by side, and M-x balance-windows makes them all the same width. Emacs will not make a window narrower than window-min-width columns, and refuses a split that would.",
      viewport: { w: 1366, h: 768 },
      mechanics: {
        id: 'emacs',
        strategy: 'strip',
        // Windows size in whole 8px columns.
        config: { axis: 'x', gap: 1, step: 8, fill: true, resizeMode: 'neighbor' },
        item: { hints: { minSize: w(80) } },
      },
      data: {
        children: {
          emacs: Array.from({ length: 18 }, (_, i) => ({
            id: `window-${i}`,
            placement: { share: 1 },
            meta: { title: `*buffer-${i}*` },
          })),
        },
      },
    },
    EMACS_CSS,
  ),
];
