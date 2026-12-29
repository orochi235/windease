## A keyboard transfer can land in a different parent at the same index
- where: src/move.ts:292 (applyMove)
- scenario: Resolve a transfer to slot 0 of a strip, then let its mounted strategy's land hook redirect the pane to slot 0 of another accepting strip. The slot-only comparison passes and commits the transfer to the other strip. The saved plan names a parent as well as a slot, so the change in destination should invalidate it. The redirect pattern is exercised in src/dnd/DragEngine.intent.test.ts, and src/move.test.ts exercises the corresponding stale-index refusal.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/accept/check.ts
- size: function
- cause: the settled outcome is compared by index alone
- confidence: sure

## A store-backed order control can make a keyboard reorder plan advertise the wrong slot
- where: src/move.ts:217 (resolveMove)
- scenario: In a row [a, b, c], navigate right from a to b, with a storeOrderCommit callback that writes [b, c, a] when a moves. The trial runs the callback and returns slot 2, but resolveMove discards that slot and returns slot 1 with b as its occupant. applyMove then calls transfer without a settlement check and commits slot 2. The plan should reflect the controlled outcome and refuse a later change to that outcome, as a transfer plan does.
- evidence: read
- severity: medium
- size: function
- cause: the reorder branch only uses the trial result as a boolean
- confidence: sure

## Keyboard move admission can use stale collapse inputs during a drag
- where: src/move.ts:123 (moveWorld)
- scenario: Start a drag that expands an empty tray through collapsePolicy, then resolve a keyboard transfer before the destination host rerenders. GeometrySource.activeDrag can already tell navigation the tray is open, as in src/move.test.ts. A destination canAccept or acceptPolicy that checks the tray's LayoutItem.collapse instead receives the previous host layout's drag because moveWorld never supplies readCollapseDrag. The same stale inputs can be used after the drag ends, overriding the live answer the move's visibility checks used.
- evidence: read
- severity: medium
- size: function
- cause: the live drag reader is dropped when constructing the admission world
- confidence: sure

## Files read

src/move.ts
src/node.ts
src/paint-rank.ts
src/pinning.ts
src/pixel-ratio.ts
src/policies.ts
src/preview-outcome.ts
src/reconcile.ts

<!-- done: 3 findings, files read: 8 -->
