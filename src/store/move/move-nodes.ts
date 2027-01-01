import { CycleError, InvariantViolationError } from '../../errors.js';
import type { Node, NodeId } from '../../node.js';
import { trace } from '../../trace.js';
import { captureArrivalSelection } from '../container.js';
import {
  arrived,
  assertUnlocked,
  clampIndex,
  focusedChildOf,
  isDescendantOf,
  isLiveResident,
  recordArrival,
  replaceMembership,
  requireNode,
  type StoreCore,
} from '../core.js';
import { emitMoved, emitReordered, peerRecords } from '../events.js';
import {
  type GroupReplacementMoveOptions,
  KEEP_REPLACED_SLOT_PARENT,
  REPLACE_GROUP_SLOT,
} from '../options.js';
import { captureDeparture, departBatch, landOn } from '../participants.js';
import { applyArrival, assertPlacementPatch } from '../patches.js';
import { release as releasePin } from '../pins.js';
import { linkChanges } from '../transaction.js';
import { assertMoveTarget } from './move-node.js';
import { arrange } from './order.js';
import { captureStandings, type Departure, fallback, settle, showArrival } from './settle.js';
import { assertMoveSource, release } from './transit.js';

/** See `Store.moveNodes`. */
export function moveNodes(
  c: StoreCore,
  ids: readonly NodeId[],
  toParentId: NodeId,
  at?: number,
  opts?: GroupReplacementMoveOptions,
): void {
  if (ids.length === 0) return;
  const target = requireNode(c, toParentId);
  assertMoveTarget(c, target);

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
    assertMoveSource(node);
    sourceOf.set(id, fromParentId);
  }
  const arrival = opts?.arrivalPlacement && { ...opts.arrivalPlacement };
  assertUnlocked(c, toParentId, 'accept', 'moveNodes', opts);
  for (const id of run) {
    assertUnlocked(c, id, 'move', 'moveNodes', opts);
    assertUnlocked(c, sourceOf.get(id) as NodeId, 'dragOut', 'moveNodes', opts);
  }
  if (arrival) for (const id of run) assertPlacementPatch(c, id, arrival, opts);

  const sources = new Set(sourceOf.values());
  const events = c.store.events;

  c.store.transact(() => {
    const releasing = run.filter((id) => sourceOf.get(id) !== toParentId);
    if (sources.size === 1) {
      const order = c.nodes.get(sourceOf.get(run[0]!)!)?.container?.childOrder ?? [];
      releasing.sort((a, b) => order.indexOf(a) - order.indexOf(b));
    }
    const departed = new Map(releasing.map((id) => [id, c.nodes.get(id)!]));
    const keepsSelection = captureArrivalSelection(c, toParentId);

    const sourceRecords = new Map<NodeId, Node>();
    const sourceOrders = new Map<NodeId, readonly NodeId[]>();
    for (const p of sources) {
      const source = requireNode(c, p);
      sourceRecords.set(p, source);
      sourceOrders.set(p, source.container?.childOrder ?? []);
    }
    const leavingFrom = new Map<NodeId, Node[]>();
    for (const [id, node] of departed) {
      const p = sourceOf.get(id) as NodeId;
      const leaving = leavingFrom.get(p);
      if (leaving) leaving.push(node);
      else leavingFrom.set(p, [node]);
    }
    const departures = new Map<NodeId, Departure>();
    for (const [p, leaving] of leavingFrom) {
      departures.set(p, captureStandings(c.store.truth, sourceRecords.get(p)!, leaving));
    }
    const fromIndexOf = new Map<NodeId, number>();
    for (const id of run) {
      const from = sourceOf.get(id) as NodeId;
      fromIndexOf.set(id, sourceOrders.get(from)?.indexOf(id) ?? -1);
    }
    const ordered =
      sources.size === 1
        ? [...run].sort((a, b) => (fromIndexOf.get(a) ?? -1) - (fromIndexOf.get(b) ?? -1))
        : run;
    const previousNodes = new Map(ordered.map((id) => [id, requireNode(c, id)]));
    const focusPath = new Set<NodeId>();
    let focused = c.focusedId ?? undefined;
    while (focused !== undefined) {
      focusPath.add(focused);
      focused = c.nodes.get(focused)?.membership?.parentId;
    }
    const focusedBefore = focusedChildOf(c, toParentId);
    const peers = new Map<NodeId, ReadonlyMap<NodeId, Node>>();
    for (const [parent, order] of sourceOrders) {
      if (focusPath.has(parent)) peers.set(parent, peerRecords(c.nodes, order));
    }
    const moving = new Set(ordered);
    const crossing = ordered.filter((id) => sourceOf.get(id) !== toParentId);
    const insertAt = clampIndex(at, c.nodes.get(toParentId)?.container?.childOrder.length ?? 0);
    const from = [...sources].filter((p) => p !== toParentId);
    const beforeDeparture = new Map(from.map((parent) => [parent, captureDeparture(c, parent)]));
    for (const node of departed.values()) release(node.membership!.transit);
    // While the slots they report are still the ones they held.
    if (!c.nodes.get(toParentId)?.container?.allowsPinning) {
      for (const id of crossing) releasePin(c, id);
    }
    const replacement = opts?.[REPLACE_GROUP_SLOT];
    const vacating = replacement?.groupId;
    // The group still owns its record until unsplit unregisters it.
    if (vacating !== undefined && c.nodes.get(vacating)?.membership?.parentId === toParentId) {
      releasePin(c, vacating);
    }
    for (const p of from) arrange(c, p, { remove: moving });
    const visits = new Map<NodeId, object>();
    for (const id of crossing) {
      replaceMembership(c, id, (m) => ({ ...m, parentId: toParentId }));
      visits.set(id, recordArrival(c, departed.get(id)!.lifecycle));
    }
    const { after: landed } = arrange(c, toParentId, { run: ordered, at: insertAt, vacating });
    if (crossing.length > 0) linkChanges(c, [...crossing, ...sources, toParentId]);
    for (const id of crossing) c.nodes.get(id)?.membership?.transit.send('beginClaim');

    const placementDependents: NodeId[] = [];
    for (const id of ordered) {
      const from = sourceOf.get(id) as NodeId;
      const fromIndex = fromIndexOf.get(id) ?? -1;
      const toIndex = landed.indexOf(id);
      const previousPlacement = c.nodes.get(id)?.membership?.placement;
      const releasesCell =
        (opts?.clearCell || from !== toParentId || toIndex !== fromIndex) &&
        previousPlacement?.cell === previousNodes.get(id)?.membership?.placement.cell;
      if (applyArrival(c, id, arrival, releasesCell)) placementDependents.push(id);
    }
    if (placementDependents.length > 0) {
      linkChanges(c, [toParentId, ...placementDependents]);
    }
    const first = crossing[0];
    const promote = replacement?.promote;
    if (first !== undefined) promote?.();
    // The whole batch has moved, so it is reported before a hook can move part of it again.
    const settled = c.nodes.get(toParentId)?.container?.childOrder ?? [];
    for (const id of ordered) {
      const from = sourceOf.get(id) as NodeId;
      const fromIndex = fromIndexOf.get(id) ?? -1;
      const toIndex = settled.indexOf(id);
      const order = sourceOrders.get(from) ?? [];
      if (from !== toParentId) {
        emitMoved(
          events,
          { id, fromParentId: from, toParentId, fromIndex, toIndex },
          {
            parent: sourceRecords.get(from)!,
            node: previousNodes.get(id)!,
            peers: peers.get(from),
            order,
            containedFocus: focusPath.has(id),
          },
        );
      } else if (fromIndex !== toIndex) {
        emitReordered(events, { parentId: toParentId, id, fromIndex, toIndex }, order, {
          focusedBefore,
          peers: peers.get(toParentId),
        });
      }
    }
    departBatch(
      c,
      crossing.map((id) => ({ source: sourceRecords.get(sourceOf.get(id)!)!, id })),
      beforeDeparture,
    );

    for (const node of departed.values()) node.membership!.transit.send('settle');

    trace(
      'store',
      `moveNodes: ${ordered.length} → ${toParentId}@${insertAt} (from ${from.join(', ') || 'itself'})`,
    );
    for (const [p, departure] of departures) {
      fallback(c, sourceRecords.get(p)!, departure, sourceOrders.get(p) ?? [], 'moved');
    }
    settle(c, {
      removedFrom: from.flatMap((p) => {
        const source = sourceRecords.get(p)!;
        return leavingFrom.get(p)!.some((node) => !isLiveResident(c, node, source)) ? [source] : [];
      }),
      moved: crossing,
      keepSource: opts?.[KEEP_REPLACED_SLOT_PARENT],
    });
    const currentVisit = (id: NodeId) => arrived(c, departed.get(id)!, target, visits.get(id)!);
    landOn(
      c,
      toParentId,
      crossing.filter(currentVisit),
      promote ? first : undefined,
      (deferred) => {
        if (!promote && keepsSelection(deferred))
          crossing.some(
            (id) =>
              currentVisit(id) && showArrival(c, toParentId, id, 'moved', false, keepsSelection),
          );
      },
    );
  }, 'moveNodes');
}
