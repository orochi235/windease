import { type DropIntent, SPLIT_PREVIEW, WRAPPED_INSERT_EDGE } from '../dnd/dropIntent.js';
import { edgeScrollDelta } from '../dnd/edgeScroll.js';
import type { NodeId } from '../node.js';
import type { ScreenPoint, ScreenRectInput } from '../space.js';
import { dropBranchVisible } from './branch.js';
import { tearStrategyFor } from './tree.js';
import type { ChildPoints, DropCandidate, DropTarget, DropWorld } from './types.js';

const POINT_PENDING = Symbol();

type TargetLayer = { target: DropTarget; identity: object };

const scrollOwners = new WeakMap<DropTarget, object>();

/** The registration that supplied the resolved scroller, stable across updates. */
export function scrollOwner(target: DropTarget): object | undefined {
  return scrollOwners.get(target);
}

/** The registrations a merged target was built from. */
const registeredLayers = new WeakMap<DropTarget, readonly DropTarget[]>();

const effectiveTargets = new WeakMap<DropTarget, () => DropTarget | undefined>();

/** The registration currently supplying a merged target's fields. */
export function effectiveTarget(target: DropTarget | undefined): DropTarget | undefined {
  if (!target) return undefined;
  const resolve = effectiveTargets.get(target);
  return resolve ? resolve() : target;
}

/**
 * One target from the registrations stacked on an id: the latest wins, with
 * each field it leaves out answered by the one before. Null when none remain.
 */
export function mergedTarget(layers: readonly DropTarget[]): DropTarget | null {
  return mergedRegistrations(layers.map((target) => ({ target, identity: target })));
}

export function mergedRegistrations(layers: readonly TargetLayer[]): DropTarget | null {
  if (layers.length === 0) return null;
  const targets = layers.map(({ target }) => target);
  if (!targets.some((target) => target.present)) {
    const target = mergeAvailableLayers(layers);
    registeredLayers.set(target, targets);
    return target;
  }

  let available: TargetLayer[] = [];
  let merged: DropTarget | undefined;
  const current = () => {
    const next = layers.filter(({ target }) => target.present?.() ?? true);
    if (
      next.length !== available.length ||
      next.some((layer, index) => layer !== available[index])
    ) {
      available = next;
      merged = next.length > 0 ? mergeAvailableLayers(next) : undefined;
    }
    return merged;
  };
  const target = {
    present: () => current() !== undefined,
    mayContain: (point: ScreenPoint) => current()?.mayContain?.(point) ?? true,
    bounds: () => current()?.bounds() ?? null,
    get geometryCarrier() {
      return current()?.geometryCarrier;
    },
    get containingView() {
      return current()?.containingView;
    },
    get frame() {
      return current()?.frame;
    },
    get clips() {
      return current()?.clips;
    },
    get drawnPlacements() {
      return current()?.drawnPlacements;
    },
    get childPoints() {
      return current()?.childPoints;
    },
    get layoutExtent() {
      return current()?.layoutExtent;
    },
    get contentPoint() {
      return current()?.contentPoint;
    },
    get scale() {
      return current()?.scale;
    },
    get depth() {
      return current()?.depth;
    },
    get scroll() {
      return current()?.scroll;
    },
    get acceptPolicy() {
      return current()?.acceptPolicy;
    },
    get cedes() {
      return current()?.cedes;
    },
    get splits() {
      return current()?.splits;
    },
    get getDropIntent() {
      return current()?.getDropIntent;
    },
    get getInsertionIndex() {
      return current()?.getInsertionIndex;
    },
  };
  registeredLayers.set(target as DropTarget, targets);
  effectiveTargets.set(target as DropTarget, current);
  return target as DropTarget;
}

const renderingKeys = [
  'mayContain',
  'geometryCarrier',
  'containingView',
  'frame',
  'clips',
  'layoutExtent',
  'drawnPlacements',
  'childPoints',
  'contentPoint',
  'scale',
  'depth',
  'scroll',
] as const satisfies readonly (keyof DropTarget)[];

const landingKeys = [
  'acceptPolicy',
  'getInsertionIndex',
  'getDropIntent',
  'splits',
  'cedes',
] as const satisfies readonly (keyof DropTarget)[];

const mergeKeys = ['bounds', ...renderingKeys, ...landingKeys] as const satisfies readonly Exclude<
  keyof DropTarget,
  'present' | 'cedesWithResolver'
>[];

type MissingMergeKeys = Exclude<
  keyof DropTarget,
  (typeof mergeKeys)[number] | 'present' | 'cedesWithResolver'
>;

function mergeAvailableLayers(layers: readonly TargetLayer[]): DropTarget {
  const merged: Record<string, unknown> & Record<MissingMergeKeys, never> = {};
  let cedesWithResolver = false;
  let scrollIdentity: object | undefined;
  for (const { target: layer, identity } of layers) {
    // A bounds registration owns the geometry of its box.
    if (layer.bounds !== undefined) {
      for (const key of renderingKeys) delete merged[key];
      scrollIdentity = undefined;
    }
    if (layer.scroll !== undefined) scrollIdentity = identity;
    // Where a drop lands is one question with two forms of answer; a layer
    // that gives either replaces both.
    if (layer.getInsertionIndex || layer.getDropIntent) {
      delete merged.getInsertionIndex;
      delete merged.getDropIntent;
      delete merged.splits;
      if (cedesWithResolver) delete merged.cedes;
    }
    if (layer.cedes !== undefined) cedesWithResolver = layer.cedesWithResolver === true;
    for (const key of mergeKeys) {
      const value = layer[key];
      if (value !== undefined)
        merged[key] = typeof value === 'function' ? value.bind(layer) : value;
    }
  }
  const target = merged as unknown as DropTarget;
  if (scrollIdentity) scrollOwners.set(target, scrollIdentity);
  return target;
}

function contains(r: ScreenRectInput, { x, y }: ScreenPoint): boolean {
  return r.w > 0 && r.h > 0 && x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h;
}

/** The target claiming a hover, and the split intent it took over from an
 *  inner target that ceded the point to it. */
export interface Hit {
  id: NodeId;
  /** The hovered point in the target as it is drawn now, which a preview may have moved. */
  point: ScreenPoint;
  resolution?: { intent: DropIntent | undefined };
}

/** Where the pointer falls in a container as it is drawn. */
export type PointIn = {
  (id: NodeId, view?: DropTarget): ScreenPoint | undefined;
  target(id: NodeId): ScreenPoint | undefined;
};

/**
 * Where `point` falls in each target as it is drawn, so that every target is hit
 * where it belongs without a preview. Undefined for one only a preview draws.
 */
export function drawnPoints(world: DropWorld, point: ScreenPoint): PointIn {
  const points = new Map<NodeId, ScreenPoint | undefined>();
  const readers = new Map<NodeId | DropTarget, ChildPoints | undefined>();
  const parentOf = (id: NodeId) =>
    (world.store.published.getNode(id) ?? world.store.truth.getNode(id))?.membership?.parentId;
  const liveView = (id: NodeId, view: DropTarget | undefined) => {
    if (!view) return undefined;
    const merged = world.dropTargets.get(id);
    return merged && registeredLayers.get(merged)?.includes(view) && (view.present?.() ?? true)
      ? view
      : undefined;
  };
  const through = (id: NodeId, parent: NodeId, at: ScreenPoint | undefined, view?: DropTarget) => {
    const key = view ?? parent;
    if (!readers.has(key))
      readers.set(key, (view ?? world.dropTargets.get(parent))?.childPoints?.());
    const read = readers.get(key);
    return at && read ? read(id, at) : at;
  };
  const logical = (id: NodeId): ScreenPoint | undefined => {
    const parent = parentOf(id);
    return parent === undefined ? point : through(id, parent, logical(parent));
  };
  let cycle: NodeId | undefined;
  let cycleView: DropTarget | undefined;
  // The common path keeps the existing pane cache. Alternate views get their own
  // slot cache only when a registration explicitly identifies one.
  let viewPoints: Map<DropTarget, Map<NodeId, ScreenPoint | undefined>> | undefined;
  const pointIn = (
    id: NodeId,
    requested?: DropTarget,
    owner?: DropTarget,
  ): ScreenPoint | undefined => {
    const containingView = owner?.containingView;
    if (!requested && !containingView && points.has(id)) return points.get(id);
    const parent = parentOf(id);
    if (parent === undefined) {
      points.set(id, point);
      return point;
    }
    const view = liveView(parent, requested ?? containingView?.call(owner, parent));
    let slots = points;
    if (view) {
      viewPoints ??= new Map();
      const cached = viewPoints.get(view);
      slots = cached ?? new Map();
      if (!cached) viewPoints.set(view, slots);
    }
    if ((requested || containingView) && slots.has(id)) return slots.get(id);
    const at = through(id, parent, target(parent, view), view);
    const mapped = cycle === undefined ? at : logical(id);
    slots.set(id, mapped);
    return mapped;
  };
  type TargetPoint = ScreenPoint | undefined | typeof POINT_PENDING;
  const targets = new Map<NodeId, TargetPoint>();
  let viewTargets: Map<DropTarget, Map<NodeId, TargetPoint>> | undefined;
  const target = (id: NodeId, view?: DropTarget): ScreenPoint | undefined => {
    let samples = targets;
    if (view) {
      viewTargets ??= new Map();
      const cached = viewTargets.get(view);
      samples = cached ?? new Map();
      if (!cached) viewTargets.set(view, samples);
    }
    if (samples.has(id)) {
      const cached = samples.get(id);
      if (cached !== POINT_PENDING) return cached;
      cycle = id;
      cycleView = view;
      return undefined;
    }
    // A second rendering can carry its ancestor. Break that cycle in logical space.
    samples.set(id, POINT_PENDING);
    const registration = view ?? world.dropTargets.get(id);
    const carrier = registration?.geometryCarrier?.();
    const at = carrier === null ? point : pointIn(carrier ?? id, undefined, registration);
    const mapped = cycle === undefined ? at : logical(id);
    if (cycle === id && cycleView === view) cycle = undefined;
    samples.set(id, mapped);
    return mapped;
  };
  return Object.assign(pointIn, { target });
}

/**
 * The frame of a target a preview has moved, when `at`, its own drawn point, is
 * in view there. Each clip is tested at the point of the pane it moves with, so
 * the answer is the one the target gives where it belongs.
 */
function displacedFrame(
  id: NodeId,
  target: DropTarget,
  at: ScreenPoint,
  point: ScreenPoint,
  pointIn: PointIn,
): ScreenRectInput | null {
  const frame = target.frame ? target.frame() : target.bounds();
  if (!frame || !contains(frame, at)) return null;
  const clips = target.clips?.();
  if (!clips) return null;
  for (const { axis, start, end, within, withinView } of clips) {
    const held = within === undefined ? point : within === id ? at : pointIn(within, withinView);
    if (!held || end <= start || held[axis] < start || held[axis] > end) return null;
  }
  return frame;
}

/** Where auto-scroll reads the pointer against `target`'s scroller, which a
 *  preview moves with the pane that holds the scrolling box. */
export function scrollPoint(
  id: NodeId,
  target: DropTarget | undefined,
  point: ScreenPoint,
  pointIn: PointIn,
): ScreenPoint {
  const scroll = target?.scroll;
  if (!scroll) return point;
  if (!scroll.within) return pointIn.target(id) ?? point;
  const pane = scroll.within();
  if (pane === undefined) return point;
  return (pane === id ? pointIn.target(id) : pointIn(pane, scroll.withinView?.(pane))) ?? point;
}

/**
 * Of targets tied for a hover, the one painted on top. A displaced target is on
 * top where it is drawn, not where the pointer is, so each point is asked about
 * the targets drawn there. One that nothing tied covers wins over one that is
 * only on top of those sharing its point.
 */
function paintedOver<T extends { id: NodeId; at: ScreenPoint }>(
  tied: readonly T[],
  topmost: NonNullable<DropWorld['topmost']>,
): T | undefined {
  // Siblings displaced alike have equal points in separate objects.
  const groups: T[][] = [];
  for (const u of tied) {
    const group = groups.find((g) => g[0]!.at.x === u.at.x && g[0]!.at.y === u.at.y);
    if (group) group.push(u);
    else groups.push([u]);
  }
  const top = (asked: readonly T[], group: readonly T[]) => {
    const id = topmost(
      asked.map((u) => u.id),
      group[0]!.at,
    );
    return group.find((u) => u.id === id);
  };
  for (const group of groups) {
    const won = top(tied, group);
    if (won) return won;
  }
  if (groups.length === 1) return undefined;
  for (const group of groups) {
    const won = top(group, group);
    if (won) return won;
  }
  return undefined;
}

/**
 * The target under `point`: the innermost, unless it cedes the point to an
 * enclosing target that splits there. Null over no target. Targets `shut`
 * reports collapsed are skipped.
 */
export function hitTargetAt(
  world: DropWorld,
  point: ScreenPoint,
  shut: (id: NodeId, bounds: ScreenRectInput) => boolean,
  pointIn = drawnPoints(world, point),
): Hit | null {
  const hits: { id: NodeId; depth: number; target: DropTarget; at: ScreenPoint }[] = [];
  for (const [id, target] of world.dropTargets) {
    const node = world.store.truth.getNode(id);
    if (
      !node?.container ||
      node.lifecycle.state === 'hidden' ||
      node.lifecycle.state === 'destroyed'
    ) {
      continue;
    }
    const at = pointIn.target(id);
    if (!at || target.mayContain?.(at) === false) continue;
    const r =
      at !== point && target.clips
        ? displacedFrame(id, target, at, point, pointIn)
        : target.bounds();
    if (!r || !contains(r, at) || !dropBranchVisible(world.store, id, world)) continue;
    if (shut(id, r)) continue;
    hits.push({ id, depth: target.depth?.() ?? 0, target, at });
  }
  if (hits.length === 0) {
    world.traceOver?.();
    world.traceCede?.();
    return null;
  }
  // Innermost wins; of equal depths, the one painted on top, or else the
  // first in registration order.
  let best = hits[0]!;
  for (const u of hits) if (u.depth > best.depth) best = u;
  const tied = hits.filter((u) => u.depth === best.depth);
  let over: string | undefined;
  if (tied.length > 1 && world.topmost) {
    const won = paintedOver(tied, world.topmost);
    if (won && won !== best) {
      over = `hover: ${won.id} painted over ${best.id} at depth ${best.depth}`;
      best = won;
    }
  }
  world.traceOver?.(over);
  let ceded: string | undefined;
  let resolution: Hit['resolution'];
  if (best.target.cedes?.(best.at)) {
    resolution = { intent: readIntent(world, best.id, best.target, best.at) };
  }
  if (resolution && !takesEdge(resolution.intent) && resolution.intent?.kind !== 'reject') {
    // An ancestor can take the handoff even when the host supplied no DOM
    // depths. Visit the actual enclosing containers from nearest to farthest.
    const byId = new Map(hits.map((u) => [u.id, u]));
    let parent = world.store.truth.getNode(best.id)?.membership?.parentId;
    while (parent !== undefined) {
      const outer = byId.get(parent);
      if (outer?.target.splits) {
        const asked = readIntent(world, outer.id, outer.target, outer.at, true);
        if (asked) {
          ceded =
            asked.kind === 'split'
              ? `hover: ${best.id} cedes to ${parent}'s split of ${asked.ontoId}`
              : `hover: ${best.id} cedes to ${parent}'s insert edge`;
          best = outer;
          resolution = { intent: asked };
          break;
        }
      }
      parent = world.store.truth.getNode(parent)?.membership?.parentId;
    }
  }
  world.traceCede?.(ceded);
  return { id: best.id, point: best.at, ...(resolution ? { resolution } : {}) };
}

function takesEdge(intent: DropIntent | undefined): boolean {
  return (
    intent?.kind === 'split' || (intent?.kind === 'insert' && intent[WRAPPED_INSERT_EDGE] === true)
  );
}

function readIntent(
  world: DropWorld,
  id: NodeId,
  target: DropTarget | undefined,
  point: ScreenPoint,
  edgeOnly = false,
) {
  const resolved = target?.getDropIntent?.(point);
  if (edgeOnly && !takesEdge(resolved)) return undefined;
  if (resolved?.kind === 'split' && resolved[SPLIT_PREVIEW] === undefined) {
    const mode = world.splitPreviewOf?.(id);
    if (mode !== undefined) return { ...resolved, [SPLIT_PREVIEW]: mode };
  }
  // Resolvers can reuse their own mutable data. The candidate owns this sample.
  return resolved?.kind === 'cell'
    ? { ...resolved, cell: { ...resolved.cell } }
    : resolved && { ...resolved };
}

/** Where a drop on `hit` would land: a tear, or the intent and
 *  seam `target` (the hit's registration, read before any auto-scroll)
 *  reports before any admission trial adjusts the requested seam. */
export function candidateFor(
  world: DropWorld,
  draggingId: NodeId | undefined,
  hit: Hit,
  target: DropTarget | undefined,
): DropCandidate {
  const intent = hit.resolution
    ? hit.resolution.intent
    : readIntent(world, hit.id, target, hit.point);
  if (intent?.kind !== 'reject' && tearStrategyFor(world, draggingId, hit.id)) {
    return { targetId: hit.id, tear: true, cursor: hit.point };
  }
  // An intent that names a seam is the authority on the index too, so the
  // two answers cannot disagree about where the drop lands.
  const asked =
    intent === undefined
      ? target?.getDropIntent
        ? undefined
        : target?.getInsertionIndex?.(hit.point)
      : intent.kind === 'insert'
        ? intent.index
        : undefined;
  return {
    targetId: hit.id,
    ...(asked !== undefined ? { asked, insertIndex: asked } : {}),
    ...(intent ? { intent } : {}),
  };
}

/** How far one auto-scroll step moves `target`'s box toward a cursor held
 *  near its edge, or null when it has no scroller or the cursor is clear. */
export function scrollStepFor(
  target: DropTarget | undefined,
  point: ScreenPoint,
  pastEdgeOnly = false,
): { scroll: NonNullable<DropTarget['scroll']>; dx: number; dy: number } | null {
  const scroll = target?.scroll;
  if (!scroll) return null;
  const box = scroll.bounds();
  if (!box) return null;
  const d = edgeScrollDelta(box, point, scroll.options);
  let { x: dx, y: dy } = d;
  if (pastEdgeOnly) {
    const acrossX = point.x >= box.x && point.x <= box.x + box.w;
    const acrossY = point.y >= box.y && point.y <= box.y + box.h;
    if (acrossX) dx = 0;
    if (acrossY) dy = 0;
  }
  if (dx === 0 && dy === 0) return null;
  return { scroll, dx, dy };
}
