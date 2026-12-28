import { InvariantViolationError } from './errors.js';
import { type LockSet, resolveLock } from './lock.js';
import { createFocusMachine } from './machines/focus.js';
import { createLifecycleMachine } from './machines/lifecycle.js';
import { createTransitMachine } from './machines/transit.js';
import type { Node, NodeHints, NodeId } from './node.js';

/**
 * Input to {@link createNode}. The initial capabilities come from `parentId`
 * (membership), `container`, and `focus`. The store can add a container
 * to an existing node with `ensureContainer`. Placement requires a parent.
 */
export type CreateNodeInput = {
  id: NodeId;
  /** Free-form label used by `accepts.kinds`, React chrome maps, and preset CSS classes. */
  kind?: string | undefined;
  /** Omit for a leaf. Present → the node gains `container`. */
  container?:
    | {
        strategyId: string;
        config: unknown;
        /** The strategy's starting state, such as the page a paged container opens on. */
        state?: unknown;
        allowsPinning?: boolean | undefined;
        /** Collapse into the parent when a removal leaves one child. Never applied to roots. */
        autoUnsplit?: boolean | undefined;
        /** Remove it when a removal leaves no children. Never applied to roots. */
        autoPrune?: boolean | undefined;
      }
    | undefined;
  /** Give the node a focus machine. */
  focus?: boolean | undefined;
  meta?: Record<string, unknown> | undefined;
  hints?: NodeHints | undefined;
  /** See `Node.order`. */
  order?: number | undefined;
  lock?: boolean | LockSet | undefined;
} & (
  | {
      parentId: NodeId;
      /** Register the child before assigning a pin with `store.setPinned`. */
      placement?: (Record<string, unknown> & { pinned?: never }) | undefined;
    }
  | { parentId?: NodeId | undefined; placement?: undefined }
);

/**
 * Build a `Node`. The only supported way to make one — the capability machines
 * are constructed here, so an object literal shaped like a `Node` will not
 * work.
 *
 * Creating a node does not add it to a store; pass the result to
 * `store.registerNode`.
 * @group Constructors
 */
export function createNode(input: CreateNodeInput): Node {
  if (input.parentId === undefined && (input as { placement?: unknown }).placement !== undefined) {
    throw new InvariantViolationError(
      'root-placement',
      `createNode: placement on ${input.id} requires a parentId`,
      { id: input.id },
    );
  }
  if (input.placement && 'pinned' in input.placement) {
    throw new InvariantViolationError(
      'pinned-reserved',
      `createNode cannot write 'pinned' directly on ${input.id}; register the node, then use setPinned`,
      { id: input.id },
    );
  }
  const node: Node = {
    id: input.id,
    lifecycle: createLifecycleMachine(),
  };
  if (input.kind !== undefined) node.kind = input.kind;
  if (input.parentId !== undefined) {
    node.membership = {
      parentId: input.parentId,
      placement: { ...input.placement },
      transit: createTransitMachine(),
    };
  }
  if (input.container) {
    node.container = {
      strategyId: input.container.strategyId,
      config: input.container.config,
      childOrder: [],
      allowsPinning: input.container.allowsPinning ?? true,
    };
    if (input.container.state !== undefined) node.container.state = input.container.state;
    if (input.container.autoUnsplit) node.container.autoUnsplit = true;
    if (input.container.autoPrune) node.container.autoPrune = true;
  }
  if (input.focus) node.focus = createFocusMachine();
  if (input.meta !== undefined) node.meta = { ...input.meta };
  if (input.hints !== undefined) node.hints = { ...input.hints };
  if (input.order !== undefined) node.order = input.order;
  if (input.lock !== undefined) {
    const resolved = resolveLock(node, input.lock);
    if (Object.keys(resolved).length > 0) node.lock = resolved;
  }
  return node;
}
