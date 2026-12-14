import type { NodeId } from '../../../node.js';
import { trace } from '../../../trace.js';
import { acceptsConfigAdmits } from '../../acceptsConfig.js';
import type { DropIntent } from '../../dropIntent.js';
import { isWithin } from '../tree.js';
import type { AcceptItem, DropWorld } from '../types.js';
import { checkIntent } from './intent.js';
import { prospectiveItems } from './prospective.js';

/** Whether `draggingId` may drop on `targetId` with `intent`: locks, the
 *  intent's own rules, `config.accepts`, the target's `acceptPolicy`, then
 *  `strategy.canAccept`. Runs on every hover sample. */
export function checkAccept(
  world: DropWorld,
  draggingId: NodeId | undefined,
  targetId: NodeId,
  intent?: DropIntent,
  tear = false,
): boolean {
  if (draggingId === undefined) return false;
  const { store, orderControls } = world;
  const parentId = store.getNodeTruth(draggingId)?.membership?.parentId;
  if (
    parentId === undefined ||
    store.isLocked(draggingId, 'move') ||
    store.isLocked(parentId, 'dragOut')
  ) {
    return false;
  }
  const specialized = tear || (intent !== undefined && intent.kind !== 'insert');
  if (specialized && orderControls.has(parentId)) return false;
  if (intent && !checkIntent(world, targetId, draggingId, intent)) return false;
  if (intent?.kind === 'stack' || intent?.kind === 'split') {
    const parent = store.getNodeTruth(intent.ontoId as NodeId)?.membership?.parentId;
    if (
      parent === undefined ||
      (parent !== targetId && !checkAccept(world, draggingId, parent, intent, tear))
    )
      return false;
  }
  if (tear && store.isLocked(targetId, 'arrange')) {
    trace('dnd', `checkAccept ${targetId}: REJECT (tear into lock.arrange)`);
    return false;
  }
  if (tear && orderControls.has(targetId)) {
    trace('dnd', `checkAccept ${targetId}: REJECT (tear into a controlled parent)`);
    return false;
  }
  const container = store.getNodeTruth(targetId)?.container;
  if (!container || targetId === draggingId || isWithin(world, targetId, draggingId)) {
    trace('dnd', `checkAccept ${targetId}: REJECT (missing container or cyclic drop)`);
    return false;
  }

  if (store.isLocked(targetId, 'accept')) {
    trace('dnd', `checkAccept ${targetId}: REJECT (lock.accept)`);
    return false;
  }

  const target = world.dropTargets.get(targetId);
  const options = (container.config ?? {}) as Record<string, unknown>;
  // A drop within the source's own parent never adds a child, so it cannot
  // make a list the container already holds any worse, even one over capacity.
  const withinParent = parentId === targetId;
  // Building the prospective child list is O(children) on the pointermove
  // path, so only pay for it when something will actually read it, and once.
  let items: AcceptItem[] | undefined;
  const prospective = (): AcceptItem[] => {
    items ??= prospectiveItems(world, targetId, draggingId, tear, intent);
    return items;
  };

  if (
    !acceptsConfigAdmits({
      store,
      targetId,
      draggingId,
      accepts: options.accepts,
      withinParent,
      prospectiveCount: () => prospective().length,
      tear,
    })
  ) {
    return false;
  }

  const strategy = world.getStrategy?.(container.strategyId);

  if (target?.acceptPolicy || strategy?.canAccept) {
    const items = prospective();

    let verdict: boolean | undefined;
    try {
      verdict = target?.acceptPolicy?.({ items, options, sourceId: draggingId });
    } catch (err) {
      // A policy that throws must not kill the drag; the strategy decides.
      trace('dnd', `checkAccept ${targetId}: acceptPolicy threw, deferring: ${err}`);
      verdict = undefined;
    }
    if (verdict === false) {
      trace('dnd', `checkAccept ${targetId}: REJECT (acceptPolicy said no)`);
      return false;
    }
    if (
      verdict !== true &&
      !withinParent &&
      strategy?.canAccept &&
      !strategy.canAccept(items, options, {
        state: store.getContainerState(targetId),
        sourceId: draggingId,
      })
    ) {
      trace(
        'dnd',
        `checkAccept ${targetId}: REJECT (strategy ${strategy.name}.canAccept said no for ${items.length} items)`,
      );
      return false;
    }
    if (verdict === true && strategy?.canAccept) {
      trace('dnd', `checkAccept ${targetId}: acceptPolicy overrode ${strategy.name}.canAccept`);
    }
  }

  return true;
}
