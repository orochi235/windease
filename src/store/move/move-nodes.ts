import { resolveCollapse } from '../../collapse.js';
import { CycleError, InvariantViolationError } from '../../errors.js';
import { effectiveStack } from '../../focus/strategy-visibility.js';
import type { NodeId } from '../../node.js';
import { trace } from '../../trace.js';
import { captureArrivalSelection } from '../container.js';
import {
  assertUnlocked,
  clampIndex,
  configKey,
  isDescendantOf,
  replaceMembership,
  requireNode,
  type StoreCore,
} from '../core.js';
import { emitMoved, emitReordered } from '../events.js';
import { effectiveStackActive } from '../fallback.js';
import {
  type GroupReplacementMoveOptions,
  KEEP_REPLACED_SLOT_PARENT,
  REPLACE_GROUP_SLOT,
} from '../options.js';
import { departFrom, landOn } from '../participants.js';
import { applyPlacementPatch, assertPlacementPatch, releaseCell } from '../patches.js';
import { release as releasePin } from '../pins.js';
import { linkChanges } from '../transaction.js';
import { assertMoveTarget } from './move-node.js';
import { arrange } from './order.js';
import { fallback, settle, showArrival } from './settle.js';
import { assertMoveSource, release } from './transit.js';

/** See `Store.moveNodes`. */
export function moveNodes(
  c: StoreCore,
  ids: readonly NodeId[],
  toParentId: NodeId,
  at?: number,
  opts?: GroupReplacementMoveOptions,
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
    for (const id of releasing) release(c.nodes.get(id)!.membership!.transit);
    const keepsSelection = captureArrivalSelection(c, toParentId);

    const sourceOrders = new Map<NodeId, readonly NodeId[]>();
    for (const p of sources) sourceOrders.set(p, c.nodes.get(p)?.container?.childOrder ?? []);
    const visibleDepartures = new Set(
      releasing.filter((id) => {
        const child = c.nodes.get(id);
        const parent = c.nodes.get(sourceOf.get(id)!);
        const stack = parent && effectiveStack(c.store.truth, parent);
        return child?.lifecycle.state === 'visible' && (!stack || stack.includes(child));
      }),
    );
    const fromIndexOf = new Map<NodeId, number>();
    for (const id of run) {
      const from = sourceOf.get(id) as NodeId;
      fromIndexOf.set(id, sourceOrders.get(from)?.indexOf(id) ?? -1);
    }
    const ordered =
      sources.size === 1
        ? [...run].sort((a, b) => (fromIndexOf.get(a) ?? -1) - (fromIndexOf.get(b) ?? -1))
        : run;
    const previousPlacements = new Map<NodeId, Readonly<Record<string, unknown>>>();
    for (const id of ordered) {
      const placement = c.nodes.get(id)?.membership?.placement;
      if (placement) previousPlacements.set(id, placement);
    }
    const moving = new Set(ordered);
    const crossing = ordered.filter((id) => sourceOf.get(id) !== toParentId);
    const insertAt = clampIndex(at, c.nodes.get(toParentId)?.container?.childOrder.length ?? 0);
    const from = [...sources].filter((p) => p !== toParentId);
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
    for (const id of crossing) {
      replaceMembership(c, id, (m) => ({ ...m, parentId: toParentId }));
    }
    const { after: landed } = arrange(c, toParentId, { run: ordered, at: insertAt, vacating });
    linkChanges(c, [...ordered, ...sources, toParentId]);
    for (const id of crossing) c.nodes.get(id)?.membership?.transit.send('beginClaim');

    const placementDependents: NodeId[] = [];
    for (const id of ordered) {
      const from = sourceOf.get(id) as NodeId;
      const fromIndex = fromIndexOf.get(id) ?? -1;
      const toIndex = landed.indexOf(id);
      const previousPlacement = c.nodes.get(id)?.membership?.placement;
      if (
        !(arrival && 'cell' in arrival) &&
        (opts?.clearCell || from !== toParentId || toIndex !== fromIndex) &&
        previousPlacement?.cell === previousPlacements.get(id)?.cell
      ) {
        releaseCell(c, id);
      }
      if (arrival) applyPlacementPatch(c, id, arrival);
      if (c.nodes.get(id)?.membership?.placement !== previousPlacement)
        placementDependents.push(id);
    }
    if (placementDependents.length > 0) {
      linkChanges(c, [toParentId, ...placementDependents]);
    }
    const first = crossing[0];
    const promote = replacement?.promote;
    if (first !== undefined) promote?.();
    const arrivals: NodeId[] = [];
    for (const id of ordered) {
      const from = sourceOf.get(id) as NodeId;
      const fromIndex = fromIndexOf.get(id) ?? -1;
      const toIndex = c.nodes.get(toParentId)?.container?.childOrder.indexOf(id) ?? -1;
      if (toIndex < 0) continue;
      if (from === toParentId) {
        if (fromIndex !== toIndex) {
          emitReordered(
            events,
            { parentId: toParentId, id, fromIndex, toIndex },
            sourceOrders.get(toParentId) ?? [],
            { previousPlacements, focusedId: c.focusedId },
          );
        }
      } else {
        const move = {
          id,
          fromParentId: from,
          toParentId,
          fromIndex,
          toIndex,
        };
        emitMoved(
          events,
          move,
          {
            order: sourceOrders.get(from) ?? [],
            placements: previousPlacements,
            focusedId: c.focusedId,
          },
          () => departFrom(c, from, id),
        );
        arrivals.push(id);
      }
    }

    for (const id of crossing) c.nodes.get(id)?.membership?.transit.send('settle');

    trace(
      'store',
      `moveNodes: ${ordered.length} → ${toParentId}@${insertAt} (from ${from.join(', ') || 'itself'})`,
    );
    for (const p of from) {
      const parent = c.nodes.get(p);
      if (!parent?.container) continue;
      const before = sourceOrders.get(p) ?? [];
      const stack = effectiveStack(c.store.truth, parent);
      const active = stack
        ? effectiveStackActive(
            stack.options,
            before,
            (id) => {
              const child = c.nodes.get(id);
              return (
                visibleDepartures.has(id) ||
                (child?.membership?.parentId === p &&
                  child.lifecycle.state === 'visible' &&
                  stack.includes(child))
              );
            },
            (id) => resolveCollapse(c.store.truth, { id, parentId: p }) === null,
          )
        : (configKey(parent.container.config, 'activeId') as NodeId | undefined);
      if (active !== undefined && moving.has(active)) {
        fallback(c, p, active, before, 'moved', visibleDepartures.has(active));
      }
    }
    settle(c, {
      removedFrom: from,
      moved: crossing,
      keepSource: opts?.[KEEP_REPLACED_SLOT_PARENT],
    });
    landOn(c, toParentId, arrivals, promote ? first : undefined);
    if (!promote && keepsSelection()) crossing.some((id) => showArrival(c, toParentId, id));
  }, 'moveNodes');
}
