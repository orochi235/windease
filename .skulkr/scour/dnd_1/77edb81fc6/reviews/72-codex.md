## A store-writing order control can commit a layout that admission would reject
- where: src/dnd/DragEngine/commit/apply.ts:121 (applyDrop)
- scenario: Use the documented storeOrderCommit wrapper with an order callback that reverses the proposed order, as in DragController.controlled-order.test.ts. Give the destination an acceptPolicy that requires the dragged pane to be first. A drag to the first seam passes the policy on the proposed order, then the callback puts the pane last. The preview and committed tree both contain the order the policy would reject.
- evidence: read
- severity: medium
- size: function
- cause: admission runs before the store-writing order callback
- confidence: sure

## Tear commit asks the reject resolver at a different point from hit-testing
- where: src/dnd/DragEngine/commit/drop.ts:25 (commitDrop)
- scenario: A headless host uses childPoints to compensate for preview displacement and its floating target's intent resolver rejects points over a reserved part of its drawn region. When the compensated point is permitted but the raw release point falls in the resolver's reject region, the release sample and commit hit-test both permit the tear, then this extra resolver call refuses it. The resolver should receive the same target-relative screen point as both hit-tests.
- evidence: read
- severity: medium
- size: line
- cause: redundant intent read at the uncompensated cursor
- confidence: sure

## A tear landing hook can rewrite an unrelated controlled child order
- where: src/dnd/DragEngine/commit/apply.ts:69 (applyDrop)
- scenario: A desktop's land hook makes room for a torn tab by moving an existing desktop pane into a separate dock whose order is host-controlled. The stack and desktop are uncontrolled. An insert with that side effect is rolled back by the order guard, but a tear commits the dock's changed order without notifying its owner. The dock's next controlled render can undo that part of the drop.
- evidence: read
- severity: medium
- size: function
- cause: controlled-order validation is limited to inserts and cells
- confidence: sure

## A nested layout host can change drop capacity without invalidating hover admission
- where: src/dnd/DragEngine/accept/trial.ts:129 (trialFor)
- scenario: A destination contains a group with a mounted strategy that supplies limits. Its acceptPolicy checks the proposed children's minimum widths against a fixed width budget. Keep the pointer on the same insertion seam and remount the group's host with a registry that supplies a larger minimum, keeping the group record and destination host unchanged. The cached trial retains the old derived limits and still shows an accepted hover, but the same drop is now refused on release when the trial is rebuilt.
- evidence: read
- severity: medium
- fix: src/layout-node-adapter.ts
- size: function
- cause: trial validation omits hosts used to derive descendant limits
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

<!-- done: 4 findings, files read: 14 -->
