import { type Preset, titles } from '../../preset.js';
import { panelTab } from '../helpers.js';

const PHOTOSHOP_CSS = `
.xd-root { background: #282828; }
.xd-canvas {
  background: linear-gradient(#fff, #fff) 50% 55% / 70% 70% no-repeat, #282828;
  color: #ccc;
  font: 11px system-ui, sans-serif;
}
.xd-dock { background: #1e1e1e; }
.xd-stack, .xd-page { background: #535353; }
.xd-tabs { gap: 0; background: #3c3c3c; }
.xd-tab { max-width: 96px; background: none; }
.xd-tab:has([aria-selected='true']) { background: #535353; }
.xd-tab__label { color: #aaa; font: 11px system-ui, sans-serif; }
.xd-tab__label[aria-selected='true'] { color: #eee; box-shadow: none; }
.xd-page { color: #ddd; font: 11px system-ui, sans-serif; }
.xd-palette { background: #535353; border-color: #222; color: #ddd; font: 11px system-ui, sans-serif; }
.xd-palette__bar, .xd-palette__tabs { background: #3c3c3c; }
.xd-palette__tab { background: #535353; color: #eee; }
.ps-color-panel .xd-palette__body {
  background: linear-gradient(90deg, red, yellow, lime, cyan, blue, magenta, red) 8px 12px / calc(100% - 16px) 14px no-repeat;
}
`;

/** A docked panel group: a tab dragged out of it floats at a panel's size. */
const PS_GROUP = { tear: 'float', tearSize: { w: 240, h: 260 }, show: 'dropped' };

export const PHOTOSHOP_PANELS: Preset = {
  id: 'photoshop-panel-dock',
  source: 'Photoshop 2024: tabbed panel groups docked right of the canvas, one torn out floating',
  stress: 'stacks nested in a strip, and a tab leaving its stack to float over the workspace',
  description:
    'Photoshop docks its panels to the right of the document in groups, each showing one panel at a time behind a row of tabs, such as Layers, Channels and Paths. Users click a tab to switch panels, drag a tab to another group, or drag it out of the dock to make a floating panel, here the Color panel, that hovers over the document.',
  viewport: { w: 800, h: 520 },
  mechanics: {
    id: 'ps-workspace',
    kind: 'zone',
    strategy: 'floating-strip',
    // Takes panels torn out of the dock, and nothing else.
    config: {
      inner: { axis: 'x', fill: true },
      handleSize: 22,
      defaultAnchor: 'top-left',
      accepts: 'tear',
      // A floating panel drags back into a group by its tab.
      reorder: 'handle',
    },
    children: [
      { id: 'ps-canvas', kind: 'canvas' },
      {
        id: 'ps-dock',
        kind: 'dock',
        strategy: 'strip',
        config: { axis: 'y', fill: true, gap: 2, accepts: false },
        placement: { size: { w: 280 } },
        children: [
          {
            id: 'ps-group-layers',
            kind: 'tabs',
            strategy: 'stack',
            config: { headerSize: 26, activeId: 'ps-layers', ...PS_GROUP },
            children: [panelTab('ps-layers'), panelTab('ps-channels'), panelTab('ps-paths')],
          },
          {
            id: 'ps-group-props',
            kind: 'tabs',
            strategy: 'stack',
            config: { headerSize: 26, activeId: 'ps-properties', ...PS_GROUP },
            children: [panelTab('ps-properties'), panelTab('ps-adjustments')],
          },
        ],
      },
      {
        id: 'ps-color',
        kind: 'tab',
        hints: { preferredSize: { w: 240, h: 180 } },
        placement: { floating: true },
      },
    ],
  },
  data: {
    css: PHOTOSHOP_CSS,
    nodes: {
      ...titles({
        'ps-canvas': 'Untitled-1 @ 66.7%',
        'ps-layers': 'Layers',
        'ps-channels': 'Channels',
        'ps-paths': 'Paths',
        'ps-properties': 'Properties',
        'ps-adjustments': 'Adjustments',
      }),
      'ps-color': { meta: { title: 'Color' }, className: 'ps-color-panel' },
    },
  },
};
