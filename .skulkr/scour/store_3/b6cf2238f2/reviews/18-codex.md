## A move listener can dissolve the destination stack before activation
- where: src/store/wrap.ts:186 (stackNodes)
- scenario: A nested autoUnsplit stack holds one strip group, and that group holds one pane. Stack the pane onto the group. The group initially has autoPrune disabled, so the destination guard passes. A node.moved listener enables autoPrune on the now-empty group. Settlement prunes it, then auto-unsplits the destination stack and lifts the pane into the grandparent. The subsequent activeId write throws for the deleted stack, leaving the pane moved and both containers removed. The destination needs protection through settlement so the operation cannot throw after moving the pane.
- evidence: read
- severity: medium
- size: function
- cause: destination guard runs before callbacks that can change coalescence
- confidence: sure

## Stacking a hidden pane can switch an existing stack to an unrelated tab
- where: src/store/wrap.ts:186 (stackNodes)
- scenario: An existing stack has visible tabs A and B in that order, with B active. Stack a hidden pane H onto B using the public store API. The activeId write selects H, which layout excludes, so the stack falls back to A. An invisible arrival should leave B selected, as the ordinary showArrival path does for hidden children.
- evidence: read
- severity: medium
- size: line
- cause: unconditional activeId assignment bypasses the hidden-arrival check
- confidence: sure

## A turn frame can be emitted after the node has been unregistered
- where: src/store/turn.ts:95 (publishTurnFrame)
- scenario: On a throttled store, flush the card's registration and start a 100 ms turn. A throttle.pending listener unregisters the card when the first changed intermediate frame becomes pending. markDirty invokes that listener synchronously, then publishTurnFrame emits turn.frame for the deleted card. A frame listener reading getNodeTruth sees a missing card even though turn.frame reports an applied angle; the frame should be reported before the pending listener can supersede it.
- evidence: read
- severity: low
- size: function
- cause: dirty marking invokes observers before the frame event
- confidence: sure

## Files read

src/store/store.ts
src/store/turn.ts
src/store/wrap.ts

<!-- done: 3 findings, files read: 3 -->
