## Writing to a placement returned by the store bypasses locks, pin routing and notifications
- where: src/store/store.ts:340 (Store.getPlacement)
- scenario: Code assigns `store.getPlacement(id).size = { w: 240 }` on a resize-locked pane, using the mutable record the method returns. The next layout read sees the new size even though the store emitted no placement change and retained the same Node reference. Assigning `pinned` through the same record also changes the reported pin without reordering siblings. The getter should expose placement as read-only or detached data, leaving those writes to the store mutations.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: mutable placement alias
- confidence: sure

## A nested tick skips the active turn while advancing the rest to a newer time
- where: src/store/turn.ts:81 (tick)
- scenario: Start two 100 ms turns with linear easing and tick at 0. The first turn's easing callback invokes `tick(75)` when the outer call evaluates progress at 50 ms. After both calls return, the first turn is at 50% and the other at 75%. The latest sample should advance both turns, while still avoiding recursive entry into the easing callback.
- evidence: read
- severity: low
- fix:
- size: function
- cause: nested timestamp discarded for busy turn
- confidence: sure

## Destroying a new wrapper during the first move leaves the operation half committed
- where: src/store/wrap.ts:531 (moveIntoWrapper)
- scenario: Split two visible siblings with `edge: 'start'`. A synchronous `node.moved` listener for the first pane calls `store.getNodeTruth(wrapperId)?.lifecycle.send('destroy')`. The lifecycle machine permits this during the structural guard. The first pane stays parented to the destroyed wrapper, and the second move throws when it validates the destination. The wrap should prevent this invalidation during the two transfers or leave both panes in their original slots when it fails.
- evidence: read
- severity: medium
- fix: src/store/move/move-node.ts, src/store/lifecycle.ts
- size: design
- cause: destination can be destroyed between pane transfers
- confidence: sure

## Stacking refuses a destination that automatic unsplit would leave intact
- where: src/store/wrap.ts:601 (automaticUnsplitBlocked)
- scenario: An autoUnsplit stack has one child, an autoPrune group containing only the source pane. Destroy the stack's parent via its lifecycle machine while keeping its records registered, then call `stackNodes(source, group, opts)`. The stack guard refuses because it predicts that pruning the emptied group would dissolve the stack. Settlement explicitly suppresses unsplit into a destroyed parent, so the stack could keep the arriving pane. The same mismatch affects the wrap guard when it predicts dissolution into a destroyed parent.
- evidence: read
- severity: low
- fix:
- size: function
- cause: incomplete automatic unsplit preflight
- confidence: sure

## Files read

src/store/store.ts
src/store/turn.ts
src/store/wrap.ts

<!-- done: 4 findings, files read: 3 -->
