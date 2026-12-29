## Keyboard move acceptance uses an older drag context than navigation
- where: src/move.ts:123 (moveWorld)
- scenario: During a drag, a collapse policy expands an empty group for the active source. A headless host can supply the current drag through MoveAcceptance.activeDrag before the destination host has laid out for it. Source and target visibility use that current drag, but the prospective items sent to the destination's canAccept use the host's previous drag, so a strategy that accepts only when the group is expanded can reject the same move that the current layout would admit. The same discrepancy occurs after drag end if the host still holds the previous drag.
- evidence: read
- severity: medium
- fix: src/move.ts
- size: function
- cause: activeDrag is dropped before constructing MoveWorld.readCollapseDrag
- confidence: sure

## A delayed keyboard transfer can commit to a different parent at the same index
- where: src/move.ts:292 (applyMove)
- scenario: Resolve a transfer to a container with a land hook that routes arrivals into one of its empty child containers according to config. Have the plan settle at slot 0 in the first child, then change the routing config to choose the second empty child while leaving the navigation target in place. On apply, both landings compare equal as slot 0, so the pane moves into the second child even though the caller approved the first outcome.
- evidence: read
- severity: medium
- fix: src/move.ts, src/dnd/DragEngine/accept/check.ts
- size: design
- cause: trial and commit compare the settled index without the settled parent
- confidence: sure

## A controlled keyboard reorder can advertise a slot its owner never commits
- where: src/move.ts:220 (resolveMove)
- scenario: In a row [a, b, c], a host uses storeOrderCommit to put a in slot 1 regardless of the proposed order. Resolve a rightward move from a to c using a navigation policy. The trial settles at slot 1, but resolveMove only checks that the result exists and reports slot 2. applyMove repeats the same owner commit without checking the settled slot, so the actual order is [b, a, c] even after the host approved a plan showing [b, c, a].
- evidence: read
- severity: medium
- fix: src/move.ts
- size: function
- cause: sibling reorders discard the index from the trial and omit the commit-time slot check
- confidence: sure

## Flattening a wrapper config drops a live option shared by both strategies
- where: src/reconcile.ts:349 (scopedConfigPatch)
- scenario: A desktop wrapping a grid is declared as `{ inner: { tracks: { cols: [100, 100] } } }`. The host uses updateContainerConfig to set desktop `resizable: false` and grid `inner.resizable: true`, leaving the grid's seams enabled. The declaration then moves `tracks` to the flat form. The reconciler drops `inner`, and outerOwns discards the grid's live resizable setting. The grid now reads the desktop's false and loses its seams. Keeping `inner` would preserve both live values while applying the new declaration.
- evidence: read
- severity: medium
- fix: src/reconcile.ts
- size: function
- cause: flattening checks for deeper option bags but overlooks conflicting live values of shared keys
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

<!-- done: 4 findings, files read: 8 -->
