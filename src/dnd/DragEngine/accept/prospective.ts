import { resolveLiveCollapse } from '../../../collapse.js';
import { projectDeparture } from '../../../drop-departure.js';
import { projectedArrivalPage } from '../../../layout/page.js';
import { placementOf } from '../../../layout/placement-of.js';
import { nodeToLayoutItem } from '../../../layout-node-adapter.js';
import type { Size } from '../../../layout-types.js';
import { asNodeId, type NodeId } from '../../../node.js';
import { placeRespectingPins, preservePinsAfterRemoval } from '../../../pinning.js';
import { replacementSizingHints } from '../../../split-fit.js';
import { containerStateFor, hostedLandStrategy } from '../../../tear.js';
import { settleInsertOrder } from '../../controlledOrder.js';
import { isWithin, orderIndexFor, wraps } from '../tree.js';
import type { AcceptItem, DropCandidate, DropWorld } from '../types.js';

export interface PlacementProjection {
  patch: Record<string, unknown>;
  preferredSize?: Size | null;
  state?: unknown;
}

/** The visible children in the order and placement the committed drop would use. */
export function prospectiveItems(
  world: Pick<DropWorld, 'store' | 'naturalSizeOf' | 'getStrategy'>,
  targetId: NodeId,
  draggingId: NodeId,
  drop?: DropCandidate,
  projection?: PlacementProjection,
  destination = targetId,
): AcceptItem[] {
  const { store } = world;
  const container = store.getNodeTruth(targetId)?.container;
  const order = [...(container?.childOrder ?? [])];
  const intent = drop?.intent;
  const wrap = intent !== undefined && wraps(world, intent);
  const { removed, replacement } = projectDeparture(store, draggingId, destination);
  if (wrap && (intent.kind === 'split' || intent.kind === 'stack')) {
    const ontoId = asNodeId(intent.ontoId);
    if (order.includes(ontoId)) {
      return projectedWrapItems(world, order, draggingId, ontoId, removed, replacement, intent);
    }
  }
  const currentIndex = order.indexOf(draggingId);
  if (currentIndex !== -1) order.splice(currentIndex, 1);
  let projected = order;
  if (!wrap && destination === targetId) {
    const requested =
      intent?.kind === 'stack'
        ? order.length
        : intent?.kind === 'cell' && currentIndex !== -1
          ? currentIndex
          : (drop?.orderIndex ?? orderIndexFor(world, draggingId, targetId, drop?.asked));
    const at = Math.min(Math.max(requested ?? order.length, 0), order.length);
    order.splice(at, 0, draggingId);
    if (intent?.kind !== 'cell' || currentIndex === -1) {
      projected = placeRespectingPins(order, draggingId, at, (id) => store.getPinnedIndex(id));
    }
  }

  projected = settleInsertOrder(projected, draggingId, removed, (id) =>
    id === draggingId && !container?.allowsPinning ? null : store.getPinnedIndex(id),
  );
  const items: AcceptItem[] = [];
  let arrival: AcceptItem | undefined;
  for (const [index, id] of projected.entries()) {
    const lifted = replacement?.group.id === id ? replacement.survivor : undefined;
    const child = lifted ?? store.getNodeTruth(id);
    if (child?.lifecycle.state !== 'visible') continue;
    const item = nodeToLayoutItem(child) as AcceptItem;
    const held = resolveLiveCollapse({ store, id: child.id, parentId: targetId }, removed);
    if (held) item.collapse = held;
    const parentId = lifted ? id : child.membership?.parentId;
    if (parentId !== undefined && item.hints?.sizing && (id !== draggingId || !drop?.tear)) {
      const natural = world.naturalSizeOf?.(parentId, child.id);
      if (natural) item.natural = natural;
    }
    if (id === draggingId) {
      const placement = { ...placementOf(item) };
      // A stack join leaves the cell alone when its existing slot stays put.
      if (intent?.kind !== 'stack' || currentIndex !== index) delete placement.cell;
      if (parentId !== targetId) arrival = item;
      if (intent?.kind === 'cell') placement.cell = intent.cell;
      if (store.getPinnedIndex(draggingId) !== null && container?.allowsPinning)
        placement.pinned = index;
      else delete placement.pinned;
      for (const [key, value] of Object.entries(projection?.patch ?? {})) {
        if (value === undefined) delete placement[key];
        else placement[key] = value;
      }
      if (Object.keys(placement).length > 0) {
        item.placement = placement;
        item.meta = placement;
      } else {
        delete item.placement;
        delete item.meta;
      }
      if (projection?.preferredSize === null) {
        delete item.hints?.preferredSize;
        if (item.hints && Object.keys(item.hints).length === 0) delete item.hints;
      } else if (projection?.preferredSize) {
        item.hints = { ...item.hints, preferredSize: projection.preferredSize };
      }
    } else if (store.getPinnedIndex(id) !== null) {
      const placement = { ...placementOf(item), pinned: index };
      item.placement = item.meta = placement;
    }
    items.push(item);
  }
  if (arrival && container) {
    const strategy = hostedLandStrategy(store, targetId);
    if (strategy) {
      const staying = items.filter((item) => item !== arrival);
      const options = (container.config ?? {}) as Record<string, unknown>;
      const page = projectedArrivalPage(strategy, arrival, staying, options, () =>
        containerStateFor(store, targetId, strategy, { items: staying, options }),
      );
      if (page !== undefined) arrival.placement = arrival.meta = { ...placementOf(arrival), page };
    }
  }
  return items;
}

/** Use the actual wrapper's slot and placement while keeping its onto-id as
 * the stable identifier for policies that run before a wrapper id exists. */
function projectedWrapItems(
  world: Pick<DropWorld, 'store' | 'naturalSizeOf'>,
  original: NodeId[],
  source: NodeId,
  onto: NodeId,
  departing: ReadonlySet<NodeId>,
  replacement: ReturnType<typeof projectDeparture>['replacement'],
  intent: { kind: 'split'; edge: 'start' | 'end' } | { kind: 'stack' },
): AcceptItem[] {
  const { store } = world;
  const target = store.getNodeTruth(onto);
  const parentId = target?.membership?.parentId;
  const inherited = { ...target?.membership?.placement };
  const wrapperPin = store.getPinnedIndex(onto);
  const orderAt = original.indexOf(onto);
  const reserved = new Set(original);
  let wrapper = asNodeId(`${onto}:wrap`);
  while (reserved.has(wrapper)) wrapper = asNodeId(`${wrapper}:`);
  const pins = new Map<NodeId, number>();
  for (const id of original) {
    const pin = store.getPinnedIndex(id);
    if (pin !== null) pins.set(id, pin);
  }
  const pinOf = (id: NodeId) => pins.get(id) ?? null;
  let order = [...original, wrapper];
  if (wrapperPin === null) order = placeRespectingPins(order, wrapper, orderAt, pinOf);
  const remove = (removed: ReadonlySet<NodeId>) => {
    const remaining = order.filter((id) => !removed.has(id));
    if (remaining.length === order.length) return;
    order = preservePinsAfterRemoval(remaining, pinOf);
    for (const [index, id] of order.entries()) {
      if (pins.has(id)) pins.set(id, index);
    }
  };
  if ((intent.kind === 'split' && intent.edge === 'start') || isWithin(world, source, onto)) {
    remove(departing);
    remove(new Set([onto]));
  } else {
    remove(new Set([onto]));
    remove(departing);
  }
  const held = wrapperPin === null ? null : Math.min(wrapperPin, order.length - 1);
  const remaining = new Set(order);
  const slot = original.slice(0, orderAt).filter((id) => remaining.has(id)).length;
  order = placeRespectingPins(order, wrapper, held ?? slot, (id) =>
    pinOf(id) === held ? null : pinOf(id),
  );
  const items: AcceptItem[] = [];
  for (const [index, id] of order.entries()) {
    if (id === wrapper) {
      const hints = replacementSizingHints(target);
      const item: AcceptItem = { id: onto, ...(hints ? { hints } : {}) };
      if (wrapperPin === null) delete inherited.pinned;
      else inherited.pinned = index;
      if (Object.keys(inherited).length) item.placement = item.meta = inherited;
      items.push(item);
      continue;
    }
    const lifted = replacement?.group.id === id ? replacement.survivor : undefined;
    const child = lifted ?? store.getNodeTruth(id);
    if (child?.lifecycle.state !== 'visible') continue;
    const item = nodeToLayoutItem(child) as AcceptItem;
    const held = resolveLiveCollapse(
      { store, id: child.id, ...(parentId !== undefined ? { parentId } : {}) },
      departing,
    );
    if (held) item.collapse = held;
    const parent = lifted ? id : child.membership?.parentId;
    if (parent !== undefined && item.hints?.sizing) {
      const natural = world.naturalSizeOf?.(parent, child.id);
      if (natural) item.natural = natural;
    }
    if (pins.has(id)) {
      const placement = { ...placementOf(item), pinned: index };
      item.placement = item.meta = placement;
    }
    items.push(item);
  }
  return items;
}
