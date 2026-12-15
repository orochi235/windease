## Appending to a stack can throw after moving the pane and dissolving the stack
- where: src/store/wrap.ts:186 (stackNodes)
- scenario: A nested stack has autoUnsplit enabled and one child, an autoPrune group holding one pane. Temporarily lock the group against destruction. Call stackNodes(pane, group, ...) and have a node.moved listener clear the group's destroy lock when the pane enters the stack. Preflight passes while the group is locked. Move settlement now prunes the empty group and auto-unsplits the stack, lifting the pane into the grandparent. The final activeId write throws for the missing stack after both removals and the move have committed. The wrap needs to keep the destination alive through settlement or handle its disappearance without a post-mutation throw.
- evidence: read
- severity: medium
- fix: src/store/move/move-node.ts, src/store/move/settle.ts
- size: function
- cause: stack survival checked before move observers change coalescing eligibility
- confidence: sure

## Stacking a hidden pane can switch away from the visible active tab
- where: src/store/wrap.ts:186 (stackNodes)
- scenario: A stack has visible children A and B in that order with B active. Hide C in another container, then call stackNodes(C, B, ...). The move's arrival handler leaves B active because C is hidden. stackNodes then writes activeId C anyway, so layout filters out C and falls back to A. B should stay active while C remains hidden.
- evidence: read
- severity: medium
- size: line
- cause: unconditional selection bypasses the hidden-arrival check
- confidence: sure

## A nested tick can combine independent turn completions into one undo step
- where: src/store/turn.ts:127 (commitTurn)
- scenario: Start linear turns on two cards with durations of 100 ms and 150 ms and tick at 0. In the first card's node.hintsChanged listener, call tick(150), then drive the outer completion with tick(100). The second card completes inside the first card's open transaction, so the documented settled-turn history wiring receives one transaction end and undo reverts both cards together. Each completed turn should have its own undo step, as when the ticks come from the outer driver.
- evidence: read
- severity: low
- size: design
- cause: nested completion shares the in-flight turn transaction
- confidence: sure

## A throttled turn can report a frame after the card has been removed
- where: src/store/turn.ts:95 (publishTurnFrame)
- scenario: In a throttled store, flush a registered card, start a turn, and unregister the card from the throttle.pending listener for its first intermediate frame. markDirty calls that listener synchronously. After node.unregistered has fired and the turn has been dropped, publishTurnFrame still emits turn.frame for the removed card. A frame observer that looks up the card by the event id gets no node, or sees a replacement if the listener reused the id. The frame event should precede the pending callback or be suppressed when that callback supersedes the frame.
- evidence: read
- severity: low
- size: function
- cause: pending observers run before the frame event
- confidence: sure

## Files read

src/store/store.ts
src/store/turn.ts
src/store/wrap.ts

<!-- done: 4 findings, files read: 3 -->
