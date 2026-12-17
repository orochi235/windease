## A publication event loop can strand later dirty records without a timer
- where: src/throttle/publisher/flush.ts:240 (publishWave)
- scenario: With timer-based throttling, queue updates to two independent nodes. A throttle.published listener for the first node starts an accidental cycle of node.metaChanged listeners that synchronously write back to each other. The store stops the cycle with event-loop after the first published record has been installed. That exception exits the wave before notification or re-arming. The second record and the committed writes from the listeners stay pending indefinitely if the caller catches the error and makes no more writes. Stopping event delivery should still leave committed changes scheduled for publication.
- evidence: read
- severity: low
- fix: src/throttle/publisher/flush.ts
- size: function
- cause: re-arming only on successful event delivery
- confidence: sure

## The published focus can point into a hidden container
- where: src/throttle/publisher/globals.ts:34 (linkedEntries)
- scenario: Publish a visible container with a focused child, then hide the container with a 10 ms notify window and a 150 ms focus dwell. The container has no lifecycle dwell and its hide publishes at 10 ms, while the child's blur remains pending until 150 ms. During that interval getNode(parent) reports hidden and focusedId and useFocusedNode still point at its child. The ancestor visibility change and the related focus change need to publish together so the published tree has a usable focus owner.
- evidence: read
- severity: medium
- fix: src/throttle/publisher/globals.ts, src/store/lifecycle.ts
- size: design
- cause: focus grouping omits ancestor visibility changes
- confidence: sure

## A max-wait trace reports publication while a linked record is still dwelling
- where: src/throttle/publisher/gate.ts:84 (isEligible)
- scenario: Use notifyMs and maxWaitMs of 100 ms and focus dwell of 500 ms. With A focused, edit A's metadata at t=0 and transfer focus from A to B at t=50. At the t=100 notify wave A reaches its cap, but B cannot publish until t=150. The eligibility check logs a forced publish for A at t=100 even though neither record is installed and no throttle.published event fires. The trace should describe the actual publication.
- evidence: read
- severity: low
- fix: src/throttle/publisher/gate.ts
- size: function
- cause: publication trace emitted during member eligibility check
- confidence: sure

## A single cold-start wave repeatedly rebuilds the same parent's child order
- where: src/throttle/publisher/flush.ts:14 (projectPublishedOrder)
- scenario: Register a container's children in a burst with a throttle notify window and no stagger. Once the first registration group publishes the parent, each remaining child publishes independently and triggers a filter over the parent's full intended order, then another pass over the published children. A flat container with thousands of children makes one synchronous flush perform quadratic work and allocate a new order for every child, delaying the final subscriber notification. Publication should avoid rescanning all siblings for each child added to an unchanged intended order.
- evidence: read
- severity: low
- fix: src/throttle/publisher/flush.ts
- size: design
- cause: full sibling projection per child publication
- confidence: sure

## A root registration burst rebuilds the root list for each record
- where: src/throttle/publisher/globals.ts:87 (publishGlobals)
- scenario: Register many independent roots synchronously with a shared notify window and no stagger. Each root publishes in its own group, and globalsDirty stays set until the last root catches up. Each group filters the entire truth root list and builds another root array. Bulk registration therefore does quadratic work even with no listeners on throttle.published, blocking the event loop before subscribers can render the wave. Updating root membership should avoid a full truth scan per independent record.
- evidence: read
- severity: low
- fix: src/throttle/publisher/globals.ts, src/throttle/publisher/flush.ts
- size: design
- cause: full global projection per root publication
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

<!-- done: 5 findings, files read: 11 -->
