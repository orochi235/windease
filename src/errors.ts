import type { LockAxis } from './lock.js';
import type { NodeId } from './node.js';

/** @internal Enforce the contract at call sites with void callbacks. */
export function runSynchronous<T>(operation: string, callback: () => T): T {
  const result = callback();
  if (
    result !== null &&
    (typeof result === 'object' || typeof result === 'function') &&
    'then' in result &&
    typeof result.then === 'function'
  ) {
    // The callback already ran and can still reject after the synchronous error.
    void Promise.resolve(result).catch(() => {});
    throw new InvariantViolationError(
      'async-store-callback',
      `${operation} requires a synchronous callback; await outside the operation`,
      { operation },
    );
  }
  return result;
}

/**
 * Machine-readable discriminant on every `WindeaseError`. Branch on this
 * rather than on `instanceof` or `message`, both of which survive bundling
 * less reliably.
 *
 * The union stays open (`string & {}`) because `InvariantViolationError`
 * carries a caller-supplied code, so an exhaustive `switch` still needs a
 * default arm.
 */
export type WindeaseErrorCode =
  // codes (still used by existing store/window/zone)
  | 'UNKNOWN_WINDOW'
  | 'UNKNOWN_ZONE'
  | 'ILLEGAL_TRANSITION'
  | 'DUPLICATE_ZONE'
  | 'DUPLICATE_WINDOW'
  | 'ZONE_NOT_EMPTY'
  | 'UNKNOWN_STRATEGY'
  | 'WRONG_ITEM_COUNT'
  | 'UNKNOWN_AFFORDANCE_KIND'
  | 'NO_INITIAL_STATE'
  // codes (unified node model)
  | 'unknown-node'
  | 'duplicate-id'
  | 'kind-shape-mismatch'
  | 'capability-missing'
  | 'cycle-detected'
  | 'strategy-rejected'
  | 'locked'
  | 'pin-index-out-of-range'
  | 'no-space'
  // codes (throttling)
  | 'invalid-throttle-policy'
  // codes (history)
  | 'invalid-history-capacity'
  // Free-form code surface for InvariantViolationError.
  | (string & {});

/**
 * Base class for every error the library throws, carrying a `code` for
 * programmatic handling. Catch this to catch all of them.
 * @group Errors
 */
export class WindeaseError extends Error {
  readonly code: WindeaseErrorCode;
  constructor(code: WindeaseErrorCode, message: string) {
    super(message);
    this.name = 'WindeaseError';
    this.code = code;
  }
}

const committedWrite = new WeakSet<WindeaseError>();
const rolledBack = new WeakSet<WindeaseError>();

const isEventLoop = (error: unknown): error is WindeaseError =>
  error instanceof WindeaseError && error.code === 'event-loop';

/** @internal Record an event loop reported after committing a store write. */
export function noteCommittedWrite(error: unknown): void {
  if (isEventLoop(error)) committedWrite.add(error);
}

/** @internal Record that a store took back its writes because `error` was thrown through it. */
export function noteRolledBack(error: unknown): void {
  if (isEventLoop(error)) rolledBack.add(error);
}

/** @internal Whether an operation that threw `error` still changed the store: listeners looped
 *  while hearing of a change that had already committed, and nothing around it was undone. */
export function changeStands(error: unknown): boolean {
  return isEventLoop(error) && committedWrite.has(error) && !rolledBack.has(error);
}

/**
 * An operation named an id the store doesn't hold — commonly a node already
 * destroyed, or an id from a snapshot that wasn't hydrated.
 * @group Errors
 */
export class NodeNotFoundError extends WindeaseError {
  readonly id: NodeId;
  constructor(id: NodeId) {
    super('unknown-node', `Unknown node: ${id}`);
    this.name = 'NodeNotFoundError';
    this.id = id;
  }
}

/**
 * A node ID was repeated during registration or grafting, or appeared more
 * than once in an incoming snapshot.
 * @group Errors
 */
export class DuplicateNodeError extends WindeaseError {
  readonly id: NodeId;
  constructor(id: NodeId) {
    super('duplicate-id', `Duplicate node id: ${id}`);
    this.name = 'DuplicateNodeError';
    this.id = id;
  }
}

/**
 * The operation needs a capability the node doesn't carry, such as reparenting
 * a node without membership or focusing a node without a focus capability.
 * Use `createNode` to choose initial capabilities or `store.ensureContainer`
 * to add a container to an existing node. Registering a child under a
 * non-container raises `InvariantViolationError` with code `parent-not-container`.
 * @group Errors
 */
export class CapabilityMissingError extends WindeaseError {
  readonly id: NodeId;
  readonly capability: 'container' | 'membership' | 'focus';
  readonly operation: string;
  constructor(id: NodeId, capability: 'container' | 'membership' | 'focus', operation: string) {
    super(
      'capability-missing',
      `Operation ${operation} requires ${capability} capability on ${id}`,
    );
    this.name = 'CapabilityMissingError';
    this.id = id;
    this.capability = capability;
    this.operation = operation;
  }
}

/**
 * A move would have made a node its own ancestor. Thrown before anything is
 * mutated, so the tree is untouched.
 * @group Errors
 */
export class CycleError extends WindeaseError {
  readonly nodeId: NodeId;
  readonly attemptedParentId: NodeId;
  constructor(nodeId: NodeId, attemptedParentId: NodeId) {
    super('cycle-detected', `Cannot move ${nodeId} under ${attemptedParentId}: cycle`);
    this.name = 'CycleError';
    this.nodeId = nodeId;
    this.attemptedParentId = attemptedParentId;
  }
}

/**
 * An error type available to hosts that choose to throw on a strategy
 * rejection. Windease reports an ordinary `canAccept` refusal as a rejected
 * drop.
 * @group Errors
 */
export class StrategyRejectionError extends WindeaseError {
  readonly parentId: NodeId;
  readonly reason: string | undefined;
  constructor(parentId: NodeId, reason?: string) {
    super('strategy-rejected', `Container ${parentId} rejected: ${reason ?? 'no reason given'}`);
    this.name = 'StrategyRejectionError';
    this.parentId = parentId;
    this.reason = reason;
  }
}

/**
 * A `node.lock` axis forbade the operation. `axis` names which one, so a host
 * can tell a destroy-locked node from an arrange-locked one when deciding what
 * to tell the user.
 * @group Errors
 */
export class LockedError extends WindeaseError {
  readonly id: NodeId;
  readonly axis: LockAxis;
  readonly operation: string;
  constructor(id: NodeId, axis: LockAxis, operation: string) {
    super('locked', `Operation ${operation} on ${id} is blocked by lock.${axis}`);
    this.name = 'LockedError';
    this.id = id;
    this.axis = axis;
    this.operation = operation;
  }
}

/**
 * A pin named an index outside the parent's current child count.
 * @group Errors
 */
export class PinIndexError extends WindeaseError {
  readonly id: NodeId;
  readonly requested: number;
  readonly length: number;
  constructor(id: NodeId, requested: number, length: number) {
    super(
      'pin-index-out-of-range',
      `Cannot pin ${id} to index ${requested}: parent has ${length} children`,
    );
    this.name = 'PinIndexError';
    this.id = id;
    this.requested = requested;
    this.length = length;
  }
}

/**
 * A strict split would leave its panes below their floors, as tmux refuses
 * with "no space for new pane". Thrown before anything is mutated.
 * @group Errors
 */
export class NoSpaceError extends WindeaseError {
  readonly id: NodeId;
  readonly axis: 'x' | 'y';
  /** Geometry failures report pixels. Capacity failures report pane counts. */
  readonly unit: 'px' | 'panes';
  /** Required space on the axis, in the reported unit. */
  readonly needed: number;
  /** Available space, in the reported unit. */
  readonly available: number;
  constructor(
    id: NodeId,
    operation: string,
    axis: 'x' | 'y',
    needed: number,
    available: number,
    unit: 'px' | 'panes' = 'px',
  ) {
    const detail =
      unit === 'px'
        ? `needs ${needed}px on ${axis}, has ${available}px`
        : `needs room for ${needed} panes, has ${available} slots`;
    super('no-space', `No space for new pane: ${operation} of ${id} ${detail}`);
    this.name = 'NoSpaceError';
    this.unit = unit;
    this.id = id;
    this.axis = axis;
    this.needed = needed;
    this.available = available;
  }
}

/**
 * A `ThrottlePolicy` field was outside its accepted range or the wrong type.
 * Thrown when the store is constructed, not on the first publish.
 * @group Errors
 */
export class InvalidThrottlePolicyError extends WindeaseError {
  readonly field: string;
  readonly value: unknown;
  constructor(field: string, value: unknown, message: string) {
    super('invalid-throttle-policy', message);
    this.name = 'InvalidThrottlePolicyError';
    this.field = field;
    this.value = value;
  }
}

/**
 * Input or node state would violate an invariant the store enforces. The
 * `code` identifies the failed constraint and `context` carries the related
 * state, such as a node ID for a rejected reserved placement key.
 * @group Errors
 */
export class InvariantViolationError extends WindeaseError {
  readonly context: Record<string, unknown>;
  constructor(code: string, message: string, context: Record<string, unknown>) {
    super(code, message);
    this.name = 'InvariantViolationError';
    this.context = context;
  }
}
