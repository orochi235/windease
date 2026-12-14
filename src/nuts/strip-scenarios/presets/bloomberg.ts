import { type Preset, styled, titles } from '../../preset.js';
import { w } from '../helpers.js';

const BLOOMBERG_CSS = `
.xs-zone, [data-affordance] { background: #262626; }
.xs-pane {
  border: 1px solid #333;
  background: repeating-linear-gradient(#000 0 18px, #0b0b0b 18px 36px);
  color: #fb8b1e;
  font: 13px Consolas, Menlo, monospace;
}
.xs-pane__title {
  background: #1c1c1c;
  border-bottom: 1px solid #fb8b1e;
  color: #fb8b1e;
  text-transform: uppercase;
}
.xs-pane__title::after { content: ' <GO>'; color: #fff; }
`;

export const BLOOMBERG_PRESETS: Preset[] = [
  styled(
    {
      id: 'bloomberg-four-panel',
      source: 'Bloomberg Terminal classic four-panel screen on a 1280×1024 monitor',
      stress:
        'panel floors sum past the container on both axes, so every seam is pinned at both ends',
      description:
        'The Bloomberg Terminal traditionally shows four panels on each screen, two by two, and each panel runs its own function, such as a quote monitor, a news feed or a chart, independently of the others. A user types a function code into a panel to change what it shows. The panels are designed for the large monitors trading desks use, and four of them at a readable size do not fit on a smaller screen.',
      viewport: { w: 1280, h: 1024 },
      mechanics: {
        id: 'bbg',
        strategy: 'strip',
        config: { axis: 'y', gap: 4, fill: true, resizeMode: 'neighbor', overshoot: 'destroy' },
        children: [1, 2].map((row) => ({
          id: `bbg-row-${row}`,
          strategy: 'strip',
          config: { axis: 'x', gap: 4, fill: true, resizeMode: 'neighbor', overshoot: 'destroy' },
          hints: { minSize: { w: 0, h: 540 } },
          children: [1, 2].map((col) => {
            const n = (row - 1) * 2 + col;
            return { id: `bbg-${n}`, hints: { minSize: w(660) } };
          }),
        })),
      },
      data: {
        nodes: titles({
          'bbg-1': 'Panel 1',
          'bbg-2': 'Panel 2',
          'bbg-3': 'Panel 3',
          'bbg-4': 'Panel 4',
        }),
      },
    },
    BLOOMBERG_CSS,
  ),
];
