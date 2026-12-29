## A store-backed order callback can commit a drop its destination policy would refuse
- where: src/dnd/DragEngine/commit/apply.ts:117 (applyDrop)
- scenario: Register a same-parent reorder with storeOrderCommit, like the Pixel grid preset, and a destination policy that refuses to reorder icons into a reserved cell. The speculative move clears the dragged icon's cell, so the policy defers. The order callback then assigns that icon a fixed cell and the preview and drop both use the callback's result without asking the policy about that cell. The policy should see the same final placement the preview draws and the drop commits.
- evidence: read
- severity: medium
- size: function
- cause: admission checks the proposed order before the store-backed callback writes the final result
- confidence: sure

## A host-backed order owner suppresses preview writes from the other store-backed owner
- where: src/dnd/DragEngine/commit/apply.ts:116 (applyDrop)
- scenario: Drag from a React container with host-owned child order into a grid using the Pixel preset's storeOrderCommit callback. Only the destination callback is safe to try. Because the source callback is host-backed, the trial skips both callbacks and previews the raw move. The release calls both owners, so the grid's saved-cell and reading-order updates can appear only after release. Trials should run the store-backed callback and skip the host-backed callback.
- evidence: read
- severity: medium
- size: function
- cause: trial eligibility is checked for both owners together
- confidence: sure

## A collapse check can keep a provisional refusal after its dependency accepts
- where: src/dnd/DragEngine/accept/verdicts.ts:46 (AcceptVerdicts.answer)
- scenario: Two trays contain empty children whose collapse policies read drag.accepts for the other tray. The first tray accepts regardless of collapse, while the second accepts only when its child expands in response to the first accepting. When the host first reads drag.accepts for the first tray, settling asks the second while the first is still being asked. The second records false from the recursion fallback without recording a dependency. The first then records true and clears the drop trials, but a later admission that asks about the second inside a trial still reads its kept false as current, leaving the child shut until a direct check or another invalidation refreshes the verdict.
- evidence: read
- severity: medium
- size: function
- cause: recursive fallback verdict is returned without tracking the answer it depends on
- confidence: sure

## Releasing inside a store transaction discards the collapse verdicts needed to admit the drop
- where: src/dnd/DragEngine/engine.ts:626 (DragEngine.drop)
- scenario: Hover an accepting destination whose policy requires a neighboring empty tray to expand for this drag. The tray's collapse policy opens it when drag.accepts(tray) is true, and the hover has already settled that answer. Call engine.drop() inside store.transact to group the drop with another edit. Release clears the kept answers and samples inside the open operation, where AcceptVerdicts is barred from filling missing answers. The tray reads as closed and the same policy refuses a drop that succeeds outside the transaction.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/accept/verdicts.ts
- size: design
- cause: release invalidation discards all fallbacks before an operation that cannot settle replacements
- confidence: sure

## Tear release can query its intent at a different point from the accepted hover
- where: src/dnd/DragEngine/commit/drop.ts:25 (commitDrop)
- scenario: A nested floating target is displaced by a live preview. Its parent supplies childPoints, and the floating target's resolver rejects points in a reserved strip. The mapped point used by candidateFor falls in the open area and arms the tear, but the raw release point falls in the strip. commitDrop calls the resolver on that raw point and refuses before stillUnderPointer can check the mapped point. The hit-tested point should govern the intent and the actual pointer should still govern the float coordinates.
- evidence: read
- severity: medium
- size: line
- cause: redundant intent check uses the placement cursor instead of the hit-test point
- confidence: likely

## A committed drop is reported as a cancellation after a listener loop
- where: src/dnd/DragEngine/commit/drop.ts:42 (commitDrop)
- scenario: An ordinary insert triggers node.moved and the application's listeners enter a placement update loop. The store commits the move before delivering the events, then throws event-loop when it breaks the loop. commitDrop converts that error to false, so Gesture reports that the armed action was declined even though the pane moved. Gesture already recognizes the store's committed-with-error case when the error reaches it.
- evidence: read
- severity: low
- size: line
- cause: catch converts a post-commit delivery error into a drop refusal
- confidence: sure

## Files read

src/dnd/DragController.ts
src/dnd/DragEngine/accept/check.ts
src/dnd/DragEngine/accept/intent.ts
src/dnd/DragEngine/accept/outcomes.ts
src/dnd/DragEngine/accept/site.ts
src/dnd/DragEngine/accept/trial.ts
src/dnd/DragEngine/accept/verdicts.ts
src/dnd/DragEngine/branch.ts
src/dnd/DragEngine/commit/apply.ts
src/dnd/DragEngine/commit/drop.ts
src/dnd/DragEngine/commit/plan.ts
src/dnd/DragEngine/commit/tear.ts
src/dnd/DragEngine/engine.ts
src/dnd/DragEngine/hover.ts

<!-- done: 6 findings, files read: 14 -->
