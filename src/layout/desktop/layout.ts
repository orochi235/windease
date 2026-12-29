import type { LayoutItem, LayoutResult, LayoutStrategy } from '../../layout-types.js';
import { trace } from '../../trace.js';
import {
  controlAffordances,
  iconRestore,
  parseControl,
  windowControls,
} from '../desktop-controls.js';
import {
  innerHidden,
  type LayoutInput,
  scopedAffordance,
  unscopedAffordanceId,
} from '../forward.js';
import { carryPoint, carryResult, inward, outward } from '../frame-fields.js';
import { layerBaseline } from '../layer.js';
import { placementOf, withPlacement } from '../placement-of.js';
import { withPreviewHidden, withPreviewItem } from '../preview-items.js';
import {
  DEFAULT_HANDLE_SIZE,
  DESKTOP_DRAG_PREFIX,
  DESKTOP_RESIZE_PREFIX,
  type DesktopConfig,
  type DesktopState,
  desktopInnerOptions,
  isOwnAffordance,
} from './config.js';
import { mirrorFrame } from './mirror.js';
import { isIcon, layers, placeWindows } from './place.js';
import { type Edge, resizeAffordances, resizeEdges } from './resize.js';

const DRAG_KIND = { xy: 'drag-xy', x: 'drag-x', y: 'drag-y' } as const;

export function dragAxes(item: LayoutItem, cfg: DesktopConfig): keyof typeof DRAG_KIND | null {
  const own = placementOf(item).drag;
  const drag = own === undefined ? cfg.drag : own;
  if (drag === true) return 'xy';
  return drag === 'x' || drag === 'y' ? drag : null;
}

interface DesktopGeometryResult {
  icons: LayoutItem[];
  result: LayoutResult<string>;
  projected: Set<string>;
  shaded: Set<string>;
  placed: ReturnType<typeof placeWindows>;
  windowPreview: boolean;
  refused: string | undefined;
}

/** Resolve the visible icons and shaded fallback windows together. Dispatch
 *  uses this same arrangement, including the cascade slots used by shades. */
export function desktopGeometry<TInner>(
  inner: LayoutStrategy<TInner, string, unknown> | undefined,
  {
    items: resident,
    container,
    state,
    options,
    preview,
    hidden: originalHidden,
    pointer,
  }: LayoutInput<DesktopState<TInner | undefined>>,
): DesktopGeometryResult {
  const hasInner = inner !== undefined;
  const cfg = options as DesktopConfig;
  const arrival =
    preview?.insertItem && !preview.split && !resident.some(({ id }) => id === preview.insertId);
  const reorder = preview?.reorder ?? !arrival;
  const items = arrival ? withPreviewItem(resident, preview) : resident;
  const hidden =
    arrival && originalHidden
      ? withPreviewHidden(originalHidden, resident, items, preview)
      : originalHidden;
  const { icons, windows } = layers(items, options, hasInner);

  const frame = mirrorFrame(cfg, container);
  const into = inward(frame);
  const icon = (item: LayoutItem) => isIcon(item.placement, cfg, hasInner);
  const localHidden = hidden && innerHidden(hidden, items, icons, icon);
  const innerInput = {
    items: icons,
    container,
    state: state.inner as TInner,
    options: desktopInnerOptions(options),
    ...(localHidden?.length ? { hidden: localHidden } : {}),
    ...(pointer ? { pointer: carryPoint(pointer, into) } : {}),
  };
  const insertIndex = preview ? icons.findIndex((icon) => icon.id === preview.insertId) : -1;
  const innerPreview =
    preview && insertIndex !== -1
      ? {
          ...preview,
          insertIndex,
          reorder,
          cursor: carryPoint(preview.cursor, into),
        }
      : undefined;
  const result: LayoutResult<string> = inner
    ? carryResult(
        inner.layout(innerPreview ? { ...innerInput, preview: innerPreview } : innerInput),
        outward(frame),
      )
    : { placements: new Map(), affordances: [] };

  const projected = new Set(
    icons.filter((icon) => placementOf(icon).icon !== true).map((icon) => icon.id),
  );
  const refused =
    preview &&
    !reorder &&
    projected.has(preview.insertId) &&
    !result.placements.has(preview.insertId) &&
    !result.withheld?.has(preview.insertId)
      ? preview.insertId
      : undefined;
  // A direct caller's pinned order can rearrange residents in either layer.
  // On rejection, the original row is still available to lay out.
  if (refused !== undefined && arrival && preview.insertOrder?.includes(refused)) {
    return desktopGeometry(inner, {
      items: resident,
      options,
      container,
      state,
      ...(originalHidden ? { hidden: originalHidden } : {}),
      ...(pointer ? { pointer } : {}),
    });
  }
  const shaded = new Set(
    [...projected].filter(
      (id) => id !== refused && !result.placements.has(id) && !result.withheld?.has(id),
    ),
  );
  let windowItems = windows;
  if (shaded.size > 0) {
    const open = new Set(windows);
    windowItems = items.filter((item) => shaded.has(item.id) || open.has(item));
  }
  const placed = placeWindows(windowItems, cfg, container, shaded);
  for (const { item, minimized } of placed.windows) {
    if (minimized && cfg.minimize === 'icon') {
      const reason = hasInner ? 'rejected by the icon layer' : 'with no icon layer';
      trace('layout', `desktop: ${item.id} minimized to an icon ${reason}, shaded`);
    }
  }
  const windowPreview =
    preview !== undefined &&
    !preview.split &&
    !preview.cell &&
    (!projected.has(preview.insertId) || (reorder && shaded.has(preview.insertId))) &&
    placed.windows.some(({ item }) => item.id === preview.insertId);
  return { icons, result, projected, shaded, placed, windowPreview, refused };
}

/** Shades drawn since `shadesDrawn` began asking, by the desktop asked about. */
let asked: { desktop: object; ids: Set<string> } | undefined;

/**
 * The windows `desktop` draws as shades while `layOut` runs, which its own layout alone can say:
 * the icon layer turns them away. `layOut` lays out the strategy around it, so every wrapper hands
 * the desktop what it would on screen. `desktop` is the mark `desktopStrategy` puts on itself.
 */
export function shadesDrawn(desktop: object, layOut: () => unknown): ReadonlySet<string> {
  const outer = asked;
  const ids = new Set<string>();
  asked = { desktop, ids };
  try {
    layOut();
  } finally {
    asked = outer;
  }
  return ids;
}

/** `desktopStrategy`'s layout: the icon layer from `inner`, mirrored into its
 *  corner, with the windows placed over it. */
export function composeDesktop<TInner>(
  inner: LayoutStrategy<TInner, string, unknown> | undefined,
  input: LayoutInput<DesktopState<TInner | undefined>>,
  desktop: object,
): LayoutResult<string> {
  const { container, options } = input;
  const cfg = options as DesktopConfig;
  const handleSize = cfg.handleSize ?? DEFAULT_HANDLE_SIZE;
  const { icons, result, projected, shaded, placed, windowPreview, refused } = desktopGeometry(
    inner,
    input,
  );
  if (asked?.desktop === desktop) for (const id of shaded) asked.ids.add(id);
  const placements = new Map(result.placements);
  const restorations = new Map<string, LayoutResult<string>['affordances'][number]>();
  for (const icon of icons) {
    const rect = placements.get(icon.id);
    if (!projected.has(icon.id) || !rect || !windowControls(icon, cfg).includes('minimize'))
      continue;
    const restore = iconRestore(icon, rect);
    const sticky = result.sticky?.get(icon.id);
    if (sticky) restore.sticky = sticky;
    restorations.set(icon.id, restore);
  }
  const affordances = result.affordances
    .filter((a) => {
      if (a.kind.startsWith('resize-') || a.kind.startsWith('drag-')) {
        return ![...(a.affects ?? []), ...(a.childId ? [a.childId] : [])].some((id) =>
          projected.has(id),
        );
      }
      const control = parseControl(unscopedAffordanceId(a.id));
      if (control?.control === 'zoom' && projected.has(control.id)) return false;
      return control?.control !== 'minimize' || !restorations.has(control.id);
    })
    .map((a) => scopedAffordance(a, isOwnAffordance));
  affordances.push(...restorations.values());
  const windowLayer = layerBaseline(placements, affordances);
  const unplaced = (result.unplaced ?? []).filter((id) => id !== refused && !shaded.has(id));
  if (!inner) for (const icon of icons) unplaced.push(icon.id);

  unplaced.push(...placed.unplaced);
  let overW = result.overflow?.w ?? 0;
  let overH = result.overflow?.h ?? 0;
  let overLeft = result.overflow?.left ?? 0;
  let overTop = result.overflow?.top ?? 0;
  for (const { item, rect: geometry, minimized } of placed.windows) {
    const rect = windowLayer === 0 ? geometry : { ...geometry, z: geometry.z + windowLayer };
    placements.set(item.id, rect);
    const axes = item.lock?.move ? null : dragAxes(item, cfg);
    const titleBand = Math.min(handleSize, rect.h);
    if (axes) {
      affordances.push({
        id: `${DESKTOP_DRAG_PREFIX}${item.id}`,
        kind: DRAG_KIND[axes],
        rect: { ...rect, h: titleBand },
        cursor: 'grab',
        label: 'move',
        childId: item.id,
        travel: { x: axes !== 'y', y: axes !== 'x' },
      });
    }
    const resize = minimized
      ? []
      : resizeAffordances(
          item,
          rect,
          container,
          cfg,
          resizeEdges(item, cfg),
          axes ? titleBand : 0,
          windowControls(item, cfg).length > 0,
        );
    affordances.push(...resize);
    const resizeRect = (edge: Edge) =>
      resize.find(({ id }) => id === `${DESKTOP_RESIZE_PREFIX}${edge}:${item.id}`)?.rect;
    const controls = controlAffordances(
      shaded.has(item.id)
        ? withPlacement(item, { controls: windowControls(item, cfg).filter((c) => c !== 'depth') })
        : item,
      rect,
      minimized,
      cfg,
      handleSize,
      axes !== null,
      {
        north: resizeRect('n')?.h ?? 0,
        south: resizeRect('s')?.h ?? 0,
        start: resizeRect('w')?.w ?? 0,
        end: resizeRect('e')?.w ?? 0,
        startCorner: resizeRect('nw'),
        endCorner: resizeRect('ne'),
        bottomStartCorner: resizeRect('sw'),
        bottomEndCorner: resizeRect('se'),
      },
    );
    affordances.push(...controls);
    overW = Math.max(overW, rect.x + rect.w - container.w);
    overH = Math.max(overH, rect.y + rect.h - container.h);
    overLeft = Math.max(overLeft, -rect.x);
    overTop = Math.max(overTop, -rect.y);
  }
  const rank = placed.windows.length;

  trace(
    'layout',
    `desktop: ${rank} windows over ${icons.length} icons in ${inner?.name ?? 'nothing'}`,
  );
  const out: LayoutResult<string> = { ...result, placements, affordances };
  if (windowPreview) out.isPreview = true;
  delete out.unplaced;
  delete out.overflow;
  if (unplaced.length > 0) out.unplaced = unplaced;
  const over =
    cfg.overflowMode !== 'clip' && (overW > 0 || overH > 0 || overLeft > 0 || overTop > 0);
  if (over) {
    out.overflow = { w: Math.max(0, overW), h: Math.max(0, overH) };
    if (overLeft > 0) out.overflow.left = overLeft;
    if (overTop > 0) out.overflow.top = overTop;
  }
  return out;
}
