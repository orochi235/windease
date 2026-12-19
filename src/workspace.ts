import { type EndpointResize, RESIZE_ENDPOINT } from './layout/placement-proposal.js';
import { clampExplicitSizes } from './layout/resize.js';
import { DEFAULT_BURY_THRESHOLD, SEAM_SIZE } from './layout/seam-bury.js';
import { limitHints } from './layout-node-adapter.js';
import type { Affordance, AffordanceBury, LayoutEvent, Rect } from './layout-types.js';
import type { NodeId } from './node.js';
import type { Store } from './store/index.js';
import type { StoreView } from './store/view.js';
import { trace } from './trace.js';

/**
 * A draggable seam between two roots the host arranges itself. Roots have no
 * parent to tile them, so nothing emits this seam for them: the host says
 * which two roots it lies between.
 * @group Workspace
 */
export interface WorkspaceSeam {
  /** The root on the start side of the seam: left of it on `x`, above it on `y`. */
  before: NodeId;
  after: NodeId;
  axis: 'x' | 'y';
  /** Which of the two a drag writes a size to. The other is expected to take
   *  what is left, the way the host's own CSS arranges it. Default `'before'`. */
  sizes?: 'before' | 'after';
  /**
   * `'hide'` lets a drag pushed past a root's floor hide that root on release,
   * and leaves a handle on its neighbor to drag it back with. A root with
   * `lock.hide` is exempt. Absent, the seam stops at the floor.
   */
  overshoot?: 'hide';
}

/**
 * Input to {@link arrangeWorkspace}. `rects` is a measurement the host makes;
 * the core never measures.
 * @group Workspace
 */
export interface WorkspaceInput {
  store: Store;
  /** Every root the workspace shows, whether or not a seam names it. */
  roots: readonly NodeId[];
  seams: readonly WorkspaceSeam[];
  /** Each root's box as the host has laid it out, all in one space. A root
   *  that is hidden, or not yet measured, has none. */
  rects: ReadonlyMap<NodeId, Rect>;
  /** The visible clip of each measured root. Omitted entries use the whole box. */
  clips?: ReadonlyMap<NodeId, Omit<Rect, 'z'>>;
  /** A root that fills the workspace while every other one is withheld.
   *  Absent, the first shown root with `hints.zoom` is; `null` zooms none. */
  zoom?: NodeId | null;
  /** Main-axis thickness of a seam. Defaults to 4. */
  seamSize?: number;
  /** Pixels past a floor before a hide arms. Defaults to 24. */
  buryThreshold?: number;
}

/**
 * What a host does with one root. `'hidden'` is the root's own lifecycle;
 * `'withheld'` is a shown root kept off screen by another's zoom. `size` holds
 * only the axes a seam sizes, and is absent until one has been dragged or the
 * root's `hints.size` set. `fill` marks an axis whose seam has lost its other
 * root to hiding: nothing is left to take the room this root's size leaves, so
 * the size is withheld and the host is told to let the root have it all.
 * @group Workspace
 */
export interface WorkspaceRootLayout {
  state: 'placed' | 'hidden' | 'zoomed' | 'withheld';
  size?: { w?: number; h?: number };
  fill?: { w?: true; h?: true };
}

/** The result of {@link arrangeWorkspace}.
 *  @group Workspace */
export interface WorkspaceLayout {
  roots: Map<NodeId, WorkspaceRootLayout>;
  /** Seams and reveal handles, in the space `rects` were measured in. */
  affordances: Affordance[];
}

/** DOM measurements land a fraction of a pixel off the value that set them. */
const EPSILON = 0.5;

// Keep the separator distinct from dashes and literal escapes inside root ids.
const seamPart = (id: NodeId) => id.replaceAll('%', '%25').replaceAll('-', '%2D');
const seamId = (seam: WorkspaceSeam) =>
  `workspace-seam-${seamPart(seam.before)}-${seamPart(seam.after)}`;
const sizedOf = (seam: WorkspaceSeam) => (seam.sizes === 'after' ? seam.after : seam.before);
const flexibleOf = (seam: WorkspaceSeam) => (seam.sizes === 'after' ? seam.before : seam.after);
const dim = (axis: 'x' | 'y') => (axis === 'x' ? 'w' : 'h');

/** Reads one node. Arranging reads what the store has published, like every
 *  other render path; a drag reads truth, or moves arriving inside a throttled
 *  store's publish window would each start from the same stale size. */
type Read = StoreView;

function isHidden(read: Read, id: NodeId): boolean {
  const state = read.getNode(id)?.lifecycle.state;
  return state === 'hidden' || state === 'destroyed';
}

function storedSize(read: Read, id: NodeId, axis: 'x' | 'y'): number | undefined {
  const v = read.getNode(id)?.hints?.size?.[dim(axis)];
  return typeof v === 'number' && Number.isFinite(v) && v >= 0 ? v : undefined;
}

/** A root's own size hints, held to what the panes inside it need. */
function limitsOf(read: Read, id: NodeId) {
  const node = read.getNode(id);
  return node && limitHints(read, node);
}

function floorOf(read: Read, id: NodeId, axis: 'x' | 'y'): number {
  const v = limitsOf(read, id)?.minSize?.[dim(axis)];
  return typeof v === 'number' && Number.isFinite(v) && v > 0 ? v : 0;
}

function ceilingOf(read: Read, id: NodeId, axis: 'x' | 'y'): number {
  const v = limitsOf(read, id)?.maxSize?.[dim(axis)];
  return typeof v === 'number' && Number.isFinite(v) && v >= 0 ? v : Number.POSITIVE_INFINITY;
}

function hasEndpoints(input: WorkspaceInput, seam: WorkspaceSeam): boolean {
  return input.roots.includes(seam.before) && input.roots.includes(seam.after);
}

/** A lock freezes the seams that resize the same root dimension.
 * Hidden neighbors hold no edge while a visible seam moves. */
function resizeLocked(
  read: Read,
  seam: WorkspaceSeam,
  input: WorkspaceInput,
  mode: 'resize' | 'reveal',
  locked = (id: NodeId) => read.getNode(id)?.lock?.resize === true,
): boolean {
  const sized = sizedOf(seam);
  return input.seams.some((other) => {
    if (!hasEndpoints(input, other) || other.axis !== seam.axis || sizedOf(other) !== sized) {
      return false;
    }
    const before = read.getNode(other.before);
    const after = read.getNode(other.after);
    if (!before || !after || before.membership || after.membership) return false;
    if (!locked(other.before) && !locked(other.after)) return false;
    if (before.lifecycle.state === 'hidden' || after.lifecycle.state === 'hidden') {
      return mode === 'reveal' && other.before === seam.before && other.after === seam.after;
    }
    if (before.lifecycle.state !== 'visible' || after.lifecycle.state !== 'visible') return false;
    const measured = input.rects.has(other.before) && input.rects.has(other.after);
    return !measured || resolveSeam(input, other, read) !== undefined;
  });
}

function hiddenEndpoint(
  input: WorkspaceInput,
  read: Read,
  seam: WorkspaceSeam,
): NodeId | undefined {
  if (!hasEndpoints(input, seam)) return undefined;
  const before = read.getNode(seam.before);
  const after = read.getNode(seam.after);
  if (seam.overshoot !== 'hide' || !before || !after || before.membership || after.membership) {
    return undefined;
  }
  if (before.lifecycle.state === 'hidden' && after.lifecycle.state === 'visible')
    return seam.before;
  if (after.lifecycle.state === 'hidden' && before.lifecycle.state === 'visible') return seam.after;
  return undefined;
}

function revealAnchor(
  input: WorkspaceInput,
  seam: WorkspaceSeam,
  hiddenId: NodeId,
): Rect | undefined {
  const anchor = input.rects.get(hiddenId === seam.before ? seam.after : seam.before);
  return anchor && anchor.w > 0 && anchor.h > 0 ? anchor : undefined;
}

/** @internal Revalidate the reveal against the current seam group and live roots. */
export function canCommitWorkspaceReveal(
  input: WorkspaceInput,
  held: WorkspaceSeam,
  revealId: NodeId,
): boolean {
  const read: Read = input.store.truth;
  const seam = input.seams.find(
    (current) =>
      current.axis === held.axis &&
      sizedOf(current) === sizedOf(held) &&
      current.before === held.before &&
      current.after === held.after &&
      current.overshoot === 'hide',
  );
  return (
    seam !== undefined &&
    zoomedOf(input, read) === undefined &&
    revealAffordance(input, seam, read)?.reveal?.id === revealId &&
    !resizeLocked(read, seam, input, 'reveal', (id) => input.store.truth.isLocked(id, 'resize'))
  );
}

/** One seam resolved against the measured boxes of the roots beside it. */
interface SeamGeometry {
  seam: WorkspaceSeam;
  rect: Rect;
  /** Main-axis extent the two roots hold between them, which a drag conserves. */
  total: number;
  /** The seam's position: the extent of `before`. */
  pos: number;
  hasVisibleEndpoints: boolean;
  min: number;
  max: number;
}

function resolveSeam(
  input: WorkspaceInput,
  seam: WorkspaceSeam,
  read: Read,
): SeamGeometry | undefined {
  if (!hasEndpoints(input, seam)) return undefined;
  const { rects } = input;
  const before = read.getNode(seam.before);
  const afterNode = read.getNode(seam.after);
  if (!before || !afterNode || before.membership || afterNode.membership) return undefined;
  if (before.lifecycle.state !== 'visible' || afterNode.lifecycle.state !== 'visible')
    return undefined;
  const a = rects.get(seam.before);
  const b = rects.get(seam.after);
  if (!a || !b) return undefined;
  const x = seam.axis === 'x';
  const extentA = x ? a.w : a.h;
  const extentB = x ? b.w : b.h;
  const thickness = input.seamSize ?? SEAM_SIZE;

  const crossStart = Math.max(x ? a.y : a.x, x ? b.y : b.x);
  const crossEnd = Math.min(x ? a.y + a.h : a.x + a.w, x ? b.y + b.h : b.x + b.w);
  if (crossEnd - crossStart <= 0) return undefined;
  const center = ((x ? a.x + a.w : a.y + a.h) + (x ? b.x : b.y)) / 2;
  const at = center - thickness / 2;
  const cross = crossEnd - crossStart;
  const rect: Rect = x
    ? { x: at, y: crossStart, z: 0, w: thickness, h: cross }
    : { x: crossStart, y: at, z: 0, w: cross, h: thickness };

  const total = extentA + extentB;
  const floorA = floorOf(read, seam.before, seam.axis);
  const floorB = floorOf(read, seam.after, seam.axis);
  const visible = (extent: number, floor: number) =>
    extent > 0 || (extent === 0 && floor <= EPSILON);
  if (!Number.isFinite(total)) return undefined;
  return {
    seam,
    rect,
    total,
    pos: extentA,
    ...pairBounds(seam, total, read),
    hasVisibleEndpoints: visible(extentA, floorA) && visible(extentB, floorB),
  };
}

function pairBounds(seam: WorkspaceSeam, total: number, read: Read) {
  const { before, after, axis } = seam;
  return {
    min: Math.max(floorOf(read, before, axis), total - ceilingOf(read, after, axis)),
    max: Math.min(ceilingOf(read, before, axis), total - floorOf(read, after, axis)),
  };
}

interface AxisLimits {
  min: number;
  max: number;
  visibleNeighbor: boolean;
  hiddenNeighbor: boolean;
  sharedSize?: number;
}

/** Group all seams that control the same dimension of the same root. */
function workspaceSizing(input: WorkspaceInput, read: Read) {
  const limits = new Map<NodeId, Partial<Record<WorkspaceSeam['axis'], AxisLimits>>>();
  const geometries = new Map<WorkspaceSeam, SeamGeometry>();
  for (const seam of input.seams) {
    if (!hasEndpoints(input, seam)) continue;
    const before = read.getNode(seam.before);
    const after = read.getNode(seam.after);
    if (!before || !after || before.membership || after.membership) continue;
    const id = sizedOf(seam);
    if (read.getNode(id)?.lifecycle.state !== 'visible') continue;
    const other = seam.sizes === 'after' ? before : after;
    const root = limits.get(id) ?? {};
    limits.set(id, root);
    const axis = root[seam.axis] ?? {
      min: floorOf(read, id, seam.axis),
      max: ceilingOf(read, id, seam.axis),
      visibleNeighbor: false,
      hiddenNeighbor: false,
    };
    root[seam.axis] = axis;
    if (isHidden(read, other.id)) {
      axis.hiddenNeighbor = true;
      continue;
    }
    if (other.lifecycle.state !== 'visible') continue;
    const g = resolveSeam(input, seam, read);
    if (!g) {
      // Missing measurements do not mean the neighbor has stopped sharing
      // this dimension. A measured neighbor with no overlap is different.
      axis.visibleNeighbor ||= !input.rects.has(seam.before) || !input.rects.has(seam.after);
      continue;
    }
    axis.visibleNeighbor = true;
    geometries.set(seam, g);
    addLimits(axis, g);
  }
  // Seams sharing a flexible pane spend one size budget, even if the DOM still
  // reflects earlier writes. Measure the whole group once, then project each
  // seam against the sizes the other seams will draw.
  const groups = new Map<NodeId, Partial<Record<WorkspaceSeam['axis'], Map<NodeId, number>>>>();
  const axisFor = (seam: WorkspaceSeam) => limits.get(sizedOf(seam))![seam.axis]!;
  for (const g of geometries.values()) {
    const { seam } = g;
    const neighbor = flexibleOf(seam);
    const axes = groups.get(neighbor) ?? {};
    groups.set(neighbor, axes);
    const measured = axes[seam.axis] ?? new Map<NodeId, number>();
    axes[seam.axis] = measured;
    measured.set(sizedOf(seam), seam.sizes === 'after' ? g.total - g.pos : g.pos);
  }
  const axes = ['x', 'y'] as const;
  for (const [neighbor, group] of groups) {
    for (const axis of axes) {
      const members = group[axis];
      if (!members || members.size < 2) continue;
      const flexible = input.rects.get(neighbor)?.[dim(axis)] ?? 0;
      let budget = flexible - floorOf(read, neighbor, axis);
      const explicit = [];
      for (const id of [...members.keys()].sort()) {
        const extent = members.get(id)!;
        const saved = storedSize(read, id, axis);
        if (saved === undefined) continue;
        budget += extent;
        const min = floorOf(read, id, axis);
        explicit.push({
          id,
          min,
          max: ceilingOf(read, id, axis),
          explicit: Math.max(min, saved),
        });
      }
      for (const [child, size] of clampExplicitSizes({ available: budget, items: explicit })) {
        const childAxis = limits.get(child as NodeId)?.[axis];
        if (childAxis) childAxis.sharedSize = Math.min(childAxis.sharedSize ?? Infinity, size);
      }
    }
  }
  for (const [id, dimensions] of limits) {
    for (const axis of axes) {
      const limits = dimensions[axis];
      if (!limits) continue;
      limits.min = floorOf(read, id, axis);
      limits.max = ceilingOf(read, id, axis);
    }
  }
  for (const [seam, g] of geometries) {
    const group = groups.get(flexibleOf(seam))?.[seam.axis];
    let elsewhere = 0;
    for (const [id, measured] of group ?? []) {
      if (id === sizedOf(seam)) continue;
      const size = limits.get(id)?.[seam.axis]?.sharedSize;
      if (size !== undefined) elsewhere += size - measured;
    }
    const total = g.total - elsewhere;
    const pos = seam.sizes === 'after' ? g.pos - elsewhere : g.pos;
    const projected = { ...g, total, pos, ...pairBounds(seam, total, read) };
    geometries.set(seam, projected);
    addLimits(axisFor(seam), projected);
  }
  return { limits, geometries };
}

function addLimits(axis: AxisLimits, g: SeamGeometry): void {
  const sizesAfter = g.seam.sizes === 'after';
  axis.min = Math.max(axis.min, sizesAfter ? g.total - g.max : g.min);
  axis.max = Math.min(axis.max, g.total, sizesAfter ? g.total - g.min : g.max);
}

type Box = Omit<Rect, 'z'>;

function intersect<T extends Box>(rect: T, clip: Box): T {
  const x = Math.max(rect.x, clip.x);
  const y = Math.max(rect.y, clip.y);
  return {
    ...rect,
    x,
    y,
    w: Math.max(0, Math.min(rect.x + rect.w, clip.x + clip.w) - x),
    h: Math.max(0, Math.min(rect.y + rect.h, clip.y + clip.h) - y),
  };
}

/** @internal Constrain the drawn handle and its padded hit target by the same root clips. */
export function workspaceAffordanceClip(
  input: WorkspaceInput,
  seam: WorkspaceSeam,
  revealed?: NodeId,
): Box | undefined {
  if (revealed !== undefined) {
    const anchorId = revealed === seam.before ? seam.after : seam.before;
    const anchor = input.rects.get(anchorId);
    const clip = input.clips?.get(anchorId);
    return anchor && clip ? intersect(anchor, clip) : (anchor ?? clip);
  }
  const beforeClip = input.clips?.get(seam.before);
  const afterClip = input.clips?.get(seam.after);
  if (!beforeClip && !afterClip) return undefined;
  const beforeRoot = input.rects.get(seam.before);
  const afterRoot = input.rects.get(seam.after);
  const before = beforeClip ?? beforeRoot;
  const after = afterClip ?? afterRoot;
  if (!before || !after) return before ?? after;
  const clip = intersect(before, after);
  // Separate frames can meet at the seam or leave a CSS gap. Bridge that gap
  // only while each frame still exposes the edge facing the other root.
  const start = seam.axis;
  const length = start === 'x' ? 'w' : 'h';
  const beforeEnd = before[start] + before[length];
  const afterEnd = after[start] + after[length];
  if (!beforeRoot || !afterRoot) return clip;
  const beforeEdge = beforeRoot[start] + beforeRoot[length];
  const afterEdge = afterRoot[start];
  if (
    (before[length] === 0 && beforeRoot[length] > 0) ||
    (after[length] === 0 && afterRoot[length] > 0) ||
    beforeEdge > afterEdge + EPSILON ||
    beforeEdge < before[start] - EPSILON ||
    beforeEdge > beforeEnd + EPSILON ||
    afterEdge < after[start] - EPSILON ||
    afterEdge > afterEnd + EPSILON
  )
    return clip;
  const min = Math.min(before[start], after[start]);
  return { ...clip, [start]: min, [length]: Math.max(beforeEnd, afterEnd) - min };
}

function constrainSeam(
  input: WorkspaceInput,
  g: SeamGeometry,
  limits: AxisLimits,
  read: Read,
): SeamGeometry | undefined {
  // A clipped endpoint still constrains the room this seam's roots share,
  // but cannot back a visible handle or accept a stale gesture.
  if (!g.hasVisibleEndpoints || limits.min > limits.max) return undefined;
  const clip = workspaceAffordanceClip(input, g.seam);
  const rect = clip ? intersect(g.rect, clip) : g.rect;
  if (rect.w <= 0 || rect.h <= 0) return undefined;
  const after = g.seam.sizes === 'after';
  const min = after ? g.total - limits.max : limits.min;
  const max = after ? g.total - limits.min : limits.max;
  const saved = limits.sharedSize ?? storedSize(read, sizedOf(g.seam), g.seam.axis);
  const pos =
    saved === undefined ? g.pos : Math.min(max, Math.max(min, after ? g.total - saved : saved));
  return { ...g, rect, min, max, pos };
}

const thresholdOf = (input: WorkspaceInput) => input.buryThreshold ?? DEFAULT_BURY_THRESHOLD;

function buryFor(input: WorkspaceInput, g: SeamGeometry, read: Read): AffordanceBury | undefined {
  const { seam, min, max, total } = g;
  if (seam.overshoot !== 'hide') return undefined;
  const bury: AffordanceBury = { threshold: thresholdOf(input), action: 'hide' };
  if (
    min <= floorOf(read, seam.before, seam.axis) + EPSILON &&
    !read.getNode(seam.before)?.lock?.hide
  ) {
    bury.atMin = seam.before;
  }
  if (
    total - max <= floorOf(read, seam.after, seam.axis) + EPSILON &&
    !read.getNode(seam.after)?.lock?.hide
  ) {
    bury.atMax = seam.after;
  }
  return bury.atMin === undefined && bury.atMax === undefined ? undefined : bury;
}

function liveResizeSeam(input: WorkspaceInput, id: string, read: Read): SeamGeometry | undefined {
  if (zoomedOf(input, read) !== undefined) return undefined;
  const seam = input.seams.find((current) => seamId(current) === id);
  if (
    !seam ||
    resizeLocked(read, seam, input, 'resize', (id) => input.store.truth.isLocked(id, 'resize'))
  )
    return undefined;
  const { limits, geometries } = workspaceSizing(input, read);
  const raw = geometries.get(seam);
  const byAxis = limits.get(sizedOf(seam))?.[seam.axis];
  return raw && byAxis && constrainSeam(input, raw, byAxis, read);
}

/** @internal Revalidate the armed edge against the current seam, size and live locks. */
export function canCommitWorkspaceBury(
  input: WorkspaceInput,
  affordanceId: string,
  victim: NodeId,
): boolean {
  const read: Read = input.store.truth;
  const g = liveResizeSeam(input, affordanceId, read);
  if (!g) return false;
  const bury = buryFor(input, g, read);
  return (
    (bury?.atMin === victim && g.pos <= g.min + EPSILON) ||
    (bury?.atMax === victim && g.pos >= g.max - EPSILON)
  );
}

function seamAffordance(input: WorkspaceInput, g: SeamGeometry, read: Read): Affordance {
  const { seam } = g;
  const x = seam.axis === 'x';
  const bury = buryFor(input, g, read);
  return {
    id: seamId(seam),
    kind: x ? 'resize-x' : 'resize-y',
    rect: g.rect,
    cursor: x ? 'ew-resize' : 'ns-resize',
    childId: sizedOf(seam),
    meta: seam,
    affects: [seam.before, seam.after],
    bounds: {
      orientation: x ? 'horizontal' : 'vertical',
      valueNow: g.pos,
      valueMin: Math.min(g.min, g.pos),
      valueMax: Math.max(g.max, g.pos),
      atMin: g.pos <= g.min + EPSILON,
      atMax: g.pos >= g.max - EPSILON,
    },
    ...(bury ? { bury } : {}),
  };
}

/** The handle that brings back the hidden root of a seam, laid over the edge
 *  of its neighbor that the root would open from. */
function revealAffordance(
  input: WorkspaceInput,
  seam: WorkspaceSeam,
  read: Read,
): Affordance | undefined {
  const hiddenId = hiddenEndpoint(input, read, seam);
  if (hiddenId === undefined) return undefined;
  const beforeHidden = hiddenId === seam.before;
  const v = revealAnchor(input, seam, hiddenId);
  if (!v) return undefined;
  const x = seam.axis === 'x';
  const thickness = Math.min(input.seamSize ?? SEAM_SIZE, x ? v.w : v.h);
  const at = beforeHidden ? (x ? v.x : v.y) : (x ? v.x + v.w : v.y + v.h) - thickness;
  const band = x
    ? { x: at, y: v.y, z: 0, w: thickness, h: v.h }
    : { x: v.x, y: at, z: 0, w: v.w, h: thickness };
  const clip = workspaceAffordanceClip(input, seam, hiddenId);
  const rect = clip ? intersect(band, clip) : band;
  if (rect.w <= 0 || rect.h <= 0) return undefined;
  return {
    id: `workspace-reveal-${hiddenId}`,
    kind: x ? 'resize-x' : 'resize-y',
    rect,
    cursor: x ? 'ew-resize' : 'ns-resize',
    label: 'show',
    childId: hiddenId,
    affects: [hiddenId],
    meta: seam,
    reveal: {
      id: hiddenId,
      threshold: thresholdOf(input),
      direction: beforeHidden ? 1 : -1,
    },
  };
}

/** The root `zoom` names, when it is a shown root of this workspace. */
function zoomedOf(input: WorkspaceInput, read: Read): NodeId | undefined {
  const { zoom } = input;
  const canZoom = (id: NodeId) => {
    const node = read.getNode(id);
    return node?.lifecycle.state === 'visible' && node.membership === undefined;
  };
  if (zoom === null) return undefined;
  if (zoom === undefined) {
    return input.roots.find((id) => read.getNode(id)?.hints?.zoom === true && canZoom(id));
  }
  if (!input.roots.includes(zoom) || !canZoom(zoom)) {
    trace('workspace', `zoom: ${zoom} is not a shown root here; arranging unzoomed`);
    return undefined;
  }
  return zoom;
}

/**
 * Arrange roots that the host lays out itself: which are shown, what size each
 * seam-sized root should take, and the seams between them.
 *
 * A workspace is not a container. Its roots stay roots, placed by whatever the
 * host uses to place them, and this reads their measured boxes to offer what a
 * parent strip would have given them: a seam to drag, a root that hides when
 * the seam is pushed past its floor, and one root zoomed over the rest. A seam
 * drag is {@link dispatchWorkspaceSeam}.
 *
 * @group Workspace
 */
export function arrangeWorkspace(input: WorkspaceInput): WorkspaceLayout {
  const read: Read = input.store.published;
  const roots = new Map<NodeId, WorkspaceRootLayout>();
  const zoomed = zoomedOf(input, read);
  for (const id of input.roots) {
    const state = isHidden(read, id)
      ? 'hidden'
      : zoomed === undefined
        ? 'placed'
        : id === zoomed
          ? 'zoomed'
          : 'withheld';
    roots.set(id, { state });
  }
  if (zoomed !== undefined) {
    trace('workspace', `arrange: ${zoomed} zoomed over ${input.roots.length - 1} roots`);
    return { roots, affordances: [] };
  }

  const affordances: Affordance[] = [];
  const revealed = new Set<NodeId>();
  const { limits, geometries } = workspaceSizing(input, read);
  for (const seam of input.seams) {
    const g = geometries.get(seam);
    const axis = limits.get(sizedOf(seam))?.[seam.axis];
    const constrained = g && axis && constrainSeam(input, g, axis, read);
    if (constrained && !resizeLocked(read, seam, input, 'resize')) {
      affordances.push(seamAffordance(input, constrained, read));
    }
    const reveal =
      g || resizeLocked(read, seam, input, 'reveal')
        ? undefined
        : revealAffordance(input, seam, read);
    if (reveal && !revealed.has(reveal.reveal?.id as NodeId)) {
      revealed.add(reveal.reveal?.id as NodeId);
      affordances.push(reveal);
    }
  }
  for (const [id, dimensions] of limits) {
    const sized = roots.get(id);
    if (sized?.state !== 'placed') continue;
    for (const axis of ['x', 'y'] as const) {
      const group = dimensions[axis];
      if (!group) continue;
      const key = dim(axis);
      if (group.hiddenNeighbor && !group.visibleNeighbor) {
        sized.fill = { ...sized.fill, [key]: true };
        continue;
      }
      const stored = group.sharedSize ?? storedSize(read, id, axis);
      if (stored === undefined) continue;
      const max = Math.max(0, group.max);
      const held = Math.max(floorOf(read, id, axis), Math.min(max, Math.max(group.min, stored)));
      sized.size = { ...sized.size, [key]: held };
    }
  }
  trace(
    'workspace',
    `arrange: ${input.roots.length} roots, ${affordances.length} affordances`,
    Object.fromEntries(roots),
  );
  return { roots, affordances };
}

/**
 * Apply a drag on a workspace seam: write the size it reaches to the root the
 * seam sizes, as `hints.size`, held between both roots' `minSize` and
 * `maxSize`. An event for an affordance this workspace did not emit, and any
 * event while a root is zoomed, writes nothing.
 *
 * It reads the stored size before the measured one, so moves that arrive
 * faster than the host re-measures still accumulate. A dispatch guard may
 * refuse the live seam before it writes.
 *
 * @group Workspace
 */
export function dispatchWorkspaceSeam(
  input: WorkspaceInput,
  event: LayoutEvent,
  written?: Set<NodeId>,
  permits?: (live: Affordance | undefined) => boolean,
  onDispatched?: (live: Affordance) => void,
): void {
  const read: Read = input.store.truth;
  if (event.kind !== 'drag') {
    permits?.(undefined);
    return;
  }
  let g = liveResizeSeam(input, event.affordanceId, read);
  if (!g) {
    permits?.(undefined);
    return;
  }
  if (permits) {
    const { before, after } = g.seam;
    const prior = [read.getNode(before)?.lifecycle, read.getNode(after)?.lifecycle];
    if (!permits(seamAffordance(input, g, read))) return;
    if (read.getNode(before)?.lifecycle !== prior[0] || read.getNode(after)?.lifecycle !== prior[1])
      return;
    g = liveResizeSeam(input, event.affordanceId, read);
    if (!g) return;
  }
  const { seam } = g;
  const endpoint = (event as EndpointResize)[RESIZE_ENDPOINT];
  const end = endpoint === 'min' ? g.min : g.max;
  const delta = endpoint
    ? Number.isFinite(end)
      ? end - g.pos
      : 0
    : seam.axis === 'x'
      ? event.payload.dx
      : event.payload.dy;
  if (delta === undefined || Number.isNaN(delta)) {
    trace('workspace', `seam: ${event.affordanceId} drag delta ${delta} ignored`);
    return;
  }
  const next = Math.min(g.max, Math.max(g.min, g.pos + delta));
  const live = onDispatched && seamAffordance(input, g, read);
  // A stale measurement can put the seam outside its new range. An outward
  // drag must stall until the user moves it toward the attainable range.
  if (next === g.pos || delta === 0 || next > g.pos !== delta > 0) {
    if (live) onDispatched?.(live);
    return;
  }
  const id = sizedOf(seam);
  const key = dim(seam.axis);
  const size = seam.sizes === 'after' ? g.total - next : next;
  const prev = read.getNode(id)?.hints?.size;
  trace('workspace', `seam: ${event.affordanceId} ${id}.${key} ${prev?.[key] ?? 'auto'} → ${size}`);
  input.store.setHints(id, { size: { ...prev, [key]: size } });
  written?.add(id);
  if (live) onDispatched?.(live);
}
