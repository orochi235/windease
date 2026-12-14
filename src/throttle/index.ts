/**
 * Opt-in transition throttling. See
 * `docs/superpowers/specs/2026-08-03-transition-throttling-design.md`.
 *
 * Nothing here runs unless the consumer passes a `throttle` policy to the
 * `Store` constructor; the un-throttled path stays identity-equal to truth.
 */

export { type Clock, systemClock, type TimerHandle } from './clock.js';
export type {
  PendingPublish,
  ThrottlePendingPayload,
  ThrottlePublishedPayload,
} from './payloads.js';
export type { MachineName, StoreOptions, ThrottlePolicy } from './policy.js';
export { Publisher } from './publisher/Publisher.js';
export type { PublisherDeps } from './publisher/state.js';
