## A pending observer can make tick announce a frame for a removed node
- where: src/store/turn.ts:95 (publishTurnFrame)
- scenario: Start a turn on a throttled store, establish the first tick and flush pending registration. On the next tick, a throttle.pending listener unregisters the animated card. The unregister reports removal synchronously and cancels the turn, but publishTurnFrame resumes and emits turn.frame for the removed card. A frame event should precede a removal it triggers through observers or be suppressed once the card is gone.
- evidence: read
- severity: low
- fix:
- size: function
- cause: dirty marking calls observers before the frame event
- confidence: sure

## Wrapping can throw after registering a destroyed wrapper
- where: src/store/wrap.ts:229 (stackNodes)
- scenario: A node.registered listener that rejects a generated group by sending its public lifecycle machine a destroy event sees a newly registered wrapper. Direct destroy leaves the record registered. The next showNode throws illegal-transition, and the transaction leaves the destroyed wrapper in the parent's childOrder alongside both original panes. splitInto has the same registration/show sequence. The store should finish the replacement or leave the original children without a failed wrapper in their row.
- evidence: read
- severity: low
- fix: src/store/lifecycle.ts
- size: design
- cause: registration exposes a mounted wrapper before the mandatory show
- confidence: sure

## Stacking reactivates the incoming tab after a selection observer switches away
- where: src/store/wrap.ts:186 (stackNodes)
- scenario: Append a panel to an existing stack configured with show: 'dropped'. A listener selects an existing tab in response to the arriving panel becoming active, for example to keep a document with unsaved edits in view. moveNode has already run showArrival and written the incoming activeId. After the listener's subsequent selection, stackNodes unconditionally writes the same incoming activeId again, discarding that selection. The operation should activate the arriving tab once and preserve a later selection made in response to that activation.
- evidence: read
- severity: low
- fix:
- size: function
- cause: duplicate activeId writes around synchronous observers
- confidence: sure

## A split clears destination sizing written by an arrival observer
- where: src/store/wrap.ts:357 (splitInto)
- scenario: A host listens for node.moved into the new strip and sets the arriving editor's placement.size to { w: 240 } for its new horizontal split. splitInto waits until both node.moved events have run, then clears size and share on both panes. The new strip loses its 240px sizing along with any sizes carried from the old parent. The old size should be cleared before arrival observers write the new size.
- evidence: read
- severity: medium
- fix: src/store/move/move-node.ts
- size: function
- cause: old placement cleanup runs after destination arrival
- confidence: sure

## A wrap loses a target selection made during wrapper registration
- where: src/store/wrap.ts:429 (transferWrappedSelection)
- scenario: A strip initially zooms child A. While stackNodes wraps sibling B, a node.registered listener switches the strip's zoom to B. The live config targets B, but transferWrappedSelection still requires the pre-registration config to target B as well. B then moves inside the stack and the strip is left zoomed to an ID that is no longer a direct child. The wrapper should inherit the currently selected slot.
- evidence: read
- severity: low
- fix:
- size: function
- cause: selection transfer requires a stale config to agree with the live selection
- confidence: sure

## Strict split evaluates collapse in the panes' old parents
- where: src/store/wrap.ts:310 (splitPlan)
- scenario: An app collapses empty sidebar groups to 24px under its sidebar container and leaves them expanded elsewhere. Split an empty sidebar group with an 80px minimum onto a visible editor with an 80px minimum, using an available width of 300px. The strict check calls the policy while the group still belongs to the sidebar, sees a 24px placement and throws NoSpaceError. Under the new strip the policy would leave the group expanded, and both 80px floors fit.
- evidence: read
- severity: medium
- fix: src/split.ts, src/collapse.ts
- size: design
- cause: preflight projects departure but resolves collapse against old parentage
- confidence: sure

## Files read

src/store/store.ts
src/store/turn.ts
src/store/wrap.ts

<!-- done: 6 findings, files read: 3 -->
