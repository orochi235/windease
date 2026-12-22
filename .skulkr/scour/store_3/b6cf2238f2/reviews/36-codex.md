## A replacement loses its floating position when the strategy also renames state
- where: src/store/replace-slot.ts:85 (captureSlot.transfer)
- scenario: Mount a custom desktop-like strategy with implicit positions based on item order and an independent selected-child ID in strategy state. Its renameChild changes the selected ID, while its float hook writes explicit coordinates. Stack two windows in the same parent, with the source before the selected target. Removing the source shifts the replacement's implicit position. The rename succeeds, but the presence of renamed state suppresses the floating-position transfer, so the replacement jumps instead of inheriting the target's position.
- evidence: read
- severity: medium
- fix: src/tear.ts
- size: design
- cause: any state rename is treated as proof that the floating position was transferred
- confidence: sure

## A synchronous publication callback can restart an event loop outside the response limit
- where: src/store/transaction.ts:260 (holdDelivery)
- scenario: In an unthrottled store, a node.metaChanged listener calls flushNow so observers see edits immediately. A publication subscriber mirrors two panels' metadata by copying A to B when A differs from B, while a separate metaChanged listener on B writes a newly normalized value back to A. If normalization changes the value on each round, the cycle crosses the subscriber boundary. Each deferred notification runs after c.delivery is cleared, so the subscriber's write starts a fresh delivery with a zero response count. The synchronous call stack grows until it overflows instead of stopping with the documented event-loop error.
- evidence: read
- severity: medium
- fix: src/store/store.ts
- size: design
- cause: synchronous subscriber responses start with a fresh delivery budget
- confidence: sure

## Files read

src/store/pins.ts
src/store/reads.ts
src/store/replace-slot.ts
src/store/store.ts
src/store/transaction.ts

<!-- done: 2 findings, files read: 5 -->
