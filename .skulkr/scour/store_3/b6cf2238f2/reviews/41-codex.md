## Pinning a destroyed child succeeds when it stays in its current slot
- where: src/store/pins.ts:42 (setPinned)
- scenario: Register two children, call the first child's lifecycle.send('destroy') directly as in src/store.rehome.test.ts, then call setPinned(id) before unregistering it. This pins the destroyed child and routes later inserts around its slot. Asking setPinned(id, 1) rejects the same child with move-source-unavailable. Both pin paths should reject a destroyed child.
- evidence: read
- severity: low
- fix: —
- size: line
- cause: source validation only runs through reorderInParent
- confidence: sure

## Slot replacement checks an implicit float against the old row's seeded state
- where: src/store/replace-slot.ts:168 (captureRow)
- scenario: Attach a custom float strategy that seeds implicit positions from the current item IDs and has a different fallback for absent IDs. Leave its state unpersisted and wrap an implicitly positioned child. The replacement check can see the old coordinate through the missing-ID fallback and skip writing it, while the host seeds the new ID and draws it at a different coordinate. The check should lay out the settled row with the state the host will use.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: settled layout reuses the pre-replacement state seed
- confidence: sure

## Renaming unrelated strategy state suppresses implicit float position transfer
- where: src/store/replace-slot.ts:85 (captureSlot)
- scenario: A custom floating strategy stores per-child UI state and uses implicit cascade coordinates for placement. It implements renameChild to rename the UI state and float.place to preserve a window's absolute position. Stack a window onto another window in the same parent so removing the source changes the destination's cascade position. The rename returns new UI state, which suppresses float.place, and the wrapper jumps despite replacing the destination's slot. Both aspects of the slot need to transfer.
- evidence: read
- severity: medium
- fix: src/tear.ts, src/layout-types.ts, src/layout/floating.ts
- size: design
- cause: any renamed state is treated as proof that position transferred
- confidence: sure

## A deferred flush can restart an event feedback loop outside the response limit
- where: src/store/transaction.ts:262 (holdDelivery)
- scenario: On an unthrottled store, a store subscriber updates a node's meta from an external binding, while a node.metaChanged listener calls flushNow to make the update immediately observable. If the binding keeps producing a changed value in response to the flush, each notification invokes the subscriber recursively after c.delivery has been cleared. The next meta event starts at response zero, so the stack grows until it overflows instead of stopping with event-loop.
- evidence: read
- severity: medium
- fix: src/store/store.ts, src/throttle/publisher/flush.ts
- size: design
- cause: deferred subscriber callbacks lose the causal delivery session
- confidence: sure

## Files read

src/store/pins.ts
src/store/reads.ts
src/store/replace-slot.ts
src/store/store.ts
src/store/transaction.ts

<!-- done: 4 findings, files read: 5 -->
