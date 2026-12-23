import type { CollapsePolicy } from '../collapse.js';
import { InvalidThrottlePolicyError } from '../errors.js';
import type { NavigationPolicy } from '../focus/resolve.js';
import type { SuccessorPolicy } from '../focus/successor.js';
import type { LayoutStrategy, StrategyRegistry } from '../layout-types.js';
import type { Clock } from './clock.js';

/** The FSM machines a node can carry; dwell is configured per machine. */
export const THROTTLE_MACHINES = ['lifecycle', 'transit', 'focus'] as const;
export type MachineName = (typeof THROTTLE_MACHINES)[number];

/**
 * How the store paces what it publishes to subscribers. Purely presentational:
 * truth is updated immediately either way, and only the published view — what
 * `getNode` and the React hooks see — is delayed.
 *
 * Copied and validated when the store is constructed. A bad field throws
 * `InvalidThrottlePolicyError` rather than degrading at runtime.
 */
export interface ThrottlePolicy {
  /**
   * Flush window in ms. Omit for microtask scheduling (the default). Must
   * be a finite number \>= 0 if provided. `0` is legal and meaningful — a
   * real zero-delay timer, distinct from omitting the field.
   */
  notifyMs?: number;
  /**
   * Per-machine minimum dwell in ms. Machines omitted are not gated. Each
   * configured value must be a finite number \>= 0.
   */
  dwell?: Partial<Record<MachineName, number>>;
  /**
   * Starvation cap. Defaults to 4x the largest configured dwell. Must be a
   * finite number \>= 0 if provided. `0` disables the cap (see
   * {@link Publisher.isEligible}) rather than forcing an immediate publish.
   */
  maxWaitMs?: number;
  /**
   * Start new publication groups while fewer than `batch` nodes have
   * published in the current `ms`-spaced wave. The final group can carry
   * the wave past that count to publish linked records together. `batch` must
   * be a finite integer \>= 1 — an explicit `0` (or any value below 1)
   * would silently starve every dwelling node forever, so it is rejected
   * at construction rather than papered over. `ms` must be a finite
   * number \>= 0.
   */
  stagger?: { batch: number; ms: number };
}

/**
 * Throws `InvalidThrottlePolicyError` for any field whose value would
 * silently misbehave rather than do something sensible. Called once, at
 * `Publisher` construction — a bad policy fails loudly up front instead of
 * quietly never publishing.
 */
export function validateThrottlePolicy(policy: ThrottlePolicy): void {
  const reject = (field: string, value: unknown, requirement: string): never => {
    throw new InvalidThrottlePolicyError(
      field,
      value,
      `ThrottlePolicy.${field} must be ${requirement} (got ${String(value)})`,
    );
  };

  if (policy.notifyMs !== undefined) {
    if (!Number.isFinite(policy.notifyMs) || policy.notifyMs < 0) {
      reject('notifyMs', policy.notifyMs, 'a finite number >= 0');
    }
  }

  if (policy.dwell) {
    for (const machine of THROTTLE_MACHINES) {
      const ms = policy.dwell[machine];
      if (ms === undefined) continue;
      if (!Number.isFinite(ms) || ms < 0) {
        reject(`dwell.${machine}`, ms, 'a finite number >= 0');
      }
    }
  }

  if (policy.maxWaitMs !== undefined) {
    if (!Number.isFinite(policy.maxWaitMs) || policy.maxWaitMs < 0) {
      reject('maxWaitMs', policy.maxWaitMs, 'a finite number >= 0');
    }
  }

  if (policy.stagger) {
    const { batch, ms } = policy.stagger;
    if (!Number.isFinite(batch) || !Number.isInteger(batch) || batch < 1) {
      reject('stagger.batch', batch, 'a finite integer >= 1');
    }
    if (!Number.isFinite(ms) || ms < 0) {
      reject('stagger.ms', ms, 'a finite number >= 0');
    }
  }
}

/** Constructor options for `Store`, covering publish pacing and the policies
 *  a consumer may replace. */
export interface StoreOptions {
  throttle?: ThrottlePolicy;
  clock?: Clock;
  /** Replaces the built-in focus-successor rule. See {@link SuccessorPolicy}. */
  successorPolicy?: SuccessorPolicy;
  /** Replaces the built-in navigation resolution. See {@link NavigationPolicy}. */
  navigationPolicy?: NavigationPolicy;
  /** Decides what an empty container collapses to. See {@link CollapsePolicy}. */
  collapsePolicy?: CollapsePolicy;
  /**
   * The strategies `container.strategyId` names wherever no mounted host
   * answers: before a host attaches (a store just restored from a snapshot,
   * a headless `stackNodes` or `splitInto`), after it detaches, and in code
   * that runs with no renderer at all. A mounted host's own registry still
   * wins for the container it draws. Give the same strategies a
   * `StrategyRegistryProvider` does, so both name one thing by each id.
   */
  strategies?:
    | StrategyRegistry
    | Readonly<Record<string, LayoutStrategy<unknown, string, unknown>>>;
}
