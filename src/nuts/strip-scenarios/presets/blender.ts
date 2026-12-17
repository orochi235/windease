import { type Preset, type PresetNode, styled, titles } from '../../preset.js';
import { DPR_125_LAPTOP, h, w } from '../helpers.js';

/** Blender scales every area metric by the UI scale; these are its 1.0 values. */
const BLENDER_HEADER = 26;
const BLENDER_AREA_MIN_X = 29;
const BLENDER_STATUS = 22;
const BLENDER_TIMELINE = 96;
const BLENDER_RIGHT = 280;
const BLENDER_OUTLINER = 200;
const BLENDER_SEAM = { gap: 2, resizeMode: 'neighbor', overshoot: 'destroy', buryThreshold: 24 };
const BLENDER_MAIN =
  DPR_125_LAPTOP.h - BLENDER_HEADER - BLENDER_STATUS - BLENDER_TIMELINE - 3 * BLENDER_SEAM.gap;

function blenderSplits(depth: number, level = 0): PresetNode {
  const axis = level % 2 === 0 ? 'x' : 'y';
  const leaf = (id: string): PresetNode => ({
    id,
    hints: { minSize: { w: BLENDER_AREA_MIN_X, h: BLENDER_HEADER } },
  });
  return {
    id: `split-${level}`,
    strategy: 'strip',
    lock: { destroy: true },
    config: { axis, fill: true, ...BLENDER_SEAM },
    hints: { minSize: { w: BLENDER_AREA_MIN_X, h: BLENDER_HEADER } },
    children: [
      leaf(`area-${level}`),
      level + 1 < depth ? blenderSplits(depth, level + 1) : leaf(`area-${level + 1}`),
    ],
  };
}

/** Each area of {@link blenderSplits} titled with its own id. */
const blenderSplitTitles = (depth: number) =>
  titles(
    Object.fromEntries(Array.from({ length: depth + 1 }, (_, i) => [`area-${i}`, `area-${i}`])),
  );

const BLENDER_CSS = `
.xs-zone, [data-affordance] { background: #161616; }
.xs-pane {
  border: 0;
  border-radius: 6px;
  background: #3d3d3d;
  color: #e5e5e5;
  font: 11px 'DejaVu Sans', Inter, system-ui, sans-serif;
}
.xs-pane__title { background: #303030; border-bottom: 0; font-weight: normal; }
.xs-pane.bl-bar, .bl-bar .xs-pane__title { border-radius: 0; background: #232323; }
.xs-pane.bl-view {
  background:
    repeating-linear-gradient(90deg, #0000 0 39px, #ffffff12 39px 40px),
    repeating-linear-gradient(#0000 0 39px, #ffffff12 39px 40px),
    linear-gradient(#3d3d3d, #474747);
}
.bl-view .xs-pane__title::before { content: '◆ '; color: #ff8c1a; }
`;

export const BLENDER_PRESETS: Preset[] = [
  styled(
    {
      id: 'blender-layout-workspace',
      source: 'Blender 4.x Layout workspace on a 1366×768 laptop at 125% scaling',
      stress:
        'alternating-axis nesting at a fractional viewport, 26px header floors, and a timeline seam buried by overshoot',
      description:
        "Blender's default Layout workspace fills the window with areas: a top bar of menus and workspace tabs, a large 3D Viewport, the Outliner (the scene's list of objects) above the Properties editor on the right, a Timeline along the bottom and a thin status bar. Users drag the border between two areas to resize both, and drag from an area's corner to split it in two or merge it into a neighbor. Blender will not shrink an area below the height of its header.",
      viewport: DPR_125_LAPTOP,
      mechanics: {
        id: 'blender',
        strategy: 'strip',
        config: { axis: 'y', fill: true, ...BLENDER_SEAM },
        children: [
          {
            id: 'bl-topbar',
            placement: { size: { h: BLENDER_HEADER } },
            hints: { minSize: h(BLENDER_HEADER), maxSize: h(BLENDER_HEADER) },
          },
          {
            id: 'bl-main',
            strategy: 'strip',
            config: { axis: 'x', fill: true, ...BLENDER_SEAM },
            placement: { share: BLENDER_MAIN },
            hints: { minSize: h(2 * BLENDER_HEADER + BLENDER_SEAM.gap) },
            children: [
              {
                id: 'bl-viewport',
                placement: { share: DPR_125_LAPTOP.w - BLENDER_RIGHT - BLENDER_SEAM.gap },
                hints: { minSize: w(BLENDER_AREA_MIN_X) },
              },
              {
                id: 'bl-right',
                strategy: 'strip',
                config: { axis: 'y', fill: true, ...BLENDER_SEAM },
                placement: { share: BLENDER_RIGHT },
                hints: { minSize: w(BLENDER_AREA_MIN_X) },
                children: [
                  {
                    id: 'bl-outliner',
                    placement: { share: BLENDER_OUTLINER },
                    hints: { minSize: h(BLENDER_HEADER) },
                  },
                  {
                    id: 'bl-properties',
                    placement: { share: BLENDER_MAIN - BLENDER_OUTLINER - BLENDER_SEAM.gap },
                    hints: { minSize: h(BLENDER_HEADER) },
                  },
                ],
              },
            ],
          },
          {
            id: 'bl-timeline',
            placement: { share: BLENDER_TIMELINE },
            hints: { minSize: h(BLENDER_HEADER) },
          },
          {
            id: 'bl-status',
            placement: { size: { h: BLENDER_STATUS } },
            hints: { minSize: h(BLENDER_STATUS), maxSize: h(BLENDER_STATUS) },
          },
        ],
      },
      data: {
        nodes: titles({
          'bl-topbar': 'Top bar',
          'bl-viewport': '3D Viewport',
          'bl-outliner': 'Outliner',
          'bl-properties': 'Properties',
          'bl-timeline': 'Timeline',
          'bl-status': 'Status bar',
        }),
      },
    },
    BLENDER_CSS,
    { 'bl-viewport': 'bl-view', 'bl-topbar': 'bl-bar', 'bl-status': 'bl-bar' },
  ),
  styled(
    {
      id: 'blender-recursive-split',
      source: 'Blender Split Area applied ten times, alternating direction, at 125% scaling',
      stress:
        'ten levels of alternating-axis halving until the 26px header floor binds and the innermost split overflows',
      description:
        "Blender lets a user split any area in two, side by side or one above the other, from the View > Area menu or by dragging from the area's corner, and each half is a full editor that can be split again. Splitting the same corner over and over, alternating direction, halves the space each time. Blender refuses a split that would leave an area below its minimum size, so the deepest areas are little more than a header.",
      viewport: DPR_125_LAPTOP,
      mechanics: blenderSplits(10),
      data: { nodes: blenderSplitTitles(10) },
    },
    BLENDER_CSS,
  ),
];
