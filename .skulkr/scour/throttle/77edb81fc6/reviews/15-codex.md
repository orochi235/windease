## A publication listener loop strands committed changes after the loop stops
- where: src/throttle/publisher/flush.ts:171 (flush)
- scenario: With a notify timer and two published nodes, subscribe to `throttle.published` for A and update B's metadata there. If two `node.metaChanged` listeners answer each other as in `src/store/transaction.test.ts`, the scheduled publication hits the store's `event-loop` limit. The committed writes stand, but their calls to `schedule` returned while `s.flushing` was positive. The exception skips both subscriber notification for A and the next wake for the pending records, so the published view stays stale after the loop has ended unless another operation wakes it.
- evidence: read
- severity: medium
- size: function
- cause: next wake and notification depend on successful listener delivery
- confidence: sure

## The pending-event documentation disagrees on when the dwell gate is readable
- where: src/throttle/payloads.ts:61 (ThrottlePendingPayload)
- scenario: With lifecycle dwell set to 150 ms, hide a published pane and read `getPending(id)` in its `throttle.pending` handler. It already reports `dwellMs: 150` and the calculated `eligibleAt` when the listener runs, as the payload type says. The canonical Truth vs. published section says those values have not been set yet, so a handler following that guide misses the initial deadline.
- evidence: read
- severity: low
- fix: docs/concepts.md
- size: line
- cause: stale pending-event timing documentation
- confidence: sure

## Copying a throttle policy drops read-only settings implemented as prototype getters
- where: src/throttle/publisher/state.ts:113 (createPublisherState)
- scenario: Pass `new Settings()` as `StoreOptions.throttle`, where `class Settings implements ThrottlePolicy { get notifyMs() { return 32; } }`. This is a typechecked 32 ms policy with a side-effect-free getter. The copy loses `notifyMs` before validation, so a registration publishes on a microtask. A stagger settings object implemented with read-only prototype getters for `batch` and `ms` instead loses both required values and throws on construction.
- evidence: read
- severity: low
- size: function
- cause: spread copies enumerable own properties instead of reading the declared fields
- confidence: sure

## Files read

src/throttle/clock.ts
src/throttle/index.ts
src/throttle/payloads.ts
src/throttle/policy.ts
src/throttle/publisher/Publisher.ts
src/throttle/publisher/drain.ts
src/throttle/publisher/flush.ts
src/throttle/publisher/gate.ts
src/throttle/publisher/globals.ts
src/throttle/publisher/mark.ts
src/throttle/publisher/state.ts

<!-- done: 3 findings, files read: 11 -->
