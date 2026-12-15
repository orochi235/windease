import { CycleError, InvariantViolationError } from '../../errors.js';
import type { NodeId } from '../../node.js';
import { placeRunRespectingPins } from '../../pinning.js';
import { trace } from '../../trace.js';
import {
  assertUnlocked,
  clampIndex,
  configKey,
  holdPublication,
  isDescendantOf,
  requireNode,
  type StoreCore,
  stageMembershipReplacement,
} from '../core.js';
import { emitReordered } from '../events.js';
import type { MoveOptions } from '../options.js';
import { applyPlacementPatch, assertPlacementPatch, releaseCell } from '../patches.js';
import { assertMoveTarget } from './move-node.js';
import { stageChildOrder } from './order.js';
import { clampPins, fallback, settle, showArrival } from './settle.js';
import { advanceTransit } from './transit.js';

/** See `Store.moveNodes`. */
export function moveNodes(
  c: StoreCore,
  ids: readonly NodeId[],
  toParentId: NodeId,
  at?: number,
  opts?: MoveOptions,
): void {
  assertMoveTarget(requireNode(c, toParentId));

  const unique: NodeId[] = [];
  const seen = new Set<NodeId>();
  for (const id of ids) {
    if (seen.has(id)) continue;
    seen.add(id);
    unique.push(id);
  }
  const run = unique.filter((id) => !unique.some((o) => o !== id && isDescendantOf(c, id, o)));
  if (run.length === 0) return;

  const sourceOf = new Map<NodeId, NodeId>();
  for (const id of run) {
    const node = requireNode(c, id);
    if (!node.membership) {
      throw new InvariantViolationError('move-unparented', `cannot move unparented node ${id}`, {
        id,
      });
    }
    if (id === toParentId || isDescendantOf(c, toParentId, id)) {
      throw new CycleError(id, toParentId);
    }
    const fromParentId = node.membership.parentId;
    if (!c.nodes.get(fromParentId)?.container) {
      throw new InvariantViolationError(
        'orphan-source',
        `node ${id} reports parent ${fromParentId} which is not a container`,
        { id, fromParentId },
      );
    }
    sourceOf.set(id, fromParentId);
  }
  const arrival = opts?.arrivalPlacement && { ...opts.arrivalPlacement };
  const assertMoveAllowed = () => {
    assertUnlocked(c, toParentId, 'accept', 'moveNodes', opts);
    for (const id of run) {
      assertUnlocked(c, id, 'move', 'moveNodes', opts);
      assertUnlocked(c, sourceOf.get(id) as NodeId, 'dragOut', 'moveNodes', opts);
      if (arrival) assertPlacementPatch(c, id, arrival, opts);
    }
  };
  assertMoveAllowed();

  const sources = new Set(sourceOf.values());
  const events = c.store.events;

  const move = () => {
    assertMoveTarget(requireNode(c, toParentId));
    assertMoveAllowed();
    const sourceIndex = (id: NodeId) =>
      c.nodes.get(sourceOf.get(id)!)?.container?.childOrder.indexOf(id) ?? -1;
    const releasing = run.filter((id) => sourceOf.get(id) !== toParentId);
    if (sources.size === 1) releasing.sort((a, b) => sourceIndex(a) - sourceIndex(b));
    for (const id of releasing) {
      const transit = c.nodes.get(id)?.membership?.transit;
      if (!transit) continue;
      if (transit.state !== 'idle') advanceTransit(c, transit, 'settle');
      advanceTransit(c, transit, 'beginRelease');
    }

    // A releasing observer may reorder the source. Use the slots that are
    // actually being removed, including their order for a single-source run.
    const sourceOrders = new Map<NodeId, readonly NodeId[]>();
    for (const p of sources) sourceOrders.set(p, c.nodes.get(p)?.container?.childOrder ?? []);
    const fromIndexOf = new Map<NodeId, number>();
    for (const id of run) {
      const from = sourceOf.get(id) as NodeId;
      fromIndexOf.set(id, sourceOrders.get(from)?.indexOf(id) ?? -1);
    }
    const ordered =
      sources.size === 1
        ? [...run].sort((a, b) => (fromIndexOf.get(a) ?? -1) - (fromIndexOf.get(b) ?? -1))
        : run;
    const carriedCells = new Map(
      ordered.map((id) => [id, c.nodes.get(id)?.membership?.placement.cell] as const),
    );
    const moving = new Set(ordered);
    const crossing = ordered.filter((id) => sourceOf.get(id) !== toParentId);
    const insertAt = clampIndex(at, c.nodes.get(toParentId)?.container?.childOrder.length ?? 0);
    const reports = [...sources]
      .filter((p) => p !== toParentId)
      .map((p) =>
        stageChildOrder(
          c,
          p,
          (sourceOrders.get(p) ?? []).filter((cid) => !moving.has(cid)),
        ),
      );
    for (const id of crossing) {
      reports.push(stageMembershipReplacement(c, id, (m) => ({ ...m, parentId: toParentId })));
    }
    const spliced = (c.nodes.get(toParentId)?.container?.childOrder ?? []).filter(
      (cid) => !moving.has(cid),
    );
    const desired = Math.min(insertAt, spliced.length);
    spliced.splice(desired, 0, ...ordered);
    const order = placeRunRespectingPins(spliced, ordered, desired, c.pinnedIndexOf);
    reports.push(stageChildOrder(c, toParentId, order));

    c.publisher.joinStructuralChanges([...ordered, ...sources, toParentId]);
    clampPins(c, toParentId);
    for (const parentId of sources) {
      if (parentId !== toParentId) clampPins(c, parentId, true);
    }
    for (const report of reports) report();
    for (const id of crossing) {
      const transit = c.nodes.get(id)?.membership?.transit;
      if (!transit) continue;
      advanceTransit(c, transit, 'beginClaim');
    }

    const landed = c.nodes.get(toParentId)?.container?.childOrder ?? [];
    const placementDependents: NodeId[] = [];
    for (const id of ordered) {
      const from = sourceOf.get(id) as NodeId;
      const fromIndex = fromIndexOf.get(id) ?? -1;
      const toIndex = landed.indexOf(id);
      const previousPlacement = c.nodes.get(id)?.membership?.placement;
      if (
        !(arrival && 'cell' in arrival) &&
        (opts?.clearCell || from !== toParentId || toIndex !== fromIndex) &&
        previousPlacement?.cell === carriedCells.get(id)
      ) {
        releaseCell(c, id);
      }
      if (arrival) applyPlacementPatch(c, id, arrival);
      if (c.nodes.get(id)?.membership?.placement !== previousPlacement)
        placementDependents.push(id);
    }
    if (placementDependents.length > 0) {
      c.publisher.joinStructuralChanges([toParentId, ...placementDependents]);
    }
    for (const id of ordered) {
      const from = sourceOf.get(id) as NodeId;
      const fromIndex = fromIndexOf.get(id) ?? -1;
      const toIndex = c.nodes.get(toParentId)?.container?.childOrder.indexOf(id) ?? -1;
      if (toIndex < 0) continue;
      if (from === toParentId) {
        if (fromIndex !== toIndex && c.nodes.get(toParentId)?.container?.childOrder === order) {
          emitReordered(
            events,
            { parentId: toParentId, id, fromIndex, toIndex },
            sourceOrders.get(toParentId) ?? [],
          );
        }
      } else {
        events.emit('node.moved', {
          id,
          fromParentId: from,
          toParentId,
          fromIndex,
          toIndex,
        });
      }
    }

    for (const id of crossing) {
      const transit = c.nodes.get(id)?.membership?.transit;
      if (!transit) continue;
      advanceTransit(c, transit, 'settle');
    }

    const from = [...sources].filter((p) => p !== toParentId);
    trace(
      'store',
      `moveNodes: ${ordered.length} → ${toParentId}@${insertAt} (from ${from.join(', ') || 'itself'})`,
    );
    for (const p of from) {
      const container = c.nodes.get(p)?.container;
      const before = sourceOrders.get(p) ?? [];
      const active =
        configKey(container?.config, 'activeId') ??
        (container?.strategyId === 'stack'
          ? before.find((id) => c.nodes.get(id)?.lifecycle.state === 'visible')
          : undefined);
      if (moving.has(active as NodeId)) {
        fallback(c, p, active as NodeId, before, 'moved');
      }
    }
    settle(c, { removedFrom: from, addedTo: [toParentId], moved: crossing });
    crossing.some((id) => showArrival(c, toParentId, id));
  };
  c.store.transact(() => {
    if (sources.has(toParentId)) holdPublication(c, move);
    else move();
  }, 'moveNodes');
}
