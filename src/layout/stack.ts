import { MIN_NAVIGABLE_PX } from '../focus/minimum-extent.js';
import type { LayoutItem, LayoutResult, LayoutStrategy, Rect, Size } from '../layout-types.js';
import { STACK_FALLBACK, STACK_SHOW, STACK_TEAR } from '../policies.js';
import { trace } from '../trace.js';
import { floorIn } from './limits.js';
import { fittedInset, renamedZoom, zoomedOf, zoomLayout } from './zoom.js';

/** The values a stack's `config.tabs` accepts. `'strip'` is one band of tabs;
 *  `'stacked'` is i3's stacked layout, one title bar per child. */
const BAND_CHANNEL = {
  x: 'bandX',
  y: 'bandY',
  w: 'bandW',
  h: 'bandH',
  enclosing: { pane: true },
} as const;
const TAB_CHANNEL = {
  x: 'tabX',
  y: 'tabY',
  w: 'tabW',
  h: 'tabH',
  enclosing: BAND_CHANNEL.x,
} as const;

export const STACK_TABS = ['strip', 'stacked'] as const;

/** The values a stack's `config.side` accepts: the edge the tab band sits on. */
export const STACK_SIDES = ['top', 'bottom', 'left', 'right'] as const;

/** One of {@link STACK_TABS}. */
export type StackTabs = (typeof STACK_TABS)[number];
/** One of {@link STACK_SIDES}. */
export type StackSide = (typeof STACK_SIDES)[number];

interface StackConfig {
  /** Which child fills the body. Defaults to the first in `childOrder`. */
  activeId?: string;
  /** The band's thickness for `tabs: 'strip'`. An input, not a measurement —
   *  the core never measures the tabs it does not draw. */
  headerSize?: number;
  tabs?: StackTabs;
  side?: StackSide;
  /** One title bar's thickness for `tabs: 'stacked'`. Defaults to `headerSize`. */
  tabSize?: number;
  padding?: number;
  /** A child that fills the whole container, header band included, while
   *  every other child is withheld. `activeId` is left alone for when it
   *  clears. */
  zoom?: string;
}

/** Where a stack's tab band sits, the body beside it, and, for
 *  `tabs: 'stacked'`, each child's title bar in child order. */
export interface StackBands {
  band: Rect;
  body: Rect;
  bars?: Rect[];
}

const num = (v: unknown): number => (typeof v === 'number' && Number.isFinite(v) && v > 0 ? v : 0);

/** How thick a stack's tab band wants to be for `count` children, and the axis it comes off. */
function bandOf(cfg: StackConfig, count: number) {
  const side: StackSide = STACK_SIDES.includes(cfg.side as StackSide)
    ? (cfg.side as StackSide)
    : 'top';
  const stacked = cfg.tabs === 'stacked';
  return {
    side,
    stacked,
    horizontal: side === 'top' || side === 'bottom',
    wanted: stacked ? num(cfg.tabSize ?? cfg.headerSize) * count : num(cfg.headerSize),
  };
}

/**
 * The band a stack reserves for its tabs and the body it leaves, for `count`
 * children in the flat layout. A host drawing a warped stack reads the
 * projected band and tab rectangles from the result's `band*` and `tab*` channels.
 *
 * @group Layout
 */
export function stackBands(
  options: Record<string, unknown>,
  container: Size,
  count: number,
): StackBands {
  const cfg = options as StackConfig;
  const padding = num(cfg.padding);
  const { side, stacked, horizontal, wanted } = bandOf(cfg, count);
  const room = horizontal ? container.h : container.w;
  const thickness = Math.min(room, wanted);

  const band: Rect = horizontal
    ? { x: 0, y: side === 'top' ? 0 : container.h - thickness, z: 0, w: container.w, h: thickness }
    : {
        x: side === 'left' ? 0 : container.w - thickness,
        y: 0,
        z: 0,
        w: thickness,
        h: container.h,
      };
  const lead = side === 'top' || side === 'left' ? thickness : 0;
  const width = container.w - (horizontal ? 0 : thickness);
  const height = container.h - (horizontal ? thickness : 0);
  const x = fittedInset(padding, width);
  const y = fittedInset(padding, height);
  const body: Rect = {
    x: (horizontal ? 0 : lead) + x,
    y: (horizontal ? lead : 0) + y,
    z: 0,
    w: Math.max(0, width - 2 * x),
    h: Math.max(0, height - 2 * y),
  };
  if (!stacked) return { band, body };
  const tabThickness = count > 0 ? thickness / count : 0;
  const bars = Array.from(
    { length: count },
    (_, i): Rect =>
      horizontal
        ? { x: band.x, y: band.y + i * tabThickness, z: 0, w: band.w, h: tabThickness }
        : { x: band.x + i * tabThickness, y: band.y, z: 0, w: tabThickness, h: band.h },
  );
  return { band, body, bars };
}

function activeItem(items: LayoutItem[], cfg: StackConfig): LayoutItem | undefined {
  return items.find((item) => item.id === cfg.activeId) ?? items[0];
}

/**
 * One child visible, the rest withheld. The tabs are the consumer's to draw;
 * the strategy reserves a band for them on `side` and reports it to every
 * child as channels (`bandX`/`bandY`/`bandW`/`bandH`, plus that child's own
 * title bar as `tabX`/`tabY`/`tabW`/`tabH` under `tabs: 'stacked'`).
 *
 * @group Layout
 */
export const stackStrategy: LayoutStrategy<void, string> = {
  name: 'stack',
  arranges: 'stack',
  configSpec: {
    activeId: 'string',
    headerSize: 'number',
    tabs: STACK_TABS,
    side: STACK_SIDES,
    tabSize: 'number',
    padding: 'number',
    show: STACK_SHOW,
    fallback: STACK_FALLBACK,
    tear: STACK_TEAR,
    tearSize: 'object',
    zoom: 'string',
  },
  shownChildren({ items, options, container }) {
    const cfg = options as StackConfig;
    const zoomed = zoomedOf(items, cfg.zoom);
    const active = zoomed ?? activeItem(items, cfg);
    if (!active) return [];
    if (container) {
      const body = zoomed
        ? zoomLayout(items, zoomed, container, num(cfg.padding)).placements.get(zoomed.id)
        : stackBands(options, container, items.length).body;
      if (!body || body.w < MIN_NAVIGABLE_PX || body.h < MIN_NAVIGABLE_PX) return [];
    }
    return [active.id];
  },
  renameChild({ from, to, items, hidden, options, hasChild }) {
    const cfg = options as StackConfig;
    const patch: Record<string, unknown> = renamedZoom(items, options, from, to, hidden);
    // A default tab is named too, so no step of the replacement picks another.
    const hasSavedTab = typeof cfg.activeId === 'string' && hasChild?.(cfg.activeId);
    const hiddenIds = new Set(hidden?.map(({ id }) => id));
    const shown = activeItem(
      hiddenIds.size ? items.filter((i) => !hiddenIds.has(i.id)) : items,
      cfg,
    );
    if (cfg.activeId === from || (!hasSavedTab && shown?.id === from)) patch.activeId = to;
    // The replacement is shown, and would be the first tab where a hidden one was passed over.
    else if (!hasSavedTab && shown && items[0]?.id === from) patch.activeId = shown.id;
    return Object.keys(patch).length > 0 ? { options: patch } : {};
  },
  // Every tab counts, so that switching tabs never moves a seam outside.
  limits({ items, options }) {
    if (items.length === 0) return undefined;
    const cfg = options as StackConfig;
    const { horizontal, wanted } = bandOf(cfg, items.length);
    const min: Partial<Size> = {};
    for (const key of ['w', 'h'] as const) {
      const floor = Math.max(0, ...items.map((item) => floorIn(item, key)));
      const band = key === (horizontal ? 'h' : 'w') ? wanted : 0;
      if (floor > 0 || band > 0) min[key] = floor + band + 2 * num(cfg.padding);
    }
    return Object.keys(min).length > 0 ? { min } : undefined;
  },
  layout({
    items,
    container,
    options,
  }: {
    items: LayoutItem[];
    container: Size;
    state: void;
    options: Record<string, unknown>;
  }): LayoutResult<string> {
    const cfg = options as StackConfig;

    const placements = new Map<string, Rect>();
    if (items.length === 0) return { placements, affordances: [] };
    const zoomed = zoomedOf(items, cfg.zoom);
    if (zoomed) return zoomLayout(items, zoomed, container, num(cfg.padding));

    const { band, body, bars } = stackBands(options, container, items.length);
    const active = activeItem(items, cfg)!;
    placements.set(active.id, body);

    const unplaced = items.filter((i) => i.id !== active.id).map((i) => i.id);
    const result: LayoutResult<string> = { placements, affordances: [] };
    if (unplaced.length > 0) {
      result.unplaced = unplaced;
      result.withheld = new Set(unplaced);
    }
    if (band.w > 0 && band.h > 0) {
      const bandChannel = unplaced.length
        ? {
            ...BAND_CHANNEL,
            enclosing: {
              ...BAND_CHANNEL.enclosing,
              owners: new Map(unplaced.map((id) => [id, active.id])),
            },
          }
        : BAND_CHANNEL;
      result.channelRects = bars ? [bandChannel, TAB_CHANNEL] : [bandChannel];
      const shared = { bandX: band.x, bandY: band.y, bandW: band.w, bandH: band.h };
      result.channels = new Map(
        items.map((item, i) => {
          const bar = bars?.[i];
          return [
            item.id,
            bar ? { ...shared, tabX: bar.x, tabY: bar.y, tabW: bar.w, tabH: bar.h } : shared,
          ];
        }),
      );
    }
    trace(
      'layout',
      `stack: active=${active.id}, ${unplaced.length} withheld of ${items.length}, band ${band.w}x${band.h}@${band.x},${band.y}`,
    );
    return result;
  },
};
