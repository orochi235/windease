import { CapabilityMissingError, InvariantViolationError, NodeNotFoundError } from '../errors.js';
import type { Node, NodeId } from '../node.js';
import { placeRunRespectingPins } from '../pinning.js';
import type { SplitInput } from '../split-types.js';
import { isSameRecord, isStillIn, requireNode, type StoreCore } from '../store/core.js';
import type { MutateOptions, Store } from '../store/index.js';
import { captureRemovalTabs, registerVisibleWrapper } from '../store/lifecycle.js';
import {
  type BindingRehomeOptions,
  type GroupReplacementMoveOptions,
  KEEP_REPLACED_SLOT_PARENT,
  REPLACE_GROUP_SLOT,
  REPLACED_SLOT_TABS,
  REQUIRE_EMPTY_REHOME,
} from '../store/options.js';
import { captureSlot } from '../store/replace-slot.js';
import { prepareWrapDock } from '../tear.js';
import { trace } from '../trace.js';
import { gridConfig, reconfiguredGridPatch, strictHints, stripConfig } from './config.js';
import { assertSplitFits, strictBefore } from './fit.js';
import {
  becomeContainer,
  buildColumns,
  createGroup,
  createPane,
  moveIntoSplit,
  registerGroup,
} from './group.js';
import { applyStrictFloor } from './limits.js';
import { assertSplitUnlocked, assertUnsplitUnlocked } from './locks.js';
import { validateSplit } from './mode.js';
import { judgingView } from './view.js';

export function splitNode(c: StoreCore, id: NodeId, input: SplitInput): void {
  const store = c.store;
  const view = judgingView(store, id, input.strict);
  const mode = validateSplit(store, id, input, view);
  assertSplitUnlocked(store, id, mode, input.force === true);
  const { strict } = input;
  const before = strict && strictBefore(store, id, input, mode, strict, view);
  store.transact(() => {
    if (mode === 'flatten') {
      applyStrictFloor(store, id, strict);
      applyFlatten(store, id, input);
    } else if (mode === 'wrap') {
      applyWrap(c, id, input);
    } else {
      applyReconfigure(store, id, input);
    }
    if (strict && before) assertSplitFits(store, id, input, mode, strict, before);
  }, 'split');
}

function applyFlatten(store: Store, id: NodeId, input: SplitInput): void {
  const node = store.truth.getNode(id);
  const parentId = node?.membership?.parentId;
  if (!parentId) {
    throw new InvariantViolationError(
      'split-invariant',
      `flatten requires membership on ${id}; resolveMode should have chosen wrap or reconfigure`,
      { id },
    );
  }
  const order = store.truth.getContainerView(parentId)?.childOrder ?? [];
  const at = order.indexOf(id);
  const hints = strictHints(input.strict);
  for (const newId of input.newIds) {
    store.registerNode(createPane(newId, parentId, hints));
  }
  const withNew = store.truth.getContainerView(parentId)?.childOrder ?? [];
  const placed = placeRunRespectingPins(withNew, input.newIds, at + 1, (id) =>
    store.truth.getPinnedIndex(id),
  );
  store.setChildOrder(parentId, placed, { force: true });
  for (const newId of input.newIds) store.showNode(newId);
  trace(
    'store',
    `split: flatten ${id} → ${parentId}@${order.indexOf(id)} (${input.direction}, +${input.newIds.length})`,
  );
}

function applyWrap(c: StoreCore, id: NodeId, input: SplitInput): void {
  const store = c.store;
  const node = store.truth.getNode(id);
  const parentId = node?.membership?.parentId;
  const groupId = input.direction === 'both' ? input.groupIds[0] : input.groupId;
  if (!parentId || !groupId) {
    throw new InvariantViolationError(
      'split-invariant',
      `wrap requires a parent and a groupId for ${id}; validateSplit should have caught this`,
      { id },
    );
  }

  const parent = requireNode(c, parentId);
  const target = requireNode(c, id);
  const slot = captureSlot(c, id, groupId, { strict: input.strict });
  const dock = prepareWrapDock(store, [id], groupId, true);

  const outerConfig =
    input.direction === 'both'
      ? stripConfig('x', input.config)
      : input.direction === 'grid'
        ? gridConfig(input.cols, input.config)
        : stripConfig(input.direction, input.config);

  const wrapper = createGroup({
    id: groupId,
    parentId,
    strategyId: input.direction === 'grid' ? 'grid' : 'strip',
    config: outerConfig,
    placement: slot.placement,
    hints: slot.hints,
  });
  const activate = registerVisibleWrapper(c, wrapper);
  applyStrictFloor(store, id, input.strict);
  // Before the pane leaves, whose departure would choose another.
  slot.transfer();
  const hints = strictHints(input.strict);

  let firstColumn: Node | undefined;
  if (input.direction === 'both') {
    firstColumn = buildColumns(
      store,
      id,
      groupId,
      input.groupIds.slice(1),
      input.newIds,
      input.into[1],
      input.config,
      hints,
      dock.applyMetadata,
    );
  } else {
    moveIntoSplit(store, id, groupId, dock.applyMetadata);
    for (const newId of input.newIds) {
      store.registerNode(createPane(newId, groupId, hints));
      store.showNode(newId);
    }
  }
  dock.release();
  slot.restore();
  activate();
  if (
    !isStillIn(c, wrapper, parent) ||
    !isStillIn(c, target, firstColumn ?? wrapper) ||
    (firstColumn && !isStillIn(c, firstColumn, wrapper))
  ) {
    throw new InvariantViolationError(
      'wrap-target-moved',
      `a wrap hook moved or replaced ${id} while filling ${groupId}`,
      { id, wrapperId: groupId },
    );
  }

  trace(
    'store',
    `split: wrap ${id} → ${groupId}@${slot.at} (${input.direction}, ${input.newIds.length + 1} children)`,
  );
}

function applyReconfigure(store: Store, id: NodeId, input: SplitInput): void {
  const hints = strictHints(input.strict);
  if (input.direction === 'both') {
    const config = stripConfig('x', input.config);
    becomeContainer(store, id, 'strip', config);
    let cursor = 0;
    for (const columnId of input.groupIds.slice(1)) {
      registerGroup(store, {
        id: columnId,
        parentId: id,
        strategyId: 'strip',
        config: stripConfig('y', input.config),
      });
      store.showNode(columnId);
      for (let row = 0; row < input.into[1]; row += 1) {
        const newId = input.newIds[cursor];
        cursor += 1;
        if (newId === undefined) break;
        store.registerNode(createPane(newId, columnId, hints));
        store.showNode(newId);
      }
    }
    trace('store', `split: reconfigure ${id} (both ${input.into[0]}x${input.into[1]})`);
    return;
  }

  const strategyId = input.direction === 'grid' ? 'grid' : 'strip';
  const config =
    input.direction === 'grid'
      ? reconfiguredGridPatch(
          gridConfig(input.cols, input.config),
          store.truth.getNode(id)?.container?.config,
        )
      : stripConfig(input.direction, input.config);
  becomeContainer(store, id, strategyId, config);
  for (const newId of input.newIds) {
    store.registerNode(createPane(newId, id, hints));
    store.showNode(newId);
  }
  trace(
    'store',
    `split: reconfigure ${id} (${strategyId} ${input.direction}, +${input.newIds.length})`,
  );
}

function planUnsplit(store: Store, groupId: NodeId, opts?: MutateOptions) {
  const group = store.truth.getNode(groupId);
  if (!group) {
    throw new NodeNotFoundError(groupId);
  }
  if (!group.container) throw new CapabilityMissingError(groupId, 'container', 'unsplit');
  if (!group.membership) throw new CapabilityMissingError(groupId, 'membership', 'unsplit');

  const parentId = group.membership.parentId;
  assertUnsplitUnlocked(store, groupId, parentId, opts?.force === true);

  const children = [...group.container.childOrder];
  const at = store.truth.getContainerView(parentId)?.childOrder.indexOf(groupId) ?? -1;
  return { parentId, children, at };
}

/** Dissolve `groupId` into its parent, keeping the slot for a sole surviving child. */
export function unsplitNode(c: StoreCore, groupId: NodeId, opts?: MutateOptions): void {
  const store = c.store;
  const { parentId, children, at } = planUnsplit(store, groupId, opts);
  const group = requireNode(c, groupId);
  const { lifecycle } = group;
  store.transact(() => {
    const survivor = children.length === 1 ? children[0] : undefined;
    const slot = survivor === undefined ? undefined : captureSlot(c, groupId, survivor);
    const arrival: GroupReplacementMoveOptions =
      survivor === undefined || !slot
        ? { force: true, [REPLACE_GROUP_SLOT]: { groupId } }
        : {
            force: true,
            arrivalPlacement: {
              ...Object.fromEntries(
                Object.keys(store.truth.getPlacement(survivor))
                  .filter((key) => key !== 'pinned')
                  .map((key) => [key, undefined]),
              ),
              ...slot.placement,
            },
            [REPLACE_GROUP_SLOT]: {
              groupId,
              promote: () => {
                if (slot.hints) store.setHints(survivor, slot.hints);
                slot.transfer();
              },
            },
          };
    // The group stays available to departure hooks until the operation removes it.
    // A sole survivor inherits the selection with the slot.
    const tabs = slot ? undefined : captureRemovalTabs(c, requireNode(c, parentId), group);
    const move: GroupReplacementMoveOptions = {
      ...arrival,
      [KEEP_REPLACED_SLOT_PARENT]: new Set([groupId]),
    };
    store.moveNodes(children, parentId, at, move);
    if (isSameRecord(c, groupId, lifecycle)) {
      const removal: BindingRehomeOptions = {
        force: true,
        rehome: parentId,
        [REQUIRE_EMPTY_REHOME]: true,
        ...(tabs && { [REPLACED_SLOT_TABS]: tabs }),
      };
      store.unregisterNode(groupId, removal);
    }
    // Does nothing when removing an inner group coalesced the parent, whose
    // outer slot already superseded the vanished inner one.
    slot?.restore();
    trace('store', `unsplit: ${groupId} → ${parentId}@${at} (${children.length} children)`);
  }, 'unsplit');
}
