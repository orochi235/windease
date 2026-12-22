## A clock-driven publication can expose writes from a transaction that rolls back
- where: src/store/store.ts:116 (Store constructor), src/store/transaction.ts:237 (holdDelivery)
- scenario: Use the repository's FakeClock with throttle.notifyMs set to 10. Start with a published pane, commit a title change to queue publication, then enter transact, set that pane's title to a second value, call clock.advance(10), and throw. The pending wave reads the second title from the live truth map, clears the pending entry, and can notify subscribers before transact exits. The rollback restores the first title in truth while the published pane keeps the aborted title. The wave should wait until the transaction outcome is known.
- evidence: read
- severity: medium
- fix: src/throttle/publisher/flush.ts
- size: design
- cause: publisher timers read live truth during an open transaction
- confidence: sure

## Replacement checks an implicit floating position with the outgoing row's seeded state
- where: src/store/replace-slot.ts:168 (captureRow)
- scenario: Mount a custom floating strategy whose initialState seeds default positions from the row's item IDs, whose float hook identifies these positions as implicit, and whose place hook returns explicit coordinates. Leave the strategy state unpersisted. When a split replaces a pane, settledInput lays out the new row with the memoized initial state built for the old row. A strategy that falls back to the old slot's seed for an unknown ID can appear to preserve the position, causing restore to skip writing coordinates. The host seeds with the actual new row and the wrapper jumps. The comparison should use the same state the host will seed for the settled row.
- evidence: read
- severity: low
- size: function
- cause: settled layout reuses a pre-replacement state seed
- confidence: likely

## Pinning a destroyed child succeeds only when it stays in its current slot
- where: src/store/pins.ts:42 (setPinned)
- scenario: Register and show two children, then send the first child's registered lifecycle machine a destroy event without unregistering its record. Calling setPinned on that child with its current index or no index pins it, so the destroyed child can reserve a slot against subsequent reorders of its surviving sibling. Calling setPinned with the other index instead rejects the destroyed source via reorderInParent. Both paths should reject pinning a destroyed child.
- evidence: read
- severity: low
- size: function
- cause: destroyed-source validation runs only when relocating the pin
- confidence: sure

## Files read

src/store/pins.ts
src/store/reads.ts
src/store/replace-slot.ts
src/store/store.ts
src/store/transaction.ts

<!-- done: 3 findings, files read: 5 -->
