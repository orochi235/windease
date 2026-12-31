import type { LayoutItem, LayoutPlacement, Rect, Size } from '../../layout-types.js';
import { paintRank } from '../../paint-rank.js';
import type { LayoutPoint } from '../../space.js';
import { trace } from '../../trace.js';
import { zoomOf, zoomSize } from '../desktop-controls.js';
import { itemSize, itemWant } from '../item-place.js';
import { onTopLayer } from '../layer.js';
import { placementOf } from '../placement-of.js';
import {
  DEFAULT_CASCADE,
  DEFAULT_HANDLE_SIZE,
  DEFAULT_ICON_SIZE,
  DEFAULT_SHADE_HEIGHT,
  type DesktopConfig,
} from './config.js';

/** Top-left edge first on an axis the window cannot fit. */
export function clampWindow(
  at: LayoutPoint,
  size: Size,
  container: Size,
  mode: DesktopConfig['clamp'],
  band: number,
): LayoutPoint {
  const h = mode === 'all' ? size.h : Math.min(band, size.h);
  return {
    x: Math.max(0, Math.min(at.x, container.w - size.w)),
    y: Math.max(0, Math.min(at.y, container.h - h)),
  };
}

export const projectedIcons = new WeakSet<LayoutItem>();

interface Layers {
  icons: LayoutItem[];
  windows: LayoutItem[];
}

export function isIcon(
  placement: LayoutPlacement | undefined,
  config: DesktopConfig,
  hasInner = true,
): boolean {
  return (
    placement?.icon === true ||
    (hasInner && config.minimize === 'icon' && placement?.minimized === true)
  );
}

export function projectIcon(
  item: LayoutItem,
  icon: Size,
  placement: LayoutItem['placement'],
): LayoutItem {
  // Its own size is the window's; only the icon size applies down there.
  const asIcon: LayoutItem = {
    id: item.id,
    natural: icon,
    hints: { sizing: { w: 'content', h: 'content' } },
  };
  if (item.kind !== undefined) asIcon.kind = item.kind;
  if (item.lock) asIcon.lock = item.lock;
  if (item.collapse) asIcon.collapse = item.collapse;
  if (item.meta) asIcon.meta = item.meta;
  if (placement) {
    const { size: _size, span: _span, share: _share, fill: _fill, ...flags } = placement;
    asIcon.placement = flags;
  }
  projectedIcons.add(asIcon);
  return asIcon;
}

export function layers(
  items: readonly LayoutItem[],
  options: Record<string, unknown> | undefined,
  hasInner: boolean,
): Layers {
  const cfg = (options ?? {}) as DesktopConfig;
  const icon: Size = {
    w: cfg.iconWidth ?? DEFAULT_ICON_SIZE,
    h: cfg.iconHeight ?? DEFAULT_ICON_SIZE,
  };
  const out: Layers = { icons: [], windows: [] };
  for (const item of items) {
    if (!isIcon(item.placement, cfg, hasInner)) out.windows.push(item);
    else if (placementOf(item).icon === true) out.icons.push(item);
    else out.icons.push(projectIcon(item, icon, item.placement));
  }
  return out;
}

export function windowSize(item: LayoutItem, container: Size) {
  return zoomOf(placementOf(item)) ? zoomSize(container, item.hints?.maxSize) : itemSize(item);
}

export interface PlacedWindow {
  item: LayoutItem;
  rect: Rect;
  minimized: boolean;
}

/** Original footprint of an automatic slot after a gesture changes its window. */
export const CASCADE_FOOTPRINT = 'desktopCascade';

export function cascadeFootprint(value: unknown): Size | undefined {
  if (typeof value !== 'object' || value === null) return;
  const { w, h } = value as Partial<Size>;
  if (
    typeof w === 'number' &&
    Number.isFinite(w) &&
    w > 0 &&
    typeof h === 'number' &&
    Number.isFinite(h) &&
    h > 0
  )
    return value as Size;
}

/** Where each window shows, and the ones with no size to show at. Shared by
 *  `layout` and the resize dispatch, which works from where a window shows.
 *  `shaded` stand in for icons, so they draw beneath the open windows of their layer. */
export function windowHeight(height: number, shaded: boolean, cfg: DesktopConfig): number {
  return shaded ? (cfg.shadeHeight ?? DEFAULT_SHADE_HEIGHT) : height;
}

export function placeWindows(
  windows: readonly LayoutItem[],
  cfg: DesktopConfig,
  container: Size,
  shaded?: ReadonlySet<string>,
): { windows: PlacedWindow[]; unplaced: string[] } {
  const cascade = cfg.cascade ?? DEFAULT_CASCADE;
  const handleSize = cfg.handleSize ?? DEFAULT_HANDLE_SIZE;
  const out: PlacedWindow[] = [];
  const unplaced: string[] = [];
  let slot = 0;
  for (const item of windows) {
    const placement = placementOf(item);
    const size = windowSize(item, container);
    if (!size) {
      trace('layout', `desktop: ${item.id} has no size, unplaced`);
      unplaced.push(item.id);
      continue;
    }
    const minimized = placement.minimized === true;
    const h = windowHeight(size.h, minimized && !projectedIcons.has(item), cfg);
    const wanted = itemWant(item);
    const footprint = cascadeFootprint(placement[CASCADE_FOOTPRINT]);
    let at: LayoutPoint;
    if (!wanted || footprint) {
      const offset = slot * cascade;
      slot++;
      const leaves =
        offset + (footprint?.w ?? size.w) > container.w ||
        offset + (footprint?.h ?? h) > container.h;
      const wraps = cfg.wrap && slot > 1 && leaves;
      if (wraps) {
        trace('layout', `desktop: cascade wrapped at ${item.id}`);
        slot = 1;
      }
      if (!wanted) {
        const { x, y } = placement;
        const bad = (n: unknown) => typeof n === 'number' && !Number.isFinite(n);
        if (bad(x) || bad(y))
          trace('layout', `desktop: ${item.id} at non-finite (${x}, ${y}), cascaded`);
        const position = wraps ? 0 : offset;
        at = { x: position, y: position };
      } else at = wanted;
    } else at = wanted;
    if (cfg.clamp) {
      const kept = clampWindow(at, { w: size.w, h }, container, cfg.clamp, handleSize);
      if (kept.x !== at.x || kept.y !== at.y) {
        trace('layout', `desktop: ${item.id} clamped (${at.x}, ${at.y}) → (${kept.x}, ${kept.y})`);
        at = kept;
      }
    }
    out.push({ item, rect: { x: at.x, y: at.y, z: 0, w: size.w, h }, minimized });
  }
  const byDepth = [...out].sort(
    (a, b) =>
      Number(onTopLayer(a.item)) - Number(onTopLayer(b.item)) ||
      (shaded ? Number(shaded.has(b.item.id)) - Number(shaded.has(a.item.id)) : 0) ||
      paintRank(placementOf(a.item).rank) - paintRank(placementOf(b.item).rank),
  );
  byDepth.forEach(({ rect }, depth) => {
    rect.z = depth + 1;
  });
  return { windows: out, unplaced };
}
