import { type DragLog, logHint, noteDragWrite } from './drag-log.js';
import { type EndpointResize, RESIZE_ENDPOINT } from './layout/placement-proposal.js';
import {
  DEFAULT_BURY_THRESHOLD,
  permitsRevealTravel,
  SEAM_SIBLINGS,
  SEAM_SIZE,
} from './layout/seam-bury.js';
import { limitHints } from './layout-node-adapter.js';
import type { Affordance, AffordanceBury, LayoutEvent, Rect } from './layout-types.js';
import type { Node, NodeId } from './node.js';
import type { Store } from './store/index.js';
import { whenTransactionSettles } from './store/transaction.js';
import type { StoreView } from './store/view.js';
import { trace } from './trace.js';
import {
  columnExtent,
  type GroupMember,
  type SharedGroup,
  type SizedRoot,
  solveSizes,
} from './workspace-sizes.js';

/**
 * A draggable seam between two roots the host arranges itself. Roots have no
 * parent to tile them, so nothing emits this seam for them: the host says
 * which two roots it lies between. The first declaration for a pair is used.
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
  /** Required space outside each root's measured box, in workspace pixels.
   *  Omitted sides use zero. Include fixed margins and omit alignment slack. */
  outside?: ReadonlyMap<NodeId, { left?: number; right?: number; top?: number; bottom?: number }>;
  /** Converts root-local child limits to workspace pixels. Omitted scales are 1.
   *  The root's own size, floor, and ceiling hints already use workspace pixels. */
  scales?: ReadonlyMap<NodeId, { scaleX: number; scaleY: number }>;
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
/** What arithmetic alone can leave between two limits that meet. */
const ROUNDING = 1e-3;

// Keep the separator distinct from dashes and literal escapes inside root ids.
const seamPart = (id: NodeId) => id.replaceAll('%', '%25').replaceAll('-', '%2D');
const seamId = (seam: WorkspaceSeam) =>
  `workspace-seam-${seamPart(seam.before)}-${seamPart(seam.after)}`;
function declaredSeams(input: WorkspaceInput): WorkspaceSeam[] {
  const byPair = new Map<string, WorkspaceSeam>();
  for (const seam of input.seams) {
    const id = seamId(seam);
    if (byPair.has(id)) trace('workspace', `seam: ${id} duplicate ignored`);
    else if (hasEndpoints(input, seam)) byPair.set(id, seam);
  }
  return [...byPair.values()];
}

const sizedOf = (seam: WorkspaceSeam) => (seam.sizes === 'after' ? seam.after : seam.before);
const flexibleOf = (seam: WorkspaceSeam) => (seam.sizes === 'after' ? seam.before : seam.after);
const dim = (axis: 'x' | 'y') => (axis === 'x' ? 'w' : 'h');

/** Reads one node. Arranging reads what the store has published, like every
 *  other render path; a drag reads truth, or moves arriving inside a throttled
 *  store's publish window would each start from the same stale size. */
type Read = StoreView;

function isHidden(node: Node | undefined): boolean {
  const state = node?.lifecycle.state;
  return state === 'hidden' || state === 'destroyed';
}

function storedSize(read: Read, id: NodeId, axis: 'x' | 'y'): number | undefined {
  const v = read.getNode(id)?.hints?.size?.[dim(axis)];
  return typeof v === 'number' && Number.isFinite(v) && v >= 0 ? v : undefined;
}

/** A root's own size hints, held to what the panes inside it need. */
function limitsOf(input: WorkspaceInput, read: Read, id: NodeId) {
  const node = read.getNode(id);
  return node && limitHints(read, node, undefined, input.scales?.get(id));
}

function floorOf(input: WorkspaceInput, read: Read, id: NodeId, axis: 'x' | 'y'): number {
  const v = limitsOf(input, read, id)?.minSize?.[dim(axis)];
  return typeof v === 'number' && Number.isFinite(v) && v > 0 ? v : 0;
}

function ceilingOf(input: WorkspaceInput, read: Read, id: NodeId, axis: 'x' | 'y'): number {
  const v = limitsOf(input, read, id)?.maxSize?.[dim(axis)];
  return typeof v === 'number' && Number.isFinite(v) && v >= 0 ? v : Number.POSITIVE_INFINITY;
}

function hasEndpoints(input: WorkspaceInput, seam: WorkspaceSeam): boolean {
  return input.roots.includes(seam.before) && input.roots.includes(seam.after);
}

/** A lock freezes the seams that resize the same root dimension.
 * Hidden neighbors hold no edge while a visible seam moves. */
function revealResizeLocked(
  read: Read,
  seam: WorkspaceSeam,
  input: WorkspaceInput,
  revealing: NodeId,
  declared: readonly WorkspaceSeam[],
): boolean {
  const sized = sizedOf(seam);
  return declared.some((other) => {
    if (other.axis !== seam.axis || sizedOf(other) !== sized) {
      return false;
    }
    const before = read.getNode(other.before);
    const after = read.getNode(other.after);
    if (!before || !after || before.membership || after.membership) return false;
    if (!read.isLocked(other.before, 'resize') && !read.isLocked(other.after, 'resize'))
      return false;
    if (
      (other.before !== revealing && before.lifecycle.state !== 'visible') ||
      (other.after !== revealing && after.lifecycle.state !== 'visible')
    )
      return false;
    // The revealed root has no live box to test for overlap.
    if (other.before === revealing || other.after === revealing) return true;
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
  travel?: number,
): boolean {
  const read: Read = input.store.truth;
  const declared = declaredSeams(input);
  const seam = declared.find(
    (current) =>
      current.axis === held.axis &&
      sizedOf(current) === sizedOf(held) &&
      current.before === held.before &&
      current.after === held.after &&
      current.overshoot === 'hide',
  );
  if (!seam || zoomedOf(input, read) !== undefined) return false;
  const reveal = revealHandles(input, read, declared).get(seam)?.reveal;
  return reveal?.id === revealId && permitsRevealTravel(reveal, travel);
}

/** One seam resolved against the measured boxes of the roots beside it. */
interface SeamGeometry {
  seam: WorkspaceSeam;
  rect: Rect;
  /** Main-axis extent the two roots hold between them, which a drag conserves. */
  total: number;
  /** The seam's position: the extent of `before`. */
  pos: number;
  facingGap: number;
  affects?: NodeId[] | undefined;
  hasVisibleEndpoints: boolean;
  ceilingMin: number;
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
  const beforeEdge = a[seam.axis] + extentA;
  const facingGap = b[seam.axis] - beforeEdge;
  const center = beforeEdge + facingGap / 2;
  const at = center - thickness / 2;
  const cross = crossEnd - crossStart;
  const rect: Rect = x
    ? { x: at, y: crossStart, z: 0, w: thickness, h: cross }
    : { x: crossStart, y: at, z: 0, w: cross, h: thickness };

  const total = extentA + extentB;
  const floorA = floorOf(input, read, seam.before, seam.axis);
  const floorB = floorOf(input, read, seam.after, seam.axis);
  const visible = (extent: number, floor: number) =>
    extent > 0 || (extent === 0 && floor <= EPSILON);
  if (!Number.isFinite(total)) return undefined;
  return {
    seam,
    rect,
    facingGap,
    total,
    pos: extentA,
    ...pairBounds(input, seam, total, read),
    hasVisibleEndpoints: visible(extentA, floorA) && visible(extentB, floorB),
  };
}

/** The range `before` has in the `total` a seam's two roots hold. `beside` is
 *  the widest root stacked with the sized one: once that alone keeps the
 *  flexible root under its ceiling, the ceiling sets no floor here. */
function pairBounds(
  input: WorkspaceInput,
  seam: WorkspaceSeam,
  total: number,
  read: Read,
  beside = 0,
  outside = 0,
) {
  const { axis } = seam;
  const sized = sizedOf(seam);
  const flexible = flexibleOf(seam);
  const min = floorOf(input, read, sized, axis);
  const max = Math.min(
    ceilingOf(input, read, sized, axis),
    total - floorOf(input, read, flexible, axis),
  );
  const ceiling = ceilingOf(input, read, flexible, axis);
  const ceilingMin =
    beside > 0 && total + outside - beside <= ceiling + EPSILON
      ? Number.NEGATIVE_INFINITY
      : total - ceiling;
  return { min, max, ceilingMin };
}

interface AxisLimits {
  min: number;
  ceilingMin: number;
  max: number;
  visibleNeighbor: boolean;
  affects?: NodeId[];
  hiddenNeighbor: boolean;
  storedLock: boolean;
  liveLock: boolean;
  /** The size the root is drawn at. Absent until it has a saved one. */
  size?: number;
}

function sharesTrack(a: GroupMember, b: GroupMember): boolean {
  const aExtent = a.measured + a.outside;
  const bExtent = b.measured + b.outside;
  const overlap = Math.min(a.along + aExtent, b.along + bExtent) - Math.max(a.along, b.along);
  return aExtent === 0 || bExtent === 0 ? overlap >= -EPSILON : overlap > EPSILON;
}

interface WorkspaceMember extends GroupMember {
  facingGap: number;
}

interface WorkspaceGroup extends SharedGroup {
  columns: WorkspaceMember[][];
}

function groupColumns(members: readonly WorkspaceMember[]): WorkspaceMember[][] {
  const columns: WorkspaceMember[][] = [];
  const ordered = [...members].sort(
    (a, b) =>
      Number(a.after) - Number(b.after) ||
      a.start - b.start ||
      (a.id < b.id ? -1 : a.id > b.id ? 1 : 0),
  );
  for (const member of ordered) {
    const column = columns.find((held) =>
      held.every(
        (other) =>
          other.after === member.after &&
          other.end <= member.start + EPSILON &&
          sharesTrack(member, other),
      ),
    );
    if (column) column.push(member);
    else columns.push([member]);
  }
  return columns;
}

/** Group all seams that control the same dimension of the same root. */
function workspaceSizing(
  input: WorkspaceInput,
  read: Read,
  declared: readonly WorkspaceSeam[],
  describes: true | WorkspaceSeam | undefined,
) {
  const describedRoot = describes && describes !== true ? sizedOf(describes) : undefined;
  const limits = new Map<NodeId, Partial<Record<WorkspaceSeam['axis'], AxisLimits>>>();
  const geometries = new Map<WorkspaceSeam, SeamGeometry>();
  for (const seam of declared) {
    const before = read.getNode(seam.before);
    const after = read.getNode(seam.after);
    if (before?.membership || after?.membership) continue;
    const id = sizedOf(seam);
    const sized = seam.sizes === 'after' ? after : before;
    if (sized?.lifecycle.state !== 'visible') continue;
    const other = seam.sizes === 'after' ? before : after;
    const root = limits.get(id) ?? {};
    limits.set(id, root);
    const axis = root[seam.axis] ?? {
      min: floorOf(input, read, id, seam.axis),
      max: ceilingOf(input, read, id, seam.axis),
      ceilingMin: Number.NEGATIVE_INFINITY,
      visibleNeighbor: false,
      hiddenNeighbor: false,
      storedLock: false,
      liveLock: false,
    };
    root[seam.axis] = axis;
    if (!other || isHidden(other)) {
      axis.hiddenNeighbor = true;
      continue;
    }
    if (other.lifecycle.state !== 'visible') continue;
    const g = resolveSeam(input, seam, read);
    // Missing measurements still share this dimension, unlike a measured
    // neighbor with no overlap. Hidden neighbors were handled above.
    if (g || !input.rects.has(seam.before) || !input.rects.has(seam.after)) {
      axis.visibleNeighbor = true;
      if (sized.lock?.resize || other.lock?.resize) {
        axis.storedLock = true;
        axis.liveLock ||=
          read.isLocked(seam.before, 'resize') || read.isLocked(seam.after, 'resize');
      }
    }
    if (g) {
      geometries.set(seam, g);
      if (describes === true || (id === describedRoot && seam.axis === describes?.axis)) {
        if (axis.affects) axis.affects.push(flexibleOf(seam));
        else axis.affects = [seam.before, seam.after];
      }
    }
  }
  // Seams sharing a flexible pane spend one size budget, even if the DOM still
  // reflects earlier writes. Settle what every root is drawn at once, then
  // project each seam against those sizes.
  const groups = sharedGroups(input, geometries, read);
  const sizes = {
    x: drawnSizes('x', limits, groups, read),
    y: drawnSizes('y', limits, groups, read),
  };
  for (const [id, root] of limits) {
    for (const axis of ['x', 'y'] as const) {
      const size = sizes[axis].get(id);
      if (size !== undefined) root[axis]!.size = size;
    }
  }
  for (const [seam, g] of geometries) {
    const id = sizedOf(seam);
    const group = groups.get(groupKey(seam))!;
    const drawn = sizes[seam.axis];
    let total = group.total;
    let beside = 0;
    let outside = 0;
    let shift = 0;
    for (const column of group.columns) {
      const member = column.find((member) => member.id === id);
      if (member) {
        let gap = member.facingGap;
        for (const peer of column) {
          if (peer === member) continue;
          beside = Math.max(beside, (drawn.get(peer.id) ?? peer.measured) + peer.outside);
          gap = Math.min(gap, peer.facingGap);
        }
        // Keep the handle at the real gap from the edge its drag moves.
        shift = (gap - member.facingGap) / (seam.sizes === 'after' ? -2 : 2);
        outside = member.outside;
        total -= outside;
      } else total -= columnExtent(column, drawn);
    }
    const pos = seam.sizes === 'after' ? total - (g.total - g.pos) : g.pos;
    g.rect[seam.axis] += shift;
    const projected = {
      ...g,
      total,
      pos,
      affects: limits.get(id)![seam.axis]!.affects,
      ...pairBounds(input, seam, total, read, beside, outside),
    };
    geometries.set(seam, projected);
    addLimits(limits.get(id)![seam.axis]!, projected);
  }
  return { limits, geometries, groups };
}

const NO_SIZES: ReadonlyMap<NodeId, number> = new Map();

/** The size each saved root is drawn at on one axis. */
function drawnSizes(
  axis: WorkspaceSeam['axis'],
  limits: ReadonlyMap<NodeId, Partial<Record<WorkspaceSeam['axis'], AxisLimits>>>,
  groups: ReadonlyMap<string, SharedGroup>,
  read: Read,
): ReadonlyMap<NodeId, number> {
  const roots = new Map<NodeId, SizedRoot>();
  for (const [id, { [axis]: own }] of limits) {
    if (!own) continue;
    const saved = storedSize(read, id, axis);
    if (saved === undefined) continue;
    const size = Math.max(own.min, Math.min(own.max, saved));
    // The stored lock, not `isLocked`: suspending locks moves nothing by itself.
    const locked = own.storedLock;
    roots.set(id, {
      size,
      savedAtZero: saved <= 1e-6,
      min: own.min,
      max: Math.max(own.min, own.max),
      locked,
    });
  }
  if (roots.size === 0) return NO_SIZES;
  return solveSizes(
    [...groups.values()].filter((group) => group.axis === axis),
    roots,
  );
}

/** A root's saved size within its own limits, a floor over a ceiling. */
function ownSize(
  input: WorkspaceInput,
  read: Read,
  id: NodeId,
  axis: WorkspaceSeam['axis'],
): number | undefined {
  const saved = storedSize(read, id, axis);
  if (saved === undefined) return undefined;
  return Math.max(
    floorOf(input, read, id, axis),
    Math.min(ceilingOf(input, read, id, axis), saved),
  );
}

const groupKey = (seam: WorkspaceSeam) => `${seam.axis}:${flexibleOf(seam)}`;

function sharedGroups(
  input: WorkspaceInput,
  geometries: ReadonlyMap<WorkspaceSeam, SeamGeometry>,
  read: Read,
): Map<string, WorkspaceGroup> {
  const members = new Map<string, Map<NodeId, WorkspaceMember>>();
  const groups = new Map<string, WorkspaceGroup>();
  for (const [seam, { facingGap }] of geometries) {
    const { axis } = seam;
    const key = groupKey(seam);
    const id = sizedOf(seam);
    const box = input.rects.get(id)!;
    const start = axis === 'x' ? box.y : box.x;
    const space = input.outside?.get(id);
    const leading = (axis === 'x' ? space?.left : space?.top) ?? 0;
    const trailing = (axis === 'x' ? space?.right : space?.bottom) ?? 0;
    const held = members.get(key) ?? new Map<NodeId, WorkspaceMember>();
    members.set(key, held);
    held.set(id, {
      facingGap,
      id,
      measured: box[dim(axis)],
      outside: leading + trailing,
      along: (axis === 'x' ? box.x : box.y) - leading,
      after: seam.sizes === 'after',
      start,
      end: start + (axis === 'x' ? box.h : box.w),
    });
    groups.set(key, {
      flexible: flexibleOf(seam),
      axis,
      total: 0,
      columns: [],
      least: 0,
      most: 0,
    });
  }
  for (const [key, group] of groups) {
    group.columns = groupColumns([...members.get(key)!.values()]);
    group.total = group.columns.reduce(
      (sum, column) =>
        sum + Math.max(0, ...column.map(({ measured, outside }) => measured + outside)),
      input.rects.get(group.flexible)![dim(group.axis)],
    );
    group.least = group.total - ceilingOf(input, read, group.flexible, group.axis);
    group.most = group.total - floorOf(input, read, group.flexible, group.axis);
  }
  return groups;
}

function addLimits(axis: AxisLimits, g: SeamGeometry): void {
  axis.min = Math.max(axis.min, g.min);
  axis.max = Math.min(axis.max, g.total, g.max);
  axis.ceilingMin = Math.max(axis.ceilingMin, g.ceilingMin);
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

/** What shows of the root a hidden one opens from. */
function visibleAnchor(
  input: WorkspaceInput,
  seam: WorkspaceSeam,
  hiddenId: NodeId,
): Box | undefined {
  const anchorId = hiddenId === seam.before ? seam.after : seam.before;
  const anchor = input.rects.get(anchorId);
  const clip = input.clips?.get(anchorId);
  return anchor && clip ? intersect(anchor, clip) : (anchor ?? clip);
}

/** @internal Constrain the drawn handle and its padded hit target by the same root clips. */
export function workspaceAffordanceClip(
  input: WorkspaceInput,
  seam: WorkspaceSeam,
  revealed?: NodeId,
): Box | undefined {
  if (revealed !== undefined) {
    const edge = visibleAnchor(input, seam, revealed);
    const handle = revealHandles(input, input.store.published, declaredSeams(input)).get(seam);
    if (!edge || handle?.reveal?.id !== revealed) return edge;
    const { x, y, w, h } = handle.rect;
    return seam.axis === 'x' ? { ...edge, y, h } : { ...edge, x, w };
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
    beforeEdge < before[start] - EPSILON ||
    beforeEdge > beforeEnd + EPSILON ||
    afterEdge < after[start] - EPSILON ||
    afterEdge > afterEnd + EPSILON
  )
    return { ...clip, w: 0, h: 0 };
  if (beforeEdge > afterEdge + EPSILON) return clip;
  const min = Math.min(before[start], after[start]);
  return { ...clip, [start]: min, [length]: Math.max(beforeEnd, afterEnd) - min };
}

function constrainSeam(
  input: WorkspaceInput,
  g: SeamGeometry,
  limits: AxisLimits,
): SeamGeometry | undefined {
  // A clipped endpoint still constrains the room this seam's roots share,
  // but cannot back a visible handle or accept a stale gesture.
  if (!g.hasVisibleEndpoints || limits.min > limits.max + ROUNDING) return undefined;
  const clip = workspaceAffordanceClip(input, g.seam);
  const rect = clip ? intersect(g.rect, clip) : g.rect;
  if (rect.w <= 0 || rect.h <= 0) return undefined;
  const after = g.seam.sizes === 'after';
  const least = Math.min(Math.max(limits.min, limits.ceilingMin), limits.max);
  const min = after ? g.total - limits.max : least;
  const max = after ? g.total - least : limits.max;
  const { size } = limits;
  const pos =
    size === undefined ? g.pos : Math.min(max, Math.max(min, after ? g.total - size : size));
  return { ...g, rect, min, max, pos };
}

const thresholdOf = (input: WorkspaceInput) => input.buryThreshold ?? DEFAULT_BURY_THRESHOLD;

function buryFor(input: WorkspaceInput, g: SeamGeometry, read: Read): AffordanceBury | undefined {
  const { seam, min, max, total } = g;
  if (seam.overshoot !== 'hide') return undefined;
  const floorBefore = min <= floorOf(input, read, seam.before, seam.axis) + EPSILON;
  const floorAfter = total - max <= floorOf(input, read, seam.after, seam.axis) + EPSILON;
  const fixed = max - min <= EPSILON;
  if (fixed && floorBefore && floorAfter) return undefined;
  const bury: AffordanceBury = { threshold: thresholdOf(input), action: 'hide' };
  if (floorBefore && !read.isLocked(seam.before, 'hide')) bury.atMin = seam.before;
  if (floorAfter && !read.isLocked(seam.after, 'hide')) bury.atMax = seam.after;
  if (fixed) bury.pushAtFixedExtent = true;
  return bury.atMin === undefined && bury.atMax === undefined ? undefined : bury;
}

function liveResizeSeam(input: WorkspaceInput, id: string, read: Read, describe = false) {
  if (zoomedOf(input, read) !== undefined) return undefined;
  const declared = declaredSeams(input);
  const seam = declared.find((current) => seamId(current) === id);
  if (!seam) return undefined;
  const sizing = workspaceSizing(input, read, declared, describe ? seam : undefined);
  const { limits, geometries } = sizing;
  const raw = geometries.get(seam);
  const byAxis = limits.get(sizedOf(seam))?.[seam.axis];
  if (byAxis?.liveLock) return undefined;
  const geometry = raw && byAxis && constrainSeam(input, raw, byAxis);
  return geometry && { geometry, sizing };
}

/** The other roots whose drawn size the root `seam` sizes has a part in: those
 *  sized against the same flexible root, and against theirs in turn. */
function seamSiblings(
  seams: Iterable<WorkspaceSeam>,
  seam: WorkspaceSeam,
  read: Read,
): Set<NodeId> {
  const sized = new Set<NodeId>([sizedOf(seam)]);
  const flexible = new Set<NodeId>();
  let previous = 0;
  while (previous < sized.size + flexible.size) {
    previous = sized.size + flexible.size;
    for (const other of seams) {
      if (other.axis !== seam.axis) continue;
      const fixed = sizedOf(other);
      const center = flexibleOf(other);
      if (sized.has(fixed)) flexible.add(center);
      // An unsaved CSS root holds its measured size and cannot carry a budget
      // between rows. The dragged root is seeded above because it will be saved.
      if (
        flexible.has(center) &&
        !sized.has(fixed) &&
        storedSize(read, fixed, seam.axis) !== undefined
      )
        sized.add(fixed);
    }
  }
  sized.delete(sizedOf(seam));
  return sized;
}

/** The saved sizes that sharing a flexible root draws scaled down or raised, at
 *  what they are drawn at. A drag saves them too: left as they were, the next
 *  arrange would share the room out again around the size the drag reached. */
function sharedSiblings(
  input: WorkspaceInput,
  seam: WorkspaceSeam,
  read: Read,
  { limits, geometries }: ReturnType<typeof workspaceSizing>,
) {
  const { axis } = seam;
  const out = new Map<NodeId, number>();
  for (const id of seamSiblings([...geometries.keys()], seam, read)) {
    const sibling = limits.get(id)?.[axis];
    const drawn = sibling?.size;
    if (drawn === undefined || sibling?.liveLock) continue;
    if (Math.abs(drawn - ownSize(input, read, id, axis)!) > ROUNDING) out.set(id, drawn);
  }
  return out;
}

/** @internal Revalidate the armed edge against the current seam, size and live locks. */
export function canCommitWorkspaceBury(
  input: WorkspaceInput,
  affordanceId: string,
  victim: NodeId,
): boolean {
  const read: Read = input.store.truth;
  const g = liveResizeSeam(input, affordanceId, read)?.geometry;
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
    affects: g.affects ?? [seam.before, seam.after],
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
  const clip = visibleAnchor(input, seam, hiddenId);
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

/** The reveal handles to draw, by the seam each stands in for. A hidden root gets
 *  the first of its seams that has an edge to show it on. Handles on one edge of
 *  one root divide it evenly, in the order the seams are declared. */
function revealHandles(
  input: WorkspaceInput,
  read: Read,
  declared: readonly WorkspaceSeam[],
): Map<WorkspaceSeam, Affordance> {
  const out = new Map<WorkspaceSeam, Affordance>();
  const taken = new Set<NodeId>();
  const edges = new Map<string, WorkspaceSeam[]>();
  for (const seam of declared) {
    const hiddenId = hiddenEndpoint(input, read, seam);
    if (hiddenId === undefined || taken.has(hiddenId)) continue;
    if (revealResizeLocked(read, seam, input, hiddenId, declared)) continue;
    const handle = revealAffordance(input, seam, read);
    if (!handle) continue;
    taken.add(hiddenId);
    out.set(seam, handle);
    const beforeHidden = hiddenId === seam.before;
    const edge = `${seam.axis}:${beforeHidden}:${beforeHidden ? seam.after : seam.before}`;
    const sharing = edges.get(edge);
    if (sharing) sharing.push(seam);
    else edges.set(edge, [seam]);
  }
  for (const sharing of edges.values()) {
    if (sharing.length < 2) continue;
    sharing.forEach((seam, i) => {
      const handle = out.get(seam)!;
      const { rect } = handle;
      const [at, length] = seam.axis === 'x' ? (['y', 'h'] as const) : (['x', 'w'] as const);
      const slice = rect[length] / sharing.length;
      out.set(seam, {
        ...handle,
        rect: { ...rect, [at]: rect[at] + i * slice, [length]: slice },
      });
    });
  }
  return out;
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
    const node = read.getNode(id);
    const state =
      !node || isHidden(node)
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
  const declared = declaredSeams(input);
  const reveals = revealHandles(input, read, declared);
  const { limits, geometries } = workspaceSizing(input, read, declared, true);
  for (const seam of declared) {
    const g = geometries.get(seam);
    const axis = limits.get(sizedOf(seam))?.[seam.axis];
    const constrained = g && axis && constrainSeam(input, g, axis);
    if (constrained && !axis?.liveLock) {
      const affordance = seamAffordance(input, constrained, read);
      const siblings = seamSiblings(declared, seam, read);
      affordances.push(
        siblings.size > 0 ? Object.assign(affordance, { [SEAM_SIBLINGS]: siblings }) : affordance,
      );
    }
    const reveal = reveals.get(seam);
    if (reveal) affordances.push(reveal);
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
      if (group.size !== undefined) sized.size = { ...sized.size, [key]: group.size };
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
 * Roots sized against the same flexible root can have saved sizes that break
 * its floor or its ceiling, and are then drawn smaller or larger than saved.
 * The same transaction saves those at the size they are drawn at, so they hold
 * still while the seam follows the pointer. A resize-locked root is left as it
 * is: it keeps its saved size while the unlocked ones can make room around it.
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
  log?: DragLog,
): void {
  const read: Read = input.store.truth;
  if (event.kind !== 'drag') {
    permits?.(undefined);
    return;
  }
  let resolved = liveResizeSeam(input, event.affordanceId, read, !!(permits || onDispatched));
  if (!resolved) {
    permits?.(undefined);
    return;
  }
  if (permits) {
    const g = resolved.geometry;
    const { before, after, axis } = g.seam;
    const target = sizedOf(g.seam);
    const prior = [read.getNode(before)?.lifecycle, read.getNode(after)?.lifecycle];
    if (!permits(seamAffordance(input, g, read))) return;
    if (read.getNode(before)?.lifecycle !== prior[0] || read.getNode(after)?.lifecycle !== prior[1])
      return;
    resolved = liveResizeSeam(input, event.affordanceId, read, !!onDispatched);
    if (
      !resolved ||
      resolved.geometry.seam.axis !== axis ||
      sizedOf(resolved.geometry.seam) !== target
    )
      return;
  }
  const { geometry: g, sizing } = resolved;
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
  const acknowledge = () => {
    if (!live || !onDispatched) return;
    if (
      !whenTransactionSettles(input.store, (stood) => {
        if (stood) onDispatched(live);
      })
    )
      onDispatched(live);
  };
  // A stale measurement can put the seam outside its new range. An outward
  // drag must stall until the user moves it toward the attainable range.
  if (next === g.pos || delta === 0 || next > g.pos !== delta > 0) {
    acknowledge();
    return;
  }
  const id = sizedOf(seam);
  const key = dim(seam.axis);
  const size = seam.sizes === 'after' ? g.total - next : next;
  const write = (id: NodeId, size: number, hold: boolean) => {
    const root = read.getNode(id);
    const prev = root?.hints?.size;
    const to = { ...prev, [key]: size };
    trace(
      'workspace',
      `seam: ${event.affordanceId} ${id}.${key} ${prev?.[key] ?? 'auto'} → ${size}`,
    );
    input.store.setHints(id, { size: to });
    if (written) noteDragWrite(input.store, written, id);
    if (log && root) logHint(log, root, to, hold, input.store);
  };
  const siblings = sharedSiblings(input, seam, read, sizing);
  input.store.transact(() => {
    for (const [sibling, drawn] of siblings) write(sibling, drawn, true);
    write(id, size, false);
  }, 'dispatchWorkspaceSeam');
  acknowledge();
}
