## The lock table tells hosts that a leaf cannot lock container creation
- where: src/store/container.ts:129 (ensureContainer)
- scenario: A host follows the arrange row in docs/concepts.md, which lists container as a prerequisite. It gives a leaf lock: true to protect its existing capabilities, then calls ensureContainer. The leaf already has lock.arrange and the call throws LockedError. The lock table should tell hosts that arrange applies to leaves and gates adding a container.
- evidence: read
- severity: low
- fix: docs/concepts.md
- size: line
- cause: stale arrange capability documentation
- confidence: sure

## Disabling pinning can publish a cleared pin while the parent still shows pinning enabled and other children retain pins
- where: src/store/container.ts:221 (setAllowsPinning)
- scenario: Flush a throttled container holding two pinned children. A throttle.pending listener calls flushNow when the first child becomes dirty during setAllowsPinning(false). The flush publishes only that child and calls subscribers before the parent and the second child are marked or joined. A subscriber sees a partial policy change that should publish together.
- evidence: read
- severity: medium
- fix: src/throttle/publisher/Publisher.ts
- size: function
- cause: synchronous pending events before structural records are grouped
- confidence: sure

## A flush from a focus transition listener leaves the previous focus published
- where: src/store/focus/focus.ts:166 (observeFocus)
- scenario: Flush a throttled store with a visible, blurred root pane. Add a node.transitioned listener that calls flushNow when that pane gains focus. The event fires before the pane is marked dirty and the publisher declines to update focusedId until the pane publishes. flushNow returns with focusedId still null and the pane still blurred. A flush from the transition event should include the transition it reports.
- evidence: read
- severity: medium
- fix: src/throttle/publisher/Publisher.ts
- size: function
- cause: focus event delivered before its record is queued for publication
- confidence: sure

## Focus succession can report a departing pane as its own successor
- where: src/store/focus/succession.ts:46 (succeedFocus)
- scenario: Focus A alongside visible B. A focus-blur listener restores A as part of its normal focus-restoration behavior. Unregister A. The listener runs during succession, the non-null focus index suppresses the choice of B, and focus.successor reports A to A. The cascade then removes A and leaves focus empty. The succession step should only preserve a redirected focus that survives the departure.
- evidence: read
- severity: medium
- fix: src/store/lifecycle.ts
- size: function
- cause: reentrant focus inside the departing subtree treated as a valid redirect
- confidence: sure

## A raw destroy leaves a throttled pane published as visible after flushNow
- where: src/store/lifecycle.ts:84 (registerSnapshotNode)
- scenario: Show and flush a pane under a throttle, call its published lifecycle machine's send('destroy'), and call flushNow. Truth reaches the terminal destroyed state, but the subscriber discards the transition as if unregisterNode were in progress. The published pane remains visible indefinitely without another mutation. Raw and store-driven destruction need distinct handling so a raw machine transition reaches the published view.
- evidence: read
- severity: medium
- size: function
- cause: destroyed transitions always attributed to unregister
- confidence: sure

## Serializing from a claiming transition produces a snapshot that cannot be hydrated
- where: src/store/move/move-node.ts:105 (moveOne), src/store/move/move-nodes.ts:130 (moveNodes)
- scenario: Subscribe to node.transitioned and save serialize(store) when a pane moves into claiming between two roots. The source has already removed the pane from childOrder, while the pane's membership still names that source. The full snapshot preserves both halves and deserialize rejects it. A snapshot taken from a transit observer should represent a consistent committed parent, as the transit guide describes.
- evidence: read
- severity: medium
- fix: src/snapshot/serialize.ts
- size: design
- cause: transit callbacks exposed between the two parent-link edits
- confidence: sure

## Serializing from a destroy transition produces dangling IDs
- where: src/store/lifecycle.ts:251 (detachAndRemove)
- scenario: In a node.transitioned listener, save serialize(store) when a child reaches destroyed. Serialization excludes the child as intended, but the parent still lists it because detachAndRemove emits before unlinking. Loading that snapshot fails validation. The destroyed notification should expose a serializable tree without the child or its old order entry.
- evidence: read
- severity: medium
- fix: src/snapshot/serialize.ts
- size: function
- cause: destroyed notification emitted before unlink
- confidence: sure

## A batch move ignores the source order set by a transaction-begin listener
- where: src/store/move/move-nodes.ts:81 (moveNodes)
- scenario: With source order [A, B, C], call moveNodes([A, B], target). A transaction.begin listener sorts the source to [B, A, C] using setChildOrder, which is allowed during the callback. The children land as [A, B] and node.moved reports their indices from before the sort. The run and departure indices should use the source order from which the children actually leave.
- evidence: read
- severity: medium
- size: function
- cause: source order and indices captured before transaction observers
- confidence: sure

## A nested reorder during setChildOrder can leave two pins on one slot
- where: src/store/move/reorder.ts:135 (setChildOrder)
- scenario: Start with [A, B, C, D], with A pinned at 0 and B pinned at 1. Call setChildOrder with [B, A, C, D]. When node.pinnedChanged announces B's move to 0, a listener calls reorderInParent(D, 2). The nested reorder replaces the order and updates only its own pin if any. The outer clamp sees the replaced order and stops, leaving both A and B pinned at 0. The order change should settle every affected pin before listeners can reorder again.
- evidence: read
- severity: medium
- fix: src/store/move/settle.ts, src/store/pins.ts
- size: function
- cause: pin notifications emitted during a multi-pin update
- confidence: sure

## Staggered publication can show a reordered pane with its old pin index
- where: src/store/move/reorder.ts:63 (reorderInParent)
- scenario: Flush [A, B] with A pinned at 0 in a throttled store using stagger.batch of 1. Reorder A to 1. The parent order and A's replacement pin are marked independently. The parent was registered first and publishes first, so one wave exposes [B, A] with A still pinned at 0. Publish the order and its updated pin together.
- evidence: read
- severity: medium
- size: function
- cause: pin and parent dirty entries left ungrouped
- confidence: sure

## A pending listener can remove a newly promoted container before its added event
- where: src/store/container.ts:140 (ensureContainer)
- scenario: Flush a throttled store with a leaf. A throttle.pending listener removes the empty container as soon as it sees the leaf promoted. ensureContainer marks dirty and calls that listener before emitting container.added. An observer sees container.removed then container.added for the same strategy, with the final node still a leaf. Order or validate the capability notifications so an added event cannot report an already removed capability.
- evidence: read
- severity: low
- size: function
- cause: capability event emitted after a reentrant pending callback
- confidence: sure

## Registering a child can emit the parent's published event before its pending event
- where: src/store/lifecycle.ts:108 (registerSnapshotNode)
- scenario: Flush a throttled store containing a clean parent. Maintain a set by adding IDs on throttle.pending and removing them on throttle.published, as documented. When the new child's pending event arrives, that listener calls flushNow. markRegistration has already queued both child and parent dirty records, so the flush publishes both. markRegistration then emits the deferred parent pending event after its only published event has passed. The parent remains in the set even though getPending(parent) is null.
- evidence: read
- severity: medium
- fix: src/throttle/publisher/Publisher.ts
- size: function
- cause: deferred pending events dispatched after a reentrant drain
- confidence: sure

## Files read

src/store/container.ts
src/store/core.ts
src/store/events.ts
src/store/focus/focus.ts
src/store/focus/succession.ts
src/store/index.ts
src/store/lifecycle.ts
src/store/move/move-node.ts
src/store/move/move-nodes.ts
src/store/move/reorder.ts

<!-- done: 12 findings, files read: 10 -->
