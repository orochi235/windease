import type { NodeId } from '../../node.js';
import type { ScreenPoint, ScreenRectInput } from '../../space.js';
import { trace } from '../../trace.js';
import type { DropIntent } from '../dropIntent.js';
import { edgeScrollDelta } from '../edgeScroll.js';
import { landingPreviewFor } from './landing.js';
import { dropBranchVisible, tearStrategyFor } from './tree.js';
import type { DropCandidate, DropTarget, DropWorld } from './types.js';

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
  if (layers.length === 0) return null;
  if (!layers.some((layer) => layer.present)) return mergeAvailableLayers(layers);

  let available: DropTarget[] = [];
  let merged: DropTarget | undefined;
  const current = () => {
    const next = layers.filter((layer) => layer.present?.() ?? true);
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
    bounds: () => current()?.bounds() ?? null,
    get frame() {
      return current()?.frame;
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
  effectiveTargets.set(target as DropTarget, current);
  return target as DropTarget;
}

function mergeAvailableLayers(layers: readonly DropTarget[]): DropTarget {
  const merged: Record<string, unknown> = {};
  let cedesWithResolver = false;
  for (const layer of layers) {
    // Where a drop lands is one question with two forms of answer; a layer
    // that gives either replaces both.
    if (layer.getInsertionIndex || layer.getDropIntent) {
      delete merged.getInsertionIndex;
      delete merged.getDropIntent;
      delete merged.splits;
      if (cedesWithResolver) delete merged.cedes;
    }
    if (layer.cedes !== undefined) cedesWithResolver = layer.cedesWithResolver === true;
    const keys = [
      'bounds',
      'frame',
      'layoutExtent',
      'contentPoint',
      'scale',
      'depth',
      'acceptPolicy',
      'getInsertionIndex',
      'getDropIntent',
      'splits',
      'cedes',
      'scroll',
    ] as const;
    for (const key of keys) {
      const value = layer[key];
      if (value !== undefined)
        merged[key] = typeof value === 'function' ? value.bind(layer) : value;
    }
  }
  return merged as unknown as DropTarget;
}

function contains(r: ScreenRectInput, { x, y }: ScreenPoint): boolean {
  return r.w > 0 && r.h > 0 && x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h;
}

/** The target claiming a hover, and the split intent it took over from an
 *  inner target that ceded the point to it. */
export interface Hit {
  id: NodeId;
  resolution?: { intent: DropIntent | undefined };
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
): Hit | null {
  const under: { id: NodeId; depth: number; target: DropTarget }[] = [];
  for (const [id, target] of world.dropTargets) {
    const node = world.store.truth.getNode(id);
    if (
      !node?.container ||
      node.lifecycle.state === 'hidden' ||
      node.lifecycle.state === 'destroyed'
    ) {
      continue;
    }
    const r = target.bounds();
    if (!r || !contains(r, point) || !dropBranchVisible(world.store, id, world)) continue;
    if (shut(id, r)) continue;
    under.push({ id, depth: target.depth?.() ?? 0, target });
  }
  if (under.length === 0) return null;
  // Innermost wins; of equal depths, the one painted on top, or else the
  // first in registration order.
  let best = under[0]!;
  for (const u of under) if (u.depth > best.depth) best = u;
  const tied = under.filter((u) => u.depth === best.depth);
  if (tied.length > 1 && world.topmost) {
    const top = world.topmost(
      tied.map((u) => u.id),
      point,
    );
    const won = tied.find((u) => u.id === top);
    if (won && won !== best) {
      trace('dnd', `hover: ${won.id} painted over ${best.id} at depth ${best.depth}`);
      best = won;
    }
  }
  let resolution: Hit['resolution'];
  if (best.target.cedes?.(point)) {
    resolution = { intent: best.target.getDropIntent?.(point) };
  }
  if (resolution && resolution.intent?.kind !== 'split' && resolution.intent?.kind !== 'reject') {
    // An ancestor can take the handoff even when the host supplied no DOM
    // depths. Visit the actual enclosing containers from nearest to farthest.
    const byId = new Map(under.map((u) => [u.id, u]));
    let parent = world.store.truth.getNode(best.id)?.membership?.parentId;
    while (parent !== undefined) {
      const outer = byId.get(parent);
      if (outer?.target.splits) {
        const asked = outer.target.getDropIntent?.(point);
        if (asked?.kind === 'split') {
          trace('dnd', `hover: ${best.id} cedes to ${parent}'s split of ${asked.ontoId}`);
          best = outer;
          resolution = { intent: asked };
          break;
        }
      }
      parent = world.store.truth.getNode(parent)?.membership?.parentId;
    }
  }
  return { id: best.id, ...(resolution ? { resolution } : {}) };
}

/** Where a drop on `hit` at `point` would land: a tear, or the intent and
 *  seam `target` (the hit's registration, read before any auto-scroll)
 *  reports, the seam moved past any pinned children. `live` says whether the
 *  gesture asking is still current once the target has answered; a stale one
 *  is not tried. */
export function candidateFor(
  world: DropWorld,
  draggingId: NodeId | undefined,
  hit: Hit,
  target: DropTarget | undefined,
  point: ScreenPoint,
  live: () => boolean = () => true,
): DropCandidate {
  const resolved = hit.resolution ? hit.resolution.intent : target?.getDropIntent?.(point);
  if (resolved?.kind !== 'reject' && tearStrategyFor(world, draggingId, hit.id)) {
    return { targetId: hit.id, tear: true, cursor: point };
  }
  // Resolvers can reuse their own mutable data. The candidate owns this sample.
  const intent =
    resolved?.kind === 'cell'
      ? { ...resolved, cell: { ...resolved.cell } }
      : resolved && { ...resolved };
  // An intent that names a seam is the authority on the index too, so the
  // two answers cannot disagree about where the drop lands.
  const asked =
    intent === undefined
      ? target?.getDropIntent
        ? undefined
        : target?.getInsertionIndex?.(point)
      : intent.kind === 'insert'
        ? intent.index
        : undefined;
  const landing =
    (intent === undefined || intent.kind === 'insert') && live()
      ? landingPreviewFor(world, draggingId, hit.id, asked)
      : {};
  const candidate: DropCandidate = { targetId: hit.id, ...landing };
  if (asked !== undefined) candidate.asked = asked;
  if (intent !== undefined) {
    candidate.intent =
      intent.kind === 'insert' ? { ...intent, index: landing.insertIndex! } : intent;
  }
  return candidate;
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
