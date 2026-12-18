import { type Preset, type PresetNode, styled, titles } from '../../preset.js';
import { DPR_125_LAPTOP, h } from '../helpers.js';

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

type Floor = { w: number; h: number };
const BLENDER_AREA_FLOOR: Floor = { w: BLENDER_AREA_MIN_X, h: BLENDER_HEADER };

/** The least a split can measure with every child at its own floor. */
export function blenderSplitFloor(axis: 'x' | 'y', children: readonly Floor[]): Floor {
  const gaps = BLENDER_SEAM.gap * Math.max(0, children.length - 1);
  const sum = (key: 'w' | 'h') => children.reduce((total, c) => total + c[key], gaps);
  const most = (key: 'w' | 'h') => Math.max(0, ...children.map((c) => c[key]));
  return axis === 'x' ? { w: sum('w'), h: most('h') } : { w: most('w'), h: sum('h') };
}

/** An area a user can merge away. It states a share so that its siblings keep
 *  shares through a drag, and fill the row once it is gone. */
const blenderArea = (id: string, share = 1): PresetNode => ({
  id,
  placement: { share },
  hints: { minSize: BLENDER_AREA_FLOOR },
});

/** A split area. A merge never buries one, since that would take every editor in it. */
const blenderSplit = (
  id: string,
  axis: 'x' | 'y',
  share: number,
  children: PresetNode[],
): PresetNode => ({
  id,
  strategy: 'strip',
  lock: { destroy: true },
  config: { axis, fill: true, ...BLENDER_SEAM },
  placement: { share },
  hints: {
    minSize: blenderSplitFloor(
      axis,
      children.map((c) => c.hints?.minSize ?? { w: 0, h: 0 }),
    ),
  },
  children,
});

function blenderSplits(depth: number, level = 0): PresetNode {
  const { placement, ...split } = blenderSplit(`split-${level}`, level % 2 === 0 ? 'x' : 'y', 1, [
    blenderArea(`area-${level}`),
    level + 1 < depth ? blenderSplits(depth, level + 1) : blenderArea(`area-${level + 1}`),
  ]);
  return {
    ...split,
    ...(level === 0 ? {} : { placement }),
    // One area's floor, not the split's own, so that the innermost split overflows.
    hints: { minSize: BLENDER_AREA_FLOOR },
  } as PresetNode;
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
          blenderSplit('bl-main', 'x', BLENDER_MAIN, [
            blenderArea('bl-viewport', DPR_125_LAPTOP.w - BLENDER_RIGHT - BLENDER_SEAM.gap),
            blenderSplit('bl-right', 'y', BLENDER_RIGHT, [
              blenderArea('bl-outliner', BLENDER_OUTLINER),
              blenderArea('bl-properties', BLENDER_MAIN - BLENDER_OUTLINER - BLENDER_SEAM.gap),
            ]),
          ]),
          blenderArea('bl-timeline', BLENDER_TIMELINE),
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
