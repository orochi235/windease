## Drop trials reuse admission after a mounted host changes its child filter
- where: src/dnd/DragEngine/accept/trial.ts:127 (trialFor)
- scenario: Attach a ContainerHost whose includeChild callback reads the application's selected view, with accepts.max set on its container. Hover an incoming pane at a fixed seam, then change the view so another existing visible child passes the filter. If the new view keeps the same seam and sizes, the trial still reports the old count on subsequent pointer samples because the host identity, store version and measured sizes held. A fresh trial counts the newly included child and can reject the drop.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/accept/check.ts
- size: function
- cause: host identity stands in for the results of its live child filter
- confidence: sure

## A final hit-test can validate a different tree from the one used to plan the drop
- where: src/dnd/DragEngine/commit/drop.ts:28 (commitDrop)
- scenario: A headless host refreshes its model from getDropIntent on the final hit-test, moving the onto-child from one descendant container to another under the same hovered ancestor. The unchanged split intent passes sameCandidate, and siteFor reads admission against the child's new parent, but the plan still carries the old parent and its source-wrapper decision. A drop that could split in the new parent can fail, or apply the old parent's wrapper decision.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/engine.ts
- size: function
- cause: plan captured before callbacks in final readiness check
- confidence: likely

## Starting a drag from a shadow-removal observer loses the new drag's scroll tracking
- where: src/dnd/DragController.ts:342 (DragController constructor)
- scenario: A watchDragShadows observer reacts to the old source root's removal by starting the next drag. The engine has already cleared the old drag so tryBegin succeeds and binds the next pointer session. bindWindowScroll sees the old unbind callback and returns. The old cleanup then clears that callback and the new drag's pointer and document fields. The new drag should retain its own source and get scroll refreshes in its document and shadow roots.
- evidence: read
- severity: medium
- size: function
- cause: cleanup publishes callbacks before detaching the old session's state
- confidence: sure

## A shared collapse question multiplies measurement reads during admission
- where: src/dnd/DragEngine/accept/verdicts.ts:40 (AcceptVerdicts.answer)
- scenario: A destination contains N empty trays whose collapse policy asks drag.accepts for the same alternate destination. The alternate destination has N content-sized panes and a canAccept check that reads the proposed row. Once its verdict has been filled, each of the N calls in the first destination's trial walks the alternate destination's full list of N measurement checks. A cached trial also records each duplicate verifier and runs them again when reusing that trial. A hover can thus perform quadratic measurement work where validating the alternate destination once per trial would suffice.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/accept/outcomes.ts, src/store/trial.ts
- size: design
- cause: repeated eager validation and capture of the same kept verdict
- confidence: sure

## Tearing an inactive content-sized tab can discard the stack body size
- where: src/dnd/DragEngine/commit/tear.ts:125 (tearSizeReader)
- scenario: Drag an inactive tab by its tab-strip handle from a tear-enabled stack. Give the tab content sizing and a natural measurement different from the stack body. The layout only places the active tab, so the reader finds the active tab's body as the alternate, but returns the inactive tab's natural size first. The documented default is the stack body extent, so dragging an otherwise equivalent active and inactive tab should preserve the same current body size.
- evidence: read
- severity: low
- size: line
- cause: fallback body size is consulted after the inactive tab's natural size
- confidence: sure

## Files read

src/dnd/DragController.ts
src/dnd/DragEngine/accept/check.ts
src/dnd/DragEngine/accept/intent.ts
src/dnd/DragEngine/accept/outcomes.ts
src/dnd/DragEngine/accept/site.ts
src/dnd/DragEngine/accept/trial.ts
src/dnd/DragEngine/accept/verdicts.ts
src/dnd/DragEngine/commit/apply.ts
src/dnd/DragEngine/commit/drop.ts
src/dnd/DragEngine/commit/plan.ts
src/dnd/DragEngine/commit/tear.ts
src/dnd/DragEngine/engine.ts
src/dnd/DragEngine/hover.ts

<!-- done: 5 findings, files read: 13 -->
