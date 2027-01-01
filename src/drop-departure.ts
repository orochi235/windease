import { projectContainerDeparture, projectedDepartureState } from './collapse.js';
import { claimStrategySize } from './layout/float-size-record.js';
import { mergeConfigRecord } from './layout/inner-config.js';
import type { Node, NodeId } from './node.js';
import { strategyOptions } from './same-config.js';
import { assertUnpinnedPlacementPatch } from './store/patches.js';
import { captureRow, keptSlotPosition, promotedSlotPlacement } from './store/replace-slot.js';
import { ProjectedView, type StoreView } from './store/view.js';
import { floatSlotIn } from './tear.js';

export interface DepartureReplacement {
  group: Node;
  survivor: Node;
  /** The parent's state, where its float hook keeps the survivor's position there. */
  parentState?: unknown;
  /** A post-arrangement float correction runs after the renamed state settles. */
  floatRestored?: boolean;
}

/** Find the auto-prune chain and the child lifted by an unsplit. */
export function departureNodes(view: StoreView, source: NodeId, destination?: NodeId) {
  const removed = new Set<NodeId>([source]);
  let parentId = view.getNode(source)?.membership?.parentId;
  let replacement: ReturnType<typeof promotionNodes>;
  while (parentId !== undefined && parentId !== destination) {
    const group = view.getNode(parentId);
    if (
      !group?.container ||
      (!group.container.autoPrune && !group.container.autoUnsplit) ||
      !group.membership ||
      group.lock?.destroy
    )
      break;
    // A second remaining child rules out both forms of coalescence.
    let soleChild: NodeId | undefined;
    let multiple = false;
    for (const id of group.container.childOrder) {
      if (removed.has(id)) continue;
      if (soleChild !== undefined) {
        multiple = true;
        break;
      }
      soleChild = id;
    }
    if (multiple) break;
    if (soleChild === undefined && group.container.autoPrune) {
      if (view.getNode(group.membership.parentId)?.lock?.arrange) break;
      removed.add(parentId);
      parentId = group.membership.parentId;
      continue;
    }
    if (soleChild !== undefined) {
      replacement = promotionNodes(view, group, view.getNode(soleChild));
    }
    break;
  }
  if (parentId !== undefined && parentId === destination && removed.size > 1) {
    const group = view.getNode(parentId);
    // The promoted arrival is the only child after the source's final
    // pruned wrapper disappears from this destination.
    if (group?.container?.childOrder.every((id) => removed.has(id))) {
      replacement = promotionNodes(view, group, view.getNode(source));
    }
  }
  return { removed, replacement };
}

function promotionNodes(view: StoreView, group: Node, survivor: Node | undefined) {
  const parentId = group.membership?.parentId;
  const grandparent = parentId === undefined ? undefined : view.getNode(parentId);
  if (
    !survivor?.membership ||
    view.stateOf(survivor.lifecycle) === 'destroyed' ||
    !group.membership ||
    !group.container?.autoUnsplit ||
    group.lock?.destroy ||
    group.lock?.dragOut ||
    !grandparent?.container ||
    grandparent.lifecycle.state === 'destroyed' ||
    grandparent.lock?.arrange
  )
    return undefined;
  return {
    group,
    survivor,
    grandparent,
    membership: group.membership,
    survivorMembership: survivor.membership,
  };
}

/** Project departure and lay the survivor out in the slot it inherits. */
export function projectDeparture(view: StoreView, source: NodeId, destination?: NodeId) {
  const { removed, replacement } = departureNodes(view, source, destination);
  return { removed, replacement: replacement && projectPromotion(view, removed, replacement) };
}

/** `read` as an unsplit finds it: the departed gone, and the survivor alone in the group. */
export function beforePromotion(
  view: StoreView,
  read: (id: NodeId) => Node | undefined,
  departed: ReadonlySet<NodeId> | undefined,
  { group, survivor }: DepartureReplacement,
): (id: NodeId) => Node | undefined {
  const outgoing = view.getNode(survivor.id) ?? survivor;
  const shown =
    outgoing.membership && outgoing.membership.parentId !== group.id
      ? { ...outgoing, membership: { ...outgoing.membership, parentId: group.id } }
      : outgoing;
  const original = group.container;
  const parent =
    original && !original.childOrder.includes(survivor.id)
      ? { ...group, container: { ...original, childOrder: [...original.childOrder, survivor.id] } }
      : group;
  const leaving =
    departed && !departed.has(survivor.id)
      ? departed
      : new Set([...(departed ?? [])].filter((id) => id !== survivor.id));
  const left = original && {
    ...group,
    container: projectContainerDeparture(
      view,
      (id) => (id === survivor.id ? shown : read(id)),
      parent,
      [survivor.id],
      leaving,
      (id) => leaving.has(id),
    ),
  };
  return (id) => {
    if (id === group.id) return left;
    if (id === survivor.id) return shown;
    return departed?.has(id) ? undefined : read(id);
  };
}

function projectPromotion(
  view: StoreView,
  removed: ReadonlySet<NodeId>,
  {
    group,
    survivor,
    grandparent,
    membership,
    survivorMembership,
  }: NonNullable<ReturnType<typeof promotionNodes>>,
): DepartureReplacement {
  // Unsplit hands the survivor the old slot, its float size, and the position the parent's
  // hook gives it, as `captureSlot` does.
  const before = new ProjectedView(
    view,
    beforePromotion(view, (id) => view.getNode(id), removed, { group, survivor }),
  );
  const row = captureRow(before, grandparent, group.id, survivor.id);
  const renamed = row?.rename();
  const slot = floatSlotIn(row, group, survivor.id, renamed);
  const placement = promotedSlotPlacement(group, survivor, slot?.size, true);
  if (renamed?.placement && !renamed.carriesPosition)
    applySlotPlacement(survivor.id, [], placement, renamed.placement);
  const size = slot?.record?.record.wrote && slot.size;
  const promoted = {
    ...survivor,
    ...(size ? { hints: { ...survivor.hints, preferredSize: size } } : {}),
    membership: {
      ...survivorMembership,
      parentId: membership.parentId,
      placement,
    },
  };
  let placed = slot?.placed;
  // A renamed placement is the position, so nothing is left to restore after the row settles.
  const held = renamed?.carriesPosition
    ? undefined
    : slot?.slot?.renamed
      ? slot.slot.position
      : placed?.implicitAt;
  const viewport = row?.float?.viewport;
  const parent = grandparent.container;
  if (held && viewport && row && parent) {
    const config = renamed?.options
      ? mergeConfigRecord(strategyOptions(parent.config), renamed.options)
      : parent.config;
    const state = projectedDepartureState(
      before,
      grandparent,
      renamed && 'state' in renamed ? renamed.state : parent.state,
      group.id,
    );
    const settledParent = {
      ...grandparent,
      container: {
        ...parent,
        config,
        state,
        childOrder: parent.childOrder.map((id) => (id === group.id ? survivor.id : id)),
      },
    };
    const settled = new ProjectedView(before, (id) =>
      id === survivor.id
        ? promoted
        : id === grandparent.id
          ? settledParent
          : id === group.id
            ? undefined
            : before.getNode(id),
    );
    const input = row.settledInput(viewport, settled);
    if (keptSlotPosition(row, input, survivor.id, held)) placed = undefined;
    else if (slot?.slot?.renamed) placed = slot.slot.place(survivor.id, input.state, true);
  } else if (placed?.implicitAt) placed = undefined;
  const patch = renamed?.carriesPosition ? renamed.placement : placed?.placement;
  if (patch) applySlotPlacement(survivor.id, row?.float?.hook.keys ?? [], placement, patch);
  return {
    group,
    survivor: promoted,
    ...(placed?.state !== undefined
      ? { parentState: placed.state, ...(held ? { floatRestored: true } : {}) }
      : {}),
  };
}

/** Apply a slot patch to a private projection of the incoming child's placement. */
export function applySlotPlacement(
  id: NodeId,
  keys: readonly string[],
  placement: Record<string, unknown>,
  patch: Record<string, unknown>,
): void {
  assertUnpinnedPlacementPatch(id, patch);
  for (const [key, value] of Object.entries(claimStrategySize(keys, placement, patch))) {
    if (value === undefined) delete placement[key];
    else
      Object.defineProperty(placement, key, {
        value,
        enumerable: true,
        configurable: true,
        writable: true,
      });
  }
}
