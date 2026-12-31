import { createNode } from '../constructors.js';
import { InvariantViolationError } from '../errors.js';
import type { Node, NodeHints, NodeId } from '../node.js';
import type { Store } from '../store/index.js';
import {
  APPLY_DOCK_METADATA,
  KEEP_REPLACED_SLOT_PARENT,
  RELEASE_INHERITED_PIN,
  type WrapperMoveOptions,
} from '../store/options.js';
import { stripConfig } from './config.js';

/** A `split`-interposed group is a parented zone with `kind: 'group'`, so
 *  consumer `ChromeMap`s dispatching on that kind still fire. */
export function createGroup(input: {
  id: NodeId;
  parentId: NodeId;
  strategyId: string;
  config: unknown;
  placement?: Record<string, unknown> | undefined;
  hints?: NodeHints | undefined;
  allowsPinning?: boolean | undefined;
}): Node {
  return createNode({
    id: input.id,
    parentId: input.parentId,
    container: {
      strategyId: input.strategyId,
      config: input.config,
      allowsPinning: input.allowsPinning,
    },
    placement: input.placement,
    hints: input.hints,
    kind: 'group',
  });
}

/** The bare pane a split adds, before it is registered. */
export function createPane(id: NodeId, parentId: NodeId, hints?: NodeHints): Node {
  return createNode({ kind: 'panel', focus: true, id, parentId, hints });
}

export function registerGroup(store: Store, input: Parameters<typeof createGroup>[0]): Node {
  const group = createGroup(input);
  store.registerNode(group);
  return group;
}

/** Give `id` a container with `strategyId`/`config`, whether it had one already.
 *  Skips the redundant setStrategy/updateContainerConfig writes when
 *  `ensureContainer` just created the container with this exact config. */
export function becomeContainer(
  store: Store,
  id: NodeId,
  strategyId: string,
  config: Record<string, unknown>,
): void {
  const hadContainer = store.truth.getNode(id)?.container !== undefined;
  store.ensureContainer(id, strategyId, config, { force: true });
  // Under flow no strategy runs, so the one installed here would never draw.
  if (store.truth.getNode(id)?.hints?.render === 'flow') store.setHints(id, { render: undefined });
  if (hadContainer) {
    store.updateContainerConfig(id, config, { force: true });
    store.setStrategy(id, strategyId, { force: true });
  }
}

/** Build the nested column groups for `direction: 'both'` under `outerId`,
 *  with `id` already sitting at column 0 row 0. */
export function buildColumns(
  store: Store,
  id: NodeId,
  outerId: NodeId,
  columnIds: readonly NodeId[],
  newIds: readonly NodeId[],
  rows: number,
  extra: Record<string, unknown> | undefined,
  hints: NodeHints | undefined,
  applyDockMetadata: ((id: NodeId) => void) | undefined,
): Node | undefined {
  let cursor = 0;
  let first: Node | undefined;
  for (const [col, columnId] of columnIds.entries()) {
    const column = registerGroup(store, {
      id: columnId,
      parentId: outerId,
      strategyId: 'strip',
      config: stripConfig('y', extra),
    });
    if (col === 0) first = column;
    store.showNode(columnId);
    for (let row = 0; row < rows; row += 1) {
      if (col === 0 && row === 0) {
        moveIntoSplit(store, id, columnId, applyDockMetadata);
        continue;
      }
      const newId = newIds[cursor];
      cursor += 1;
      if (newId === undefined) {
        throw new InvariantViolationError(
          'split-invariant',
          `buildColumns ran out of newIds at col ${col} row ${row}; validateSplit should have caught this`,
          { col, row },
        );
      }
      store.registerNode(createPane(newId, columnId, hints));
      store.showNode(newId);
    }
  }
  return first;
}

/** The wrapper owns the previous slot, including the pane's strategy-specific placement. */
export function moveIntoSplit(
  store: Store,
  id: NodeId,
  parentId: NodeId,
  applyDockMetadata?: (id: NodeId) => void,
): void {
  const membership = store.truth.getNode(id)?.membership;
  const old = membership?.placement ?? {};
  const arrivalPlacement = Object.fromEntries(
    Object.keys(old)
      .filter((key) => key !== 'pinned')
      .map((key) => [key, undefined]),
  );
  const options: WrapperMoveOptions = {
    force: true,
    [RELEASE_INHERITED_PIN]: true,
    arrivalPlacement,
    [APPLY_DOCK_METADATA]: applyDockMetadata,
    ...(membership ? { [KEEP_REPLACED_SLOT_PARENT]: new Set([membership.parentId]) } : {}),
  };
  store.moveNode(id, parentId, 0, options);
}
