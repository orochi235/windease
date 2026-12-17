## Hydration can publish a move before the new parent exists in the published tree
- where: src/throttle/publisher/drain.ts:71 (reset)
- scenario: With a notify window, hydrate an existing store while two nodes have pending episodes and both IDs survive hydration. In the first node's `throttle.published` listener, register a new root container and move the second pending node into it. The move joins the second node and new container into one structural group. Reset drains the second node's original episode but filters the new container out because it is absent from both the reset snapshot and the published map. Subscribers can then see the moved child with a parent ID that `getNode` cannot resolve until the next wave. The move should publish with both ends together.
- evidence: read
- severity: medium
- fix: src/throttle/publisher/globals.ts
- size: function
- cause: reset filters members out of an atomic publication group
- confidence: sure

## A reentrant move can let queued overflow skip its stagger interval
- where: src/throttle/publisher/flush.ts:278 (scheduleNextWave)
- scenario: Set `notifyMs: 10` and `stagger: { batch: 1, ms: 40 }`. Start with a published root, two containers, and a pane. In a single window, edit the root and then the pane. When the root publishes at 10 ms, move the still-pending pane into the other container from the root's `throttle.published` listener. The move joins both newly dirty containers to the pane's existing overflow episode. The next-wave check drops the stagger delay because those containers were missing from the wave snapshot and their notify deadline is 20 ms. The whole group publishes at 20 ms, although the pending pane had already been carried over by a full batch and the next stagger wave is due at 50 ms.
- evidence: read
- severity: medium
- fix: src/throttle/publisher/mark.ts
- size: function
- cause: overflow eligibility is recomputed after callbacks mutate group membership
- confidence: sure

## A parent edit can create a second subscriber notification for the same ready wave
- where: src/throttle/publisher/flush.ts:154 (publishWave)
- scenario: With `notifyMs: 10` and `stagger: { batch: 3, ms: 40 }`, flush a root, then register three children in one burst. The first wave publishes the parent and two children. Edit the parent's metadata before the second wave. At 50 ms both episodes are ready and fit in the batch, but the older child's entry is skipped because the parent is still dirty at the time it is visited. Publishing the parent does not revisit the child. Subscribers first see the parent edit without the child, then get an extra zero-delay timer and notification for the child. Both updates fit in the same ready wave.
- evidence: read
- severity: low
- fix: src/throttle/publisher/globals.ts
- size: function
- cause: one-pass traversal skips dependencies that settle later in the wave
- confidence: sure

## Re-registering a root moves its old published record before its replacement publishes
- where: src/throttle/publisher/globals.ts:82 (publishGlobals)
- scenario: Publish roots A and B in that order. With a stagger batch of one, dirty B, then unregister and re-register A at a later time before the first flush. The first wave publishes B and leaves the old A record in place. The published root list already becomes [B, A] because the truth list names the new A and the check accepts the old record with the same ID. The root's old position should stay until the replacement publishes.
- evidence: read
- severity: low
- fix: src/throttle/publisher/state.ts, src/throttle/publisher/flush.ts
- size: function
- cause: root ordering matches unpublished replacements by ID alone
- confidence: sure

## Unthrottled mutations still consult the throttle clock
- where: src/throttle/publisher/flush.ts:85 (schedule)
- scenario: Use `new Store({ clock })` without a throttle policy, for example a test fixture that toggles throttling while retaining the same instrumented clock. Registering a node or editing its metadata calls `clock.now()` on every scheduling attempt, and arming the microtask calls it again. The documented passthrough path uses a plain coalesced microtask and incurs no throttle bookkeeping. The system clock reads and the injected clock calls are unnecessary for this path.
- evidence: read
- severity: low
- fix: src/throttle/publisher/state.ts
- size: function
- cause: passthrough shares timestamped scheduling with throttled mode
- confidence: sure

## Unrelated keys in a shared dwell configuration change the starvation cap
- where: src/throttle/publisher/state.ts:112 (createPublisherState)
- scenario: A host keeps a shared configuration such as `const dwell = { lifecycle: 100, tooltip: 1500 }` and passes `{ dwell }` to the store. The variable typechecks structurally. The publisher never uses `tooltip` to gate a machine, but its default starvation cap becomes 6000 ms instead of 400 ms. Repeated lifecycle changes can therefore withhold the node well past the cap implied by its only configured machine.
- evidence: read
- severity: low
- fix: src/throttle/policy.ts
- size: function
- cause: cap calculation counts keys that cannot gate machines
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

<!-- done: 6 findings, files read: 11 -->
