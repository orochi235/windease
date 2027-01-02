import { requestClose } from '../close.js';
import type { Affordance, LayoutItem, PlacementProposal, Rect, Size } from '../layout-types.js';
import { descendantDestroyLock } from '../layout-types.js';
import { asNodeId } from '../node.js';
import type { Store } from '../store/index.js';
import { trace } from '../trace.js';
import { isPinned } from './capacity.js';
import type { ConfigConflict } from './config-check.js';
import { itemSize } from './item-place.js';
import { placementOf, withPlacement } from './placement-of.js';

/** The boxes `controls` can list, in config or in a window's placement. */
export const DESKTOP_CONTROLS = ['close', 'minimize', 'zoom', 'depth'] as const;

/** One window control. */
export type DesktopControl = (typeof DESKTOP_CONTROLS)[number];

/** The ends of the title band `controlsSide` accepts. */
export const DESKTOP_CONTROLS_SIDE = ['start', 'end'] as const;

/** Affordance id prefixes for the window controls. */
export const DESKTOP_MINIMIZE_PREFIX = 'desktop:minimize:';
export const DESKTOP_CLOSE_PREFIX = 'desktop:close:';
export const DESKTOP_ZOOM_PREFIX = 'desktop:zoom:';
export const DESKTOP_DEPTH_PREFIX = 'desktop:depth:';

const PREFIXES = [
  DESKTOP_CLOSE_PREFIX,
  DESKTOP_MINIMIZE_PREFIX,
  DESKTOP_ZOOM_PREFIX,
  DESKTOP_DEPTH_PREFIX,
] as const;

/** Placement key a zoomed window keeps its pre-zoom rect under. */
export const ZOOM_RECORD_KEY = 'zoomRecord';

/** Original footprint of an automatic slot after a gesture changes its window. */
export const CASCADE_FOOTPRINT = 'desktopCascade';

/** Placement key a shade held away from its saved position keeps that position under. */
export const SHADE_POSITION_KEY = 'shadePosition';

export interface ShadePosition {
  wrote: Partial<Pick<Rect, 'x' | 'y'>>;
  prior: Partial<Pick<Rect, 'x' | 'y'>>;
  reservedCascade?: true;
  neighbor?: true;
}

function savedAxis(
  placement: Record<string, unknown>,
  record: ShadePosition | undefined,
  axis: 'x' | 'y',
) {
  const current = placement[axis];
  const held = record?.wrote?.[axis];
  if (!record?.prior || !finite(held) || current !== held) return current;
  const prior = record.prior[axis];
  return finite(prior) ? prior : undefined;
}

function restoreShadePosition(placement: Record<string, unknown>) {
  const record = placement[SHADE_POSITION_KEY] as ShadePosition | undefined;
  if (!record?.wrote || !record.prior) return undefined;
  // A moved cascade shade now has an explicit position on both axes.
  if (
    (!finite(record.prior.x) || !finite(record.prior.y)) &&
    (placement.x !== (record.wrote.x ?? record.prior.x) ||
      placement.y !== (record.wrote.y ?? record.prior.y))
  )
    return undefined;
  return {
    x: savedAxis(placement, record, 'x'),
    y: savedAxis(placement, record, 'y'),
    ...(record.reservedCascade ? { [CASCADE_FOOTPRINT]: undefined } : {}),
  };
}

/**
 * What `zoom` wrote and what it replaced, as `sizeRecord` keeps for a float.
 * A window counts as zoomed whenever its placement exactly matches `wrote`,
 * including when a host later returns it to that rectangle. A host can clear
 * the record by patching `ZOOM_RECORD_KEY` to `undefined` with its geometry update.
 */
export interface ZoomRecord {
  /** The size a content-sized window showed at, which its stored size does not say. */
  displayedSize?: Size;
  wrote: { x: number; y: number; size: Size };
  /** The prior stored position, or the displayed position of a cascaded window. */
  prior: {
    x: number;
    y: number;
    size: { w?: number; h?: number } | null;
    /** Restore this window's place in the cascade. */
    cascaded?: true;
    /** The window had a reserved cascade footprint before the zoom, so unzooming keeps it. */
    reserved?: true;
    /** Stored axes of a cascaded window that was only partially positioned. */
    coordinates?: Partial<Pick<Rect, 'x' | 'y'>>;
  };
}

/** The `container.config` keys for window controls. */
export interface DesktopControlsConfig {
  /** Shorthand for `controls: ['minimize']`, kept for configs that predate it:
   *  a click box at the band's end that flips the window's `minimized`, and one
   *  over each iconified window that restores it. Ignored when `controls` is set. */
  minimizable?: boolean;
  /** The click boxes each title band carries, in order. A window's own
   *  `placement.controls` overrides it, and `[]` there turns them off. */
  controls?: readonly DesktopControl[];
  /** The end of the title band the boxes sit at. Default `'end'`. */
  controlsSide?: (typeof DESKTOP_CONTROLS_SIDE)[number];
}

/** Adds what `controls` makes of the older shorthand to a composite's spec. */
export function withControlConflicts<T extends { configConflicts: ConfigConflict[] }>(spec: T): T {
  return {
    ...spec,
    configConflicts: [
      ...spec.configConflicts,
      { kind: 'ignored', key: 'minimizable', when: ['controls'] },
    ],
  };
}

/** The id behind a control affordance and which control it is, or null when the
 *  id is not one. */
export function parseControl(affordanceId: string): { control: DesktopControl; id: string } | null {
  for (const prefix of PREFIXES) {
    if (affordanceId.startsWith(prefix)) {
      const control = prefix.slice('desktop:'.length, -1) as DesktopControl;
      return { control, id: affordanceId.slice(prefix.length) };
    }
  }
  return null;
}

function validList(value: unknown): DesktopControl[] | null {
  if (!Array.isArray(value)) return null;
  const out: DesktopControl[] = [];
  for (const c of value) {
    if (DESKTOP_CONTROLS.includes(c) && !out.includes(c)) out.push(c);
  }
  return out;
}

/** Whether a desktop can offer Close for this item before considering locks. */
export function offersClose(item: LayoutItem, cfg: DesktopControlsConfig): boolean {
  const own = placementOf(item).controls;
  const controls = Array.isArray(own) ? own : cfg.controls;
  return Array.isArray(controls) && controls.includes('close');
}

/** The controls `item`'s title band carries, in order. */
export function windowControls(item: LayoutItem, cfg: DesktopControlsConfig): DesktopControl[] {
  const list =
    validList(placementOf(item).controls) ??
    validList(cfg.controls) ??
    (cfg.minimizable ? ['minimize'] : []);
  const noZoom = item.lock?.move || item.lock?.resize;
  const noClose = item.lock?.hide || item.lock?.destroy || item[descendantDestroyLock];
  const noDepth = isPinned(item);
  if (!noZoom && !noClose && !noDepth) return list;
  return list.filter(
    (control) =>
      !(control === 'zoom' && noZoom) &&
      !(control === 'close' && noClose) &&
      !(control === 'depth' && noDepth),
  );
}

function sameSize(a: unknown, b: Size): boolean {
  const s = a as { w?: unknown; h?: unknown } | undefined;
  return s?.w === b.w && s?.h === b.h;
}

const finite = (value: unknown): value is number =>
  typeof value === 'number' && Number.isFinite(value);

type PriorSize = ZoomRecord['prior']['size'];

/** Whether a zoom record can hold `size` as the one to restore. */
function isPriorSize(size: unknown): size is PriorSize {
  if (size === null) return true;
  if (typeof size !== 'object' || Array.isArray(size)) return false;
  const { w, h } = size as { w?: unknown; h?: unknown };
  return (w === undefined || finite(w)) && (h === undefined || finite(h));
}

/** The part of a stored `placement.size` a record can hold. The layout ignores
 *  the rest, so the window restores to what it showed. */
function priorSize(size: unknown): PriorSize {
  if (size === undefined || size === null) return null;
  if (isPriorSize(size)) return size;
  const { w, h } = size as { w?: unknown; h?: unknown };
  if (!finite(w) && !finite(h)) return null;
  return { ...(finite(w) ? { w } : {}), ...(finite(h) ? { h } : {}) };
}

/** The record of a window that is zoomed now, or undefined. */
export function zoomOf(placement: Record<string, unknown> | undefined): ZoomRecord | undefined {
  const rec = placement?.[ZOOM_RECORD_KEY] as ZoomRecord | undefined;
  if (
    !rec?.wrote ||
    !finite(rec.wrote.x) ||
    !finite(rec.wrote.y) ||
    !finite(rec.wrote.size?.w) ||
    !finite(rec.wrote.size?.h) ||
    !rec.prior ||
    !finite(rec.prior.x) ||
    !finite(rec.prior.y) ||
    !isPriorSize(rec.prior.size) ||
    (rec.prior.cascaded !== undefined && rec.prior.cascaded !== true)
  )
    return undefined;
  const coordinates = rec.prior.coordinates;
  if (
    coordinates !== undefined &&
    (typeof coordinates !== 'object' ||
      coordinates === null ||
      Array.isArray(coordinates) ||
      (coordinates.x !== undefined && !finite(coordinates.x)) ||
      (coordinates.y !== undefined && !finite(coordinates.y)))
  )
    return undefined;
  const { x, y, size } = rec.wrote;
  const shade = placement?.[SHADE_POSITION_KEY] as ShadePosition | undefined;
  if (
    !placement ||
    savedAxis(placement, shade, 'x') !== x ||
    savedAxis(placement, shade, 'y') !== y ||
    !sameSize(placement.size, size)
  )
    return undefined;
  const { displayedSize } = rec;
  if (
    displayedSize !== undefined &&
    (!finite(displayedSize?.w) ||
      !finite(displayedSize?.h) ||
      displayedSize.w <= 0 ||
      displayedSize.h <= 0)
  ) {
    return { wrote: rec.wrote, prior: rec.prior };
  }
  return rec;
}

/** Drop zoom metadata and restore the size only while the zoom still owns it. */
export function discardDesktopZoom(placement: Record<string, unknown>): Record<string, unknown> {
  if (placement[ZOOM_RECORD_KEY] === undefined && placement[SHADE_POSITION_KEY] === undefined)
    return {};
  const zoom = zoomOf(placement);
  return {
    ...restoreShadePosition(placement),
    ...(placement[SHADE_POSITION_KEY] !== undefined ? { [SHADE_POSITION_KEY]: undefined } : {}),
    ...(placement[ZOOM_RECORD_KEY] !== undefined ? { [ZOOM_RECORD_KEY]: undefined } : {}),
    ...(zoom ? { size: zoom.prior.size ?? undefined } : {}),
  };
}

export function zoomSize(container: Size, max?: Partial<Size>): Size | undefined {
  const size = {
    w: Math.min(container.w, max?.w ?? Number.POSITIVE_INFINITY),
    h: Math.min(container.h, max?.h ?? Number.POSITIVE_INFINITY),
  };
  if (Number.isFinite(size.w) && Number.isFinite(size.h) && size.w > 0 && size.h > 0) return size;
}

function controlBox(
  control: DesktopControl,
  item: LayoutItem,
  box: Rect,
  minimized: boolean,
): Affordance {
  const label =
    control === 'close'
      ? 'close'
      : control === 'depth'
        ? 'toggle depth'
        : control === 'zoom'
          ? zoomOf(placementOf(item))
            ? 'restore size'
            : 'zoom'
          : minimized
            ? 'restore'
            : 'minimize';
  return {
    id: `desktop:${control}:${item.id}`,
    kind: 'click',
    rect: box,
    cursor: 'pointer',
    label,
    action: label,
    childId: item.id,
    ...(control === 'zoom' ? { affects: [item.id] } : {}),
  };
}

/** The restore box drawn over a window minimized to an icon. */
export function iconRestore(item: LayoutItem, rect: Rect): Affordance {
  return controlBox('minimize', item, rect, true);
}

/** Pack square controls in the largest available part of the title band,
 *  keeping the live resize edges and corners clear. */
export function controlAffordances(
  item: LayoutItem,
  rect: Rect,
  minimized: boolean,
  cfg: DesktopControlsConfig,
  handleSize: number,
  draggable: boolean,
  resize: {
    north: number;
    south: number;
    start: number;
    end: number;
    startCorner: Rect | undefined;
    endCorner: Rect | undefined;
    bottomStartCorner: Rect | undefined;
    bottomEndCorner: Rect | undefined;
  },
): Affordance[] {
  const list = windowControls(item, cfg);
  if (list.length === 0) return [];
  const band = Math.min(handleSize, rect.h - resize.south);
  const slots = list.length + Number(draggable);
  const topEdges = [resize.north];
  const bottomEdges = [band];
  for (const corner of [resize.startCorner, resize.endCorner]) {
    if (corner) topEdges.push(Math.max(resize.north, corner.y + corner.h - rect.y));
  }
  for (const corner of [resize.bottomStartCorner, resize.bottomEndCorner]) {
    if (corner) bottomEdges.push(Math.min(band, corner.y - rect.y));
  }
  let best = { top: resize.north, start: resize.start, end: resize.end, side: 0 };
  const consider = (top: number, bottom: number, reserve = slots) => {
    if (bottom <= top) return;
    const inset = (corner: Rect | undefined) =>
      corner && corner.y < rect.y + bottom && corner.y + corner.h > rect.y + top ? corner.w : 0;
    const start = Math.max(
      resize.start,
      inset(resize.startCorner),
      inset(resize.bottomStartCorner),
    );
    const end = Math.max(resize.end, inset(resize.endCorner), inset(resize.bottomEndCorner));
    const side = Math.min(handleSize, bottom - top, (rect.w - start - end) / reserve);
    if (side > best.side) best = { top, start, end, side };
  };
  for (const top of topEdges) {
    for (const bottom of bottomEdges) consider(top, bottom);
  }
  if (best.side <= 0 && resize.north > 0) {
    // Partial overlap is intentional: leave a slot for the north resize grip.
    for (const bottom of bottomEdges) consider(0, bottom, Math.max(slots, list.length + 1));
  }
  if (best.side <= 0) {
    const bottom = rect.h - resize.south;
    for (const top of topEdges) consider(top, bottom);
  }
  const { top, side, start: startInset, end: endInset } = best;
  if (side <= 0) return [];
  const start =
    cfg.controlsSide === 'start'
      ? rect.x + startInset
      : rect.x + rect.w - endInset - list.length * side;
  return list.map((control, i) =>
    controlBox(
      control,
      item,
      { x: start + i * side, y: rect.y + top, z: rect.z, w: side, h: side },
      minimized,
    ),
  );
}

/**
 * Answers a click on a control box. `shown` is where the window shows, which
 * zoom saves: a cascaded window has no stored `x` / `y` to save. `maxSize` is
 * the cap the layout holds the window to.
 */
export function dispatchControl(
  store: Pick<Store, 'truth' | 'events'>,
  affordanceId: string,
  shown: (id: string) => Rect | undefined,
  container: Size,
  maxSize?: Size,
  contentSize?: Size,
): readonly PlacementProposal[] | void {
  const parsed = parseControl(affordanceId);
  if (!parsed) return;
  const id = asNodeId(parsed.id);
  if (parsed.control === 'close') {
    requestClose(store, id);
    return;
  }
  if (parsed.control === 'depth') return;
  const placement = store.truth.getNode(id)?.membership?.placement ?? {};
  if (parsed.control === 'minimize') {
    const minimized = placement.minimized === true;
    trace('layout', `desktop: ${id} ${minimized ? 'restored' : 'minimized'} by its toggle`);
    const patch: Record<string, unknown> = { minimized: !minimized };
    if (minimized && placement[SHADE_POSITION_KEY] !== undefined) {
      Object.assign(patch, restoreShadePosition(placement), { [SHADE_POSITION_KEY]: undefined });
    }
    return [{ id, patch }];
  }
  for (const axis of ['move', 'resize'] as const) {
    if (store.truth.isLocked(id, axis)) {
      trace('layout', `desktop: ${id} zoom refused (lock.${axis})`);
      return;
    }
  }
  const zoomed = zoomOf(placement);
  if (zoomed) {
    const { x, y, size, cascaded, reserved, coordinates } = zoomed.prior;
    trace('layout', `desktop: ${id} unzoomed to ${cascaded ? 'the cascade' : `${x},${y}`}`);
    const patch: Record<string, unknown> = {
      x: cascaded ? coordinates?.x : x,
      y: cascaded ? coordinates?.y : y,
      size: size ?? undefined,
      [ZOOM_RECORD_KEY]: undefined,
    };
    if (cascaded && !reserved && placement[CASCADE_FOOTPRINT] !== undefined)
      patch[CASCADE_FOOTPRINT] = undefined;
    if (placement.minimized === true) patch.minimized = undefined;
    if (placement[SHADE_POSITION_KEY] !== undefined) patch[SHADE_POSITION_KEY] = undefined;
    return [{ id, patch }];
  }
  const rect = shown(id);
  if (!rect) return;
  const size = zoomSize(container, maxSize);
  if (!size) return;
  const prior = priorSize(placement.size);
  const { x, y } = restoreShadePosition(placement) ?? placement;
  const storedX = finite(x) ? x : undefined;
  const storedY = finite(y) ? y : undefined;
  const record: ZoomRecord = {
    wrote: { x: 0, y: 0, size },
    ...(contentSize ? { displayedSize: contentSize } : {}),
    prior:
      storedX !== undefined && storedY !== undefined
        ? { x: storedX, y: storedY, size: prior }
        : {
            x: rect.x,
            y: rect.y,
            size: prior,
            cascaded: true,
            ...(placement[CASCADE_FOOTPRINT] !== undefined &&
            !(placement[SHADE_POSITION_KEY] as ShadePosition | undefined)?.reservedCascade
              ? { reserved: true }
              : {}),
            ...(storedX !== undefined ? { coordinates: { x: storedX } } : {}),
            ...(storedY !== undefined ? { coordinates: { y: storedY } } : {}),
          },
  };
  const patch: Record<string, unknown> = { x: 0, y: 0, size, [ZOOM_RECORD_KEY]: record };
  if (placement.minimized === true) patch.minimized = undefined;
  if (placement[SHADE_POSITION_KEY] !== undefined) patch[SHADE_POSITION_KEY] = undefined;
  trace('layout', `desktop: ${id} zoomed to ${size.w}x${size.h} from ${rect.x},${rect.y}`);
  return [{ id, patch }];
}

/**
 * What a title-band drag writes besides the position when the window carries a
 * zoom record: the pre-zoom size, if it is still zoomed, so the drag restores
 * it as macOS does, and the record's removal either way. The restored window
 * keeps the pointer at the same fraction of its band. Null with no record, and
 * under `lock.resize`, where the drag only moves the window: see
 * {@link moveDesktopRecords}.
 */
export function unzoomForDrag(
  store: Pick<Store, 'truth'>,
  item: LayoutItem,
  band: Rect,
  at: { x: number; y: number },
  handleSize: number,
  shadeHeight: number | undefined,
  pointer:
    | { x?: { point: number; start: number }; y?: { point: number; start: number } }
    | undefined,
  handleGrabY?: number,
): { at: { x: number; y: number }; size: Size | null; patch: Record<string, unknown> } | null {
  const placement = placementOf(item);
  if (placement[ZOOM_RECORD_KEY] === undefined) return null;
  const clear = { [ZOOM_RECORD_KEY]: undefined };
  const zoomed = zoomOf(placement);
  if (!zoomed) return { at, size: itemSize(item), patch: clear };
  if (store.truth.isLocked(asNodeId(item.id), 'resize')) {
    trace('layout', `desktop: ${item.id} drag keeps its zoom (lock.resize)`);
    return null;
  }
  const prior = zoomed.prior.size;
  const restored = withPlacement(item, {});
  if (prior) restored.placement = { ...restored.placement, size: prior };
  else delete restored.placement?.size;
  const display = zoomed.displayedSize;
  if (display) {
    const sizing = item.hints?.sizing;
    const natural = item.natural;
    const currentWidth = sizing?.w === 'content' || !natural?.w;
    const wrapsAtRestoredWidth =
      sizing?.w !== 'content' && (sizing?.h === 'content' || prior?.w !== undefined);
    const currentHeight = !wrapsAtRestoredWidth;
    restored.natural = {
      w: currentWidth ? natural?.w || item.hints?.preferredSize?.w || display.w : display.w,
      h: currentHeight ? natural?.h || item.hints?.preferredSize?.h || display.h : display.h,
    };
  }
  const size = itemSize(restored);
  const grip = (start: number, origin: number, extent: number) =>
    Math.max(0, Math.min(1, (start - origin) / extent));
  const x =
    pointer?.x && size && band.w > 0
      ? pointer.x.point - grip(pointer.x.start, band.x, band.w) * size.w
      : at.x;
  const y =
    pointer?.y && size && band.h > 0
      ? pointer.y.point -
        (handleGrabY ?? grip(pointer.y.start, band.y, band.h)) *
          Math.min(handleSize, shadeHeight ?? size.h)
      : at.y;
  trace('layout', `desktop: ${item.id} unzoomed by a drag`);
  const shade = placement.minimized === true ? {} : restoreShadePosition(placement);
  return {
    at: { x, y },
    size,
    patch: {
      ...clear,
      ...shade,
      size: prior ?? undefined,
    },
  };
}

/** Keep an active zoom on the moved window and release any shade axes the drag owns. */
export function moveDesktopRecords(
  item: LayoutItem,
  to: { x?: number; y?: number },
  keepZoom = true,
): Record<string, unknown> {
  const placement = placementOf(item);
  const zoomed = zoomOf(placement);
  const shade = placement[SHADE_POSITION_KEY] as ShadePosition | undefined;
  const x = to.x !== placement.x ? to.x : undefined;
  const y = to.y !== placement.y ? to.y : undefined;
  const patch: Record<string, unknown> = {};
  if (keepZoom && zoomed) {
    patch[ZOOM_RECORD_KEY] = {
      ...zoomed,
      wrote: { x: x ?? zoomed.wrote.x, y: y ?? zoomed.wrote.y, size: zoomed.wrote.size },
    };
  }
  if (shade?.wrote && shade.prior && (x !== undefined || y !== undefined)) {
    if (!finite(shade.prior.x) || !finite(shade.prior.y)) {
      patch[SHADE_POSITION_KEY] = undefined;
    } else {
      const heldX = x === undefined ? shade.wrote.x : undefined;
      const heldY = y === undefined ? shade.wrote.y : undefined;
      if (heldX !== shade.wrote.x || heldY !== shade.wrote.y) {
        patch[SHADE_POSITION_KEY] =
          heldX === undefined && heldY === undefined
            ? undefined
            : ({
                prior: shade.prior,
                wrote: {
                  ...(heldX === undefined ? {} : { x: heldX }),
                  ...(heldY === undefined ? {} : { y: heldY }),
                },
              } satisfies ShadePosition);
      }
    }
  }
  return patch;
}
