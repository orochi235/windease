import type { LayoutItem } from '../../layout-types.js';
import type { Scenario } from '../invariants.js';

const sized = (
  id: string,
  w: number,
  h: number,
  placement: Record<string, unknown> = {},
): LayoutItem => ({
  id,
  placement,
  hints: { preferredSize: { w, h } },
});

/** Pathology no product ships on purpose: degenerate sizes, positions and containers. */
export const DESKTOP_PATHOLOGY: Scenario[] = [
  {
    id: 'desktop-zero-size',
    source: 'X11 client mapping a 0×0 override-redirect window (xdotool, some tray icons)',
    stress: 'zero and negative extents must be unplaced, not rendered as nothing',
    container: { w: 800, h: 600 },
    items: [
      sized('zero', 0, 0, { x: 10, y: 10 }),
      sized('flat', 200, 0, { x: 10, y: 10 }),
      sized('negative', -40, 100, { x: 10, y: 10 }),
      sized('ok', 200, 100, { x: 10, y: 10 }),
    ],
    options: {},
  },
  {
    id: 'desktop-container-0x0',
    source: 'A desktop zone rendered inside a collapsed <details> or display:none parent',
    stress: '0×0 container: windows still placed, overflow is every window',
    container: { w: 0, h: 0 },
    items: [sized('a', 300, 200, { x: 0, y: 0 }), sized('b', 300, 200)],
    options: {},
  },
  {
    id: 'desktop-nan-position',
    source: 'A drag handler dividing by a zero zoom factor writes NaN into x/y',
    stress: 'a non-finite position is not a position; the window should cascade',
    container: { w: 800, h: 600 },
    items: [
      sized('nan', 200, 100, { x: Number.NaN, y: 40 }),
      sized('inf', 200, 100, { x: 40, y: Number.POSITIVE_INFINITY }),
      sized('ok', 200, 100, { x: 300, y: 300 }),
    ],
    options: {},
  },
];

const CORNERS = ['top-left', 'top-right', 'bottom-left', 'bottom-right'] as const;

export const FLOATING_PATHOLOGY: Scenario[] = [
  {
    id: 'floating-unmeasured',
    source: 'A floating palette whose content has not been measured yet',
    stress: '0×0 and negative sizes are withheld; NaN from a failed measurement too',
    container: { w: 800, h: 600 },
    items: [
      { id: 'zero', placement: { floating: true }, natural: { w: 0, h: 0 } },
      { id: 'negative', placement: { floating: true }, natural: { w: -10, h: 50 } },
      { id: 'nan', placement: { floating: true }, natural: { w: Number.NaN, h: 120 } },
      { id: 'ok', placement: { floating: true }, natural: { w: 200, h: 120 } },
    ],
    options: {},
  },
  {
    id: 'floating-container-0x0',
    source: 'A floating layer mounted before its host has laid out',
    stress: '0×0 container with every corner anchor',
    container: { w: 0, h: 0 },
    items: CORNERS.map((id) => ({
      id,
      placement: { floating: true },
      natural: { w: 120, h: 80 },
    })),
    options: {},
    state: {
      at: Object.fromEntries(CORNERS.map((anchor) => [anchor, { x: 0, y: 0, anchor }])),
      inner: undefined,
    },
  },
];

export const STACK_PATHOLOGY: Scenario[] = [
  {
    id: 'stack-header-taller-than-container',
    source: 'Chrome shrunk to its minimum height, below the tab strip',
    stress: 'headerSize larger than the container height',
    container: { w: 500, h: 30 },
    items: [{ id: 'a' }, { id: 'b' }],
    options: { headerSize: 40, activeId: 'b' },
  },
  {
    id: 'stack-container-0x0',
    source: 'A background browser window restored from a minimized 0×0 frame',
    stress: '0×0 container with header and padding',
    container: { w: 0, h: 0 },
    items: [{ id: 'a' }],
    options: { headerSize: 34, padding: 8 },
  },
];
