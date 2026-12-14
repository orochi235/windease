import { type Preset, styled, titles } from '../../preset.js';
import { h, w } from '../helpers.js';

const PHOTOSHOP_DOCK_CSS = `
.xs-zone, [data-affordance] { background: #282828; }
.xs-pane { border: 0; background: #535353; color: #d6d6d6; font: 11px system-ui, sans-serif; }
.xs-pane__title { background: #424242; border-bottom: 1px solid #2b2b2b; font-weight: normal; }
.xs-pane.ps-doc { background: linear-gradient(#fff, #fff) 50% 55% / 70% 70% no-repeat, #282828; }
.xs-pane.ps-tool { background: repeating-linear-gradient(#535353 0 26px, #474747 26px 28px); }
`;

export const PHOTOSHOP_PRESETS: Preset[] = [
  styled(
    {
      id: 'photoshop-minimized-group',
      source: 'Photoshop panel dock with the Properties group minimized to its tab bar',
      stress: 'a stored size below its own floor under redistribute resizing',
      description:
        "Photoshop keeps a narrow Tools panel of icons at the left of the window, the open document in the middle, and a dock of panel groups, such as Color, Properties and Layers, stacked on the right. Users drag the dividers between groups to resize them, drag a panel's tab to move it to another group, and double-click a group's tab to collapse it to just its tab bar.",
      viewport: { w: 1440, h: 900 },
      mechanics: {
        id: 'photoshop',
        strategy: 'strip',
        config: { axis: 'x', resizeMode: 'neighbor' },
        children: [
          {
            id: 'ps-tools',
            placement: { size: { w: 40 } },
            hints: { minSize: w(40), maxSize: w(40) },
          },
          { id: 'ps-canvas', hints: { minSize: w(200) } },
          {
            id: 'ps-dock',
            strategy: 'strip',
            config: { axis: 'y', gap: 1 },
            placement: { size: { w: 280 } },
            hints: { minSize: w(200) },
            children: [
              {
                id: 'ps-color',
                placement: { size: { h: 240 } },
                hints: { minSize: h(150) },
              },
              {
                id: 'ps-properties',
                placement: { size: { h: 28 } },
                hints: { minSize: h(120) },
              },
              { id: 'ps-layers', hints: { minSize: h(150) } },
            ],
          },
        ],
      },
      data: {
        nodes: titles({
          'ps-tools': 'Tools',
          'ps-color': 'Color',
          'ps-properties': 'Properties',
          'ps-canvas': 'Canvas',
          'ps-layers': 'Layers',
        }),
      },
    },
    PHOTOSHOP_DOCK_CSS,
    { 'ps-tools': 'ps-tool', 'ps-canvas': 'ps-doc' },
  ),
];
