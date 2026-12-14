import { CapabilityMissingError } from '../../errors.js';
import type { Node, NodeId } from '../../node.js';
import { placeRespectingPins } from '../../pinning.js';
import { trace } from '../../trace.js';
import {
  assertUnlocked,
  configKey,
  replaceContainer,
  replaceNode,
  requireNode,
  type StoreCore,
  scheduleNotify,
} from '../core.js';
import type { MutateOptions } from '../options.js';
import { getPinnedIndex } from '../reads.js';
import { rememberFocus } from './succession.js';

export function focusNode(c: StoreCore, id: NodeId): void {
  const target = requireNode(c, id);
  if (!target.focus) {
    throw new CapabilityMissingError(id, 'focus', 'focusNode');
  }
  if (target.focus.state === 'focused') return;
  const raises = pendingRaises(c, id);
  if (raises.length === 0) {
    focusInner(c, id, target);
    return;
  }
  c.store.transact(() => {
    focusInner(c, id, target);
    for (const [parentId, childId] of raises) raiseIn(c, parentId, childId);
  }, 'raise');
}

export function restoreFocus(c: StoreCore, id: NodeId): void {
  const target = requireNode(c, id);
  if (!target.focus || target.focus.state === 'focused') return;
  trace('store', `restoreFocus: ${id} (no raise)`);
  focusInner(c, id, target);
}

/** Every `(container, child)` pair on `id`'s ancestor path whose container
 *  sets `raise` and would actually reorder, innermost first. */
function pendingRaises(c: StoreCore, id: NodeId): [NodeId, NodeId][] {
  const out: [NodeId, NodeId][] = [];
  let child = c.nodes.get(id);
  while (child?.membership) {
    const parentId = child.membership.parentId;
    const container = c.nodes.get(parentId)?.container;
    if (!container) break;
    const raise = configKey(container.config, 'raise');
    if (
      (raise === 'click' || raise === 'focus') &&
      !c.store.isLocked(parentId, 'arrange') &&
      raisedOrder(c, container.childOrder, child.id) !== null
    ) {
      out.push([parentId, child.id]);
    }
    child = c.nodes.get(parentId);
  }
  return out;
}

/** `order` with `id` moved last, routed around other pins; null when a pin
 *  holds `id` or it is already as high as it can go. */
function raisedOrder(c: StoreCore, order: readonly NodeId[], id: NodeId): NodeId[] | null {
  if (getPinnedIndex(c, id) !== null) return null;
  const next = placeRespectingPins(order, id, order.length - 1, c.pinnedIndexOf);
  return next.indexOf(id) === order.indexOf(id) ? null : next;
}

export function raise(c: StoreCore, id: NodeId, opts?: MutateOptions): void {
  const parentId = requireNode(c, id).membership?.parentId;
  if (!parentId) return;
  assertUnlocked(c, parentId, 'arrange', 'raise', opts);
  raiseIn(c, parentId, id);
}

function raiseIn(c: StoreCore, parentId: NodeId, id: NodeId): void {
  const order = c.nodes.get(parentId)?.container?.childOrder;
  if (!order) return;
  const next = raisedOrder(c, order, id);
  if (next === null) return;
  const fromIndex = order.indexOf(id);
  const toIndex = next.indexOf(id);
  replaceContainer(c, parentId, (cap) => ({ ...cap, childOrder: next }));
  c.publisher.markDirty(parentId, { bypass: true });
  c.store.events.emit('node.reordered', { parentId, id, fromIndex, toIndex });
  trace('store', `raise: ${id} in ${parentId} ${fromIndex} → ${toIndex}`);
  scheduleNotify(c);
}

function focusInner(c: StoreCore, id: NodeId, target: Node): void {
  if (!target.focus) return;
  if (c.focusedId && c.focusedId !== id) {
    c.store.blurAll();
    // A synchronous blur listener may have moved focus itself.
    if (c.focusedId || !c.nodes.has(id)) return;
  }
  c.focusedId = id;
  rememberFocus(c, id);
  c.publisher.markGlobalsDirty();
  target.focus.send('focus');
  replaceNode(c, id);
  c.publisher.markDirty(id, { machine: 'focus' });
  c.store.events.emit('node.transitioned', {
    id,
    machine: 'focus',
    from: 'blurred',
    to: 'focused',
  });
  scheduleNotify(c);
}

export function blurAll(c: StoreCore): void {
  if (!c.focusedId) return;
  const node = c.nodes.get(c.focusedId);
  c.focusedId = null;
  c.publisher.markGlobalsDirty();
  if (node?.focus) {
    node.focus.send('blur');
    replaceNode(c, node.id);
    c.publisher.markDirty(node.id, { machine: 'focus' });
    c.store.events.emit('node.transitioned', {
      id: node.id,
      machine: 'focus',
      from: 'focused',
      to: 'blurred',
    });
  }
  scheduleNotify(c);
}
