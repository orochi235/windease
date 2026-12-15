## The stagger policy promises a hard node limit that atomic waves exceed
- where: src/throttle/policy.ts:36 (ThrottlePolicy.stagger)
- scenario: With `stagger: { batch: 1, ms: 40 }`, publish an empty parent, then register a child under it. `stageRegistration` groups the two dirty records. The wave checks that it has used fewer than one slot and then publishes both records, exceeding the documented maximum. A bulk structural operation can make the overrun much larger. Atomic groups need an explicit exception in the policy contract or a budget defined in atomic units.
- evidence: read
- severity: medium
- fix: README.md, docs/superpowers/specs/2026-08-03-transition-throttling-design.md
- size: line
- cause: per-node limit applied only between atomic groups
- confidence: sure

## A hydrate callback can leave subscribers with a mismatched parent and child
- where: src/throttle/publisher/drain.ts:74 (reset)
- scenario: Hydrate a snapshot containing an unrelated root A, a parent P, and P's child C, with A drained first. In A's `throttle.published` handler, register a new root container Q and move C to Q. P and C already have episodes in the reset snapshot, while Q has a fresh episode outside it. Reset copies the new C and P records one at a time and notifies subscribers with C pointing at a Q that is absent from the published map. The normal flush commits linked records together. Reset should preserve the same structural invariant when listeners mutate truth.
- evidence: read
- severity: medium
- fix: src/throttle/publisher/flush.ts
- size: design
- cause: reset refreshes snapshot entries individually without their new structural dependencies
- confidence: sure

## An unrelated update can publish before its notify window closes
- where: src/throttle/publisher/flush.ts:37 (schedule)
- scenario: With `notifyMs: 32` and lifecycle dwell of 100 ms, hide A at t=0. The first notify check at t=32 arms a dwell wake for t=100. At t=99, change B's title. The earlier dwell timer is kept and at t=100 publishes B after only 1 ms, even though ordinary metadata writes are documented to ride the notify window and B's window closes at t=131.
- evidence: read
- severity: medium
- size: design
- cause: a dwell wake publishes every eligible entry regardless of its notify window
- confidence: sure

## Large structural waves repeatedly traverse every member of the same group
- where: src/throttle/publisher/flush.ts:115 (publishWave)
- scenario: Cascade-unregister a container with thousands of children in a throttled store. Every child deletion joins the same structural group. At flush time `linkedEntries` enumerates that shared group once per member, doing quadratic work on the main thread before publishing a deletion. Group construction also copies the growing set on each deletion. A large tree teardown can therefore stall the UI even with a small stagger budget.
- evidence: read
- severity: medium
- fix: src/throttle/publisher/globals.ts, src/throttle/publisher/mark.ts
- size: design
- cause: shared groups are copied on each union and scanned once per member
- confidence: sure

## A nested flush can deliver a pending event after the record has already published
- where: src/throttle/publisher/state.ts:113 (batchEpisodeEvents)
- scenario: Inside an A `throttle.published` handler, call `store.setMeta(B, { title: 'New' })` for a clean B, then `store.flushNow()`. B's pending edge queues while A's event is being delivered, but the nested flush immediately commits B and queues its published edge. When B's pending handler finally runs, `getPending(B)` is null and `getNode(B)` already has the new title. The event is documented to mark the start of observed withholding, and subscribers can even see B's new state before the pending edge arrives.
- evidence: read
- severity: medium
- fix: src/throttle/publisher/flush.ts, src/throttle/publisher/drain.ts
- size: design
- cause: nested record commits outrun the serialized episode callbacks
- confidence: sure

## A later sibling can publish while its new parent is still withheld
- where: src/throttle/publisher/Publisher.ts:80 (stageRegistration)
- scenario: With lifecycle unthrottled, focus dwell of 150 ms and `stagger: { batch: 1, ms: 40 }`, publish focused A. Register a new root P, register focusable B under P, focus B, then register C under P before the next wave. P and B share a registration group, which must wait for A's dwell to preserve the focus handoff. C skips joining because P already has a group, so the wave exposes C even though `getParent(C)` cannot resolve P. The later-sibling optimization needs to preserve the dependency on the parent's record becoming available.
- evidence: read
- severity: medium
- fix: src/throttle/publisher/flush.ts, src/throttle/publisher/globals.ts
- size: design
- cause: later registrations assume the parent's existing group will publish first
- confidence: sure

## An explicit flush can skip a record that was already pending at entry
- where: src/throttle/publisher/flush.ts:118 (publishWave)
- scenario: Set a container A's metadata and call `flushNow()` from its `node.metaChanged` listener, before the staged pending event is reported. In A's `throttle.pending` handler, register a child B under A. The full flush recomputes A's group, then skips it because B is missing from the original snapshot. A's metadata is still withheld when `flushNow()` returns despite A having been pending when the call started.
- evidence: read
- severity: medium
- size: function
- cause: a full drain rejects new dependencies of entries it is required to publish
- confidence: sure

## Pending payload documentation describes obsolete dirty marks and dwell timing
- where: src/throttle/payloads.ts:39 (PendingPublish.coalesced), src/throttle/payloads.ts:65 (ThrottlePendingPayload)
- scenario: On an already-published root with lifecycle dwell of 150 ms, call `showNode` once. The lifecycle observer replaces the record then stages one lifecycle-tagged dirty mark. Inside `throttle.pending`, `getPending(id)` already reports dwell of 150 ms and coalesced of 0. The comments promise multiple marks for this example and describe a gate that starts at zero and rises after emission.
- evidence: read
- severity: low
- fix: README.md, docs/concepts.md
- size: function
- cause: documentation predates staged tagged marks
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
src/throttle/publisher/mark.ts
src/throttle/publisher/state.ts

<!-- done: 8 findings, files read: 10 -->
