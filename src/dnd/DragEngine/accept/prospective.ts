import { liveCollapseProjection } from '../../../collapse.js';
import { createNode } from '../../../constructors.js';
import { projectDeparture } from '../../../drop-departure.js';
import { projectedArrivalPage } from '../../../layout/page.js';
import { placementOf } from '../../../layout/placement-of.js';
import { nodeToLayoutItem } from '../../../layout-node-adapter.js';
import type { Size } from '../../../layout-types.js';
import { asNodeId, type NodeId } from '../../../node.js';
import {
  placeRespectingPins,
  preservePinsAfterRemoval,
  projectWrappedOrder,
} from '../../../pinning.js';
import { strategyOptions } from '../../../same-config.js';
import { replacementSizingHints } from '../../../split-fit.js';
import {
  applyFloatWrapperRecord,
  containerStateFor,
  floatWrapProjection,
  hostedLandStrategy,
} from '../../../tear.js';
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
  world: Pick<
    DropWorld,
    'store' | 'naturalSizeOf' | 'getStrategy' | 'readWrapperId' | 'readCollapseDrag'
  > &
    Partial<Pick<DropWorld, 'newStackConfig'>>,
  targetId: NodeId,
  draggingId: NodeId,
  drop?: DropCandidate,
  projection?: PlacementProjection,
  destination = targetId,
): AcceptItem[] {
  const { store } = world;
  const parent = store.getNodeTruth(targetId);
  const container = parent?.container;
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

  if (currentIndex !== -1 && destination !== targetId) {
    projected = preservePinsAfterRemoval(
      projected.filter((id) => !removed.has(id)),
      (id) => store.getPinnedIndex(id),
    );
  } else {
    projected = settleInsertOrder(projected, draggingId, removed, (id) =>
      id === draggingId && !container?.allowsPinning ? null : store.getPinnedIndex(id),
    );
  }
  const moved = destination === targetId && !wrap ? store.getNodeTruth(draggingId) : undefined;
  const landing = { ...moved?.membership?.placement };
  const landedIndex = projected.indexOf(draggingId);
  // A stack join leaves the cell alone when its existing slot stays put.
  if (intent?.kind !== 'stack' || currentIndex !== landedIndex) delete landing.cell;
  if (intent?.kind === 'cell') landing.cell = intent.cell;
  if (store.getPinnedIndex(draggingId) !== null && container?.allowsPinning)
    landing.pinned = landedIndex;
  else delete landing.pinned;
  for (const [key, value] of Object.entries(projection?.patch ?? {})) {
    if (value === undefined) delete landing[key];
    else landing[key] = value;
  }
  const child = moved?.membership
    ? { ...moved, membership: { ...moved.membership, parentId: targetId, placement: landing } }
    : undefined;
  const arriving =
    parent && container
      ? {
          parent: { ...parent, container: { ...container, childOrder: projected } },
          ...(child ? { child } : {}),
        }
      : undefined;
  const collapse = liveCollapseProjection(store, removed, replacement, arriving);
  const drag = world.readCollapseDrag?.();
  const items: AcceptItem[] = [];
  let arrival: AcceptItem | undefined;
  for (const [index, id] of projected.entries()) {
    const lifted = replacement?.group.id === id ? replacement.survivor : undefined;
    const child = lifted ?? store.getNodeTruth(id);
    if (child?.lifecycle.state !== 'visible') continue;
    const item = nodeToLayoutItem(child) as AcceptItem;
    const held = collapse({ store, id: child.id, parentId: targetId, ...(drag ? { drag } : {}) });
    if (held) item.collapse = held;
    const parentId = lifted ? id : child.membership?.parentId;
    if (parentId !== undefined && item.hints?.sizing && (id !== draggingId || !drop?.tear)) {
      const natural = world.naturalSizeOf?.(parentId, child.id);
      if (natural) item.natural = natural;
    }
    if (id === draggingId) {
      if (parentId !== targetId) arrival = item;
      if (Object.keys(landing).length > 0) item.placement = landing;
      else delete item.placement;
      if (projection?.preferredSize === null) {
        delete item.hints?.preferredSize;
        if (item.hints && Object.keys(item.hints).length === 0) delete item.hints;
      } else if (projection?.preferredSize) {
        item.hints = { ...item.hints, preferredSize: projection.preferredSize };
      }
    } else if (store.getPinnedIndex(id) !== null) {
      const placement = { ...placementOf(item), pinned: index };
      item.placement = placement;
    }
    items.push(item);
  }
  if (arrival && container) {
    const strategy = hostedLandStrategy(store, targetId);
    if (strategy) {
      const staying = items.filter((item) => item !== arrival);
      const options = strategyOptions(container.config);
      const page = projectedArrivalPage(strategy, arrival, staying, options, () =>
        containerStateFor(store, targetId, strategy, { items: staying, options }),
      );
      if (page !== undefined) arrival.placement = { ...placementOf(arrival), page };
    }
  }
  return items;
}

/** Use the wrapper's projected placement and retain the onto-id for admission policies. */
function projectedWrapItems(
  world: Pick<DropWorld, 'store' | 'naturalSizeOf' | 'readWrapperId' | 'readCollapseDrag'> &
    Partial<Pick<DropWorld, 'newStackConfig'>>,
  original: NodeId[],
  source: NodeId,
  onto: NodeId,
  departing: ReadonlySet<NodeId>,
  replacement: ReturnType<typeof projectDeparture>['replacement'],
  intent: Extract<NonNullable<DropCandidate['intent']>, { kind: 'split' | 'stack' }>,
): AcceptItem[] {
  const { store } = world;
  const target = store.getNodeTruth(onto);
  const parentId = target?.membership?.parentId;
  const inherited = { ...target?.membership?.placement };
  const pinOf = (id: NodeId) => store.getPinnedIndex(id);
  const departureFirst =
    (intent.kind === 'split' && intent.edge === 'start') || isWithin(world, source, onto);
  const order = projectWrappedOrder(original, onto, departing, departureFirst, pinOf);
  const parent = parentId === undefined ? undefined : store.getNodeTruth(parentId);
  const wrapperId =
    store.collapsePolicy && parent?.container ? world.readWrapperId?.(intent.kind) : undefined;
  const provisional =
    wrapperId !== undefined && parentId !== undefined
      ? createNode({
          id: wrapperId,
          kind: 'group',
          parentId,
          container:
            intent.kind === 'split'
              ? { strategyId: 'strip', config: { axis: intent.axis, fill: true } }
              : { strategyId: 'stack', config: world.newStackConfig ?? {} },
        })
      : undefined;
  const group = provisional?.membership
    ? { ...provisional, membership: { ...provisional.membership, placement: inherited } }
    : undefined;
  group?.lifecycle.send('show');
  const collapse = liveCollapseProjection(
    store,
    departing,
    replacement,
    parent?.container && group?.container
      ? {
          parent: {
            ...parent,
            container: {
              ...parent.container,
              childOrder: order.map((id) => (id === onto ? group.id : id)),
            },
          },
          child: {
            ...group,
            container: {
              ...group.container,
              childOrder:
                intent.kind === 'split' && intent.edge === 'start'
                  ? [source, onto]
                  : [onto, source],
            },
          },
        }
      : undefined,
  );
  const drag = world.readCollapseDrag?.();
  const items: AcceptItem[] = [];
  for (const [index, id] of order.entries()) {
    if (id === onto) {
      const readWrapperId = world.readWrapperId;
      const floating = floatWrapProjection(
        store,
        onto,
        readWrapperId && (() => readWrapperId(intent.kind)),
      );
      applyFloatWrapperRecord(inherited, floating?.recordKey, floating?.wrapperRecord);
      for (const [key, value] of Object.entries(floating?.patch ?? {})) {
        if (value === undefined) delete inherited[key];
        else inherited[key] = value;
      }
      const measured = floating?.size;
      const baseHints = replacementSizingHints(store, target);
      const hints = measured ? { ...baseHints, preferredSize: measured } : baseHints;
      const natural =
        hints?.sizing && !measured && parentId !== undefined
          ? world.naturalSizeOf?.(parentId, onto)
          : undefined;
      const item: AcceptItem = {
        id: onto,
        ...(hints ? { hints } : {}),
        ...(natural ? { natural } : {}),
      };
      if (pinOf(onto) === null) delete inherited.pinned;
      else inherited.pinned = index;
      if (Object.keys(inherited).length) item.placement = inherited;
      items.push(item);
      continue;
    }
    const lifted = replacement?.group.id === id ? replacement.survivor : undefined;
    const child = lifted ?? store.getNodeTruth(id);
    if (child?.lifecycle.state !== 'visible') continue;
    const item = nodeToLayoutItem(child) as AcceptItem;
    const held = collapse({
      store,
      id: child.id,
      ...(parentId !== undefined ? { parentId } : {}),
      ...(drag ? { drag } : {}),
    });
    if (held) item.collapse = held;
    const parent = lifted ? id : child.membership?.parentId;
    if (parent !== undefined && item.hints?.sizing) {
      const natural = world.naturalSizeOf?.(parent, child.id);
      if (natural) item.natural = natural;
    }
    if (pinOf(id) !== null) {
      const placement = { ...placementOf(item), pinned: index };
      item.placement = placement;
    }
    items.push(item);
  }
  return items;
}
