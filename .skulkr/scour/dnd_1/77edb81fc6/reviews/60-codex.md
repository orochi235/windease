## Identical hover and preview requests miss the drop trial cache
- where: src/dnd/DragEngine/accept/trial.ts:127 (trialFor)
- scenario: Drag a panel along one insertion lane without changing its index or the store. Each call creates a fresh naturalSizeOf closure, and reuseOrRun adds that closure's identity to the key. Every sample runs the speculative move and admission hooks again, and a preview for that same sample runs another trial. The measured-input validators never get to validate a cache hit on this path.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/accept/trial.ts, src/dnd/DragEngine/accept/outcomes.ts
- size: function
- cause: per-call closure identity in the trial key
- confidence: sure

## Natural-size admission uses the last mounted view instead of the dragged view
- where: src/dnd/DragController.ts:473 (naturalSizeOf)
- scenario: Mount two views of the same container with different widths, as in the shared-stack setup in DragEngine.tear.test.ts. A content-sized pane can measure differently in the two views, for example when its text wraps onto more lines in one view. Start a drag in the first view with an admission policy that limits the pane's measured height. The controller always takes the last registered reader for that parent, so the policy can reject the pane based on its height in the other view.
- evidence: read
- severity: medium
- fix: src/dnd/DragController.ts, src/react/useContainerLayout.ts
- size: design
- cause: measurement ownership keyed only by container ID
- confidence: likely

## A rolled-back source registration leaves its drag active
- where: src/dnd/DragEngine/engine.ts:333 (tryBegin)
- scenario: In a headless store transaction, register and show a child, call tryBegin on it, and then throw to abort the operation. tryBegin reads the child in truth and publishes an active drag. The transaction rolls the registration back without delivering an event, so the source-unregistered listener never runs and a subsequent tryBegin on an existing pane is refused until the orphaned session is explicitly ended.
- evidence: read
- severity: low
- size: design
- cause: drag start on provisional store truth
- confidence: sure

## Mutually dependent collapse verdicts retain earlier generations of answers
- where: src/dnd/DragEngine/accept/verdicts.ts:46 (AcceptVerdicts.answer)
- scenario: Use two destinations whose admission layouts each include a collapsible child that asks drag.accepts about the other destination. After both answers are kept, alternate queries for the two destinations during the same drag without changing the store or candidate. A new answer for A captures the previous B's isCurrent closure, then a new answer for B captures that A's closure. Each pair retains the preceding pair and adds another level of recursive validation, even though the kept map has only two entries.
- evidence: read
- severity: low
- size: design
- cause: freshness closures capture superseded verdicts
- confidence: likely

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
