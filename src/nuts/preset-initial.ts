/**
 * What a preset looks like once loaded, worked out from its tree before any
 * node is registered: child order after pins, the tab a stack shows, and
 * whether the pane to focus first is on screen.
 */
import { createNode } from '../constructors.js';
import { InvariantViolationError, PinIndexError } from '../errors.js';
import { asNodeId, type NodeId } from '../node.js';
import { placeRespectingPins } from '../pinning.js';
import { effectiveStackActive, stackFallback } from '../store/fallback.js';
import type { Preset, PresetNode } from './preset.js';

/** One node of a merged preset tree, and the container holding it. */
export interface PresetEntry {
  node: PresetNode;
  parentId?: string;
}

/** Construct the same capabilities for loading and property reporting. */
export function createPresetNode(
  node: PresetNode,
  parentId: string | undefined,
  placement?: Record<string, unknown>,
) {
  return createNode({
    id: asNodeId(node.id),
    kind: node.kind ?? (node.strategy ? 'group' : 'panel'),
    ...(parentId === undefined
      ? { parentId: undefined, placement: undefined }
      : { parentId: asNodeId(parentId), placement }),
    container: node.strategy
      ? {
          strategyId: node.strategy,
          config: node.config ?? {},
          allowsPinning: node.allowsPinning,
          autoUnsplit: node.autoUnsplit,
          autoPrune: node.autoPrune,
        }
      : undefined,
    focus: !node.strategy,
    meta: node.meta,
    hints: node.hints,
    lock: node.lock,
  });
}

/** Reject numeric pins `node`'s children cannot all hold. */
export function assertPresetPins(presetId: string, node: PresetNode): void {
  const children = node.children ?? [];
  if (node.allowsPinning === false) return;
  const slots = new Map<number, NodeId>();
  for (const child of children) {
    const at = child.placement?.pinned;
    if (typeof at !== 'number') continue;
    const id = asNodeId(child.id);
    if (!Number.isInteger(at) || at < 0 || at >= children.length) {
      throw new PinIndexError(id, at, children.length);
    }
    const previous = slots.get(at);
    if (previous !== undefined) {
      throw new InvariantViolationError(
        'pin-slot-conflict',
        `preset ${presetId}: ${previous} and ${id} both pin slot ${at} in ${node.id}`,
        { id, previous, parentId: asNodeId(node.id), at },
      );
    }
    slots.set(at, id);
  }
}

/**
 * How a preset reaches its store. `'forced'` is `presetToStore`, which pins
 * children past their container's arrange lock. `'declared'` is JSX, whose
 * pins that lock holds off.
 */
export type PresetLoad = 'forced' | 'declared';

/** Whether loading pins `node`'s children. @internal */
export function presetAppliesPins(node: PresetNode, load: PresetLoad): boolean {
  if (node.allowsPinning === false) return false;
  const { lock } = node;
  return load === 'forced' || !(typeof lock === 'object' ? lock.arrange === true : lock);
}

/** Child order after explicit pins reserve their slots. @internal */
export function presetPinnedOrder(node: PresetNode, load: PresetLoad): NodeId[] {
  const children = node.children ?? [];
  let order = children.map(({ id }) => asNodeId(id));
  const pins = new Map<NodeId, number>();
  if (presetAppliesPins(node, load)) {
    for (const child of children) {
      const pin = child.placement?.pinned;
      if (typeof pin !== 'number') continue;
      const id = asNodeId(child.id);
      if (order[pin] !== id)
        order = placeRespectingPins(order, id, pin, (id) => pins.get(id) ?? null);
      pins.set(id, order.indexOf(id));
    }
  }
  return order;
}

/** Whether `node` lays its children out in document flow, so its strategy withholds none of them. */
function isFlow(node: PresetNode): boolean {
  return node.hints?.render === 'flow';
}

/**
 * The config a stack has once its hidden tabs are hidden, and the tab or zoomed
 * pane it then displays. Under flow rendering every tab is on screen, so there
 * is no `active` or `shown`. @internal
 */
export function initialPresetStack(
  node: PresetNode,
  load: PresetLoad,
): {
  config: Record<string, unknown>;
  active?: NodeId | undefined;
  shown?: NodeId | undefined;
} {
  const children = node.children ?? [];
  const order = presetPinnedOrder(node, load);
  const visible = new Set(order);
  const flow = isFlow(node);
  let config = node.config ?? {};
  for (const child of children) {
    if (!child.hidden) continue;
    const id = asNodeId(child.id);
    const before = flow
      ? undefined
      : effectiveStackActive(
          config,
          order,
          (id) => visible.has(id),
          () => true,
        );
    visible.delete(id);
    if (!flow && id !== before) continue;
    const fallback = stackFallback(config, id, order, visible, before);
    if (fallback) config = { ...config, activeId: fallback.activeId };
  }
  if (flow) return { config };
  const active = effectiveStackActive(config, order, (id) => visible.has(id));
  const zoom = typeof config.zoom === 'string' ? asNodeId(config.zoom) : undefined;
  return { config, active, shown: zoom !== undefined && visible.has(zoom) ? zoom : active };
}

/** Validate initial focus before either a declarative or imperative preset registers nodes. */
export function assertPresetInitialFocus(
  preset: Preset,
  declared: ReadonlyMap<string, PresetEntry>,
  load: PresetLoad,
): void {
  const focus = preset.data?.initialFocus;
  if (focus !== undefined) {
    const target = declared.get(focus);
    if (!target || target.node.strategy) {
      throw new Error(`preset ${preset.id}: initialFocus ${focus} must name a leaf in the preset`);
    }
    let current: PresetEntry | undefined = target;
    while (current) {
      if (current.node.hidden) {
        throw new Error(`preset ${preset.id}: initialFocus ${focus} is hidden`);
      }
      current = current.parentId === undefined ? undefined : declared.get(current.parentId);
    }
    current = target;
    while (current?.parentId !== undefined) {
      const parent: PresetEntry = declared.get(current.parentId)!;
      if (parent.node.strategy === 'stack') {
        const { shown } = initialPresetStack(parent.node, load);
        if (shown !== undefined && shown !== current.node.id) {
          throw new Error(
            `preset ${preset.id}: initialFocus ${focus} is behind ${parent.node.id}'s active tab ${shown}`,
          );
        }
      }
      current = parent;
    }
  }
}
