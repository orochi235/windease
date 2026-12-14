import { type Preset, styled, titles } from '../../preset.js';
import { w } from '../helpers.js';

const XCODE_CSS = `
.xs-zone, [data-affordance] { background: #d5d5d5; }
.xs-pane { border: 0; background: #ececec; color: #222; font: 12px -apple-system, 'SF Pro Text', system-ui, sans-serif; }
.xs-pane__title { background: none; border-bottom: 1px solid #d5d5d5; color: #6e6e6e; font-weight: 500; }
.xs-pane.xc-code { background: linear-gradient(90deg, #f7f7f7 0 44px, #fff 44px); }
.xc-code .xs-pane__title { background: #f6f6f6; color: #222; font-family: 'SF Mono', Menlo, monospace; }
`;

export const XCODE_PRESETS: Preset[] = [
  styled(
    {
      id: 'xcode-restored-on-laptop',
      source: 'Xcode 15 window state saved on a 5K display and restored on a 1280×800 MacBook Air',
      stress: 'stored widths sum to twice the container, so every pane is squeezed before any drag',
      description:
        "Xcode's project window puts the Navigator (files, search results, issues) on the left, the source editor in the middle and the Inspector (settings for whatever is selected) on the right; users drag the dividers to resize and use toolbar buttons to show or hide the side areas. Xcode saves each project's window layout and restores it when the project reopens, so a layout saved on a 5K display comes back on a 13-inch MacBook Air with widths meant for a screen twice as wide.",
      viewport: { w: 1280, h: 800 },
      mechanics: {
        id: 'xcode',
        strategy: 'strip',
        config: { axis: 'x', gap: 1, resizeMode: 'neighbor' },
        children: [
          {
            id: 'xc-navigator',
            placement: { size: { w: 400 } },
            hints: { minSize: w(200) },
          },
          {
            id: 'xc-editor',
            placement: { size: { w: 1800 } },
            hints: { minSize: w(300) },
          },
          {
            id: 'xc-inspector',
            placement: { size: { w: 360 } },
            hints: { minSize: w(260) },
          },
        ],
      },
      data: {
        nodes: titles({
          'xc-navigator': 'Navigator',
          'xc-editor': 'Editor',
          'xc-inspector': 'Inspector',
        }),
      },
    },
    XCODE_CSS,
    { 'xc-editor': 'xc-code' },
  ),
];
