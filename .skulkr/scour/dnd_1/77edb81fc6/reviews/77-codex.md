## A redirected drop can bypass the source's occupancy cap
- where: src/dnd/DragEngine/accept/check.ts:148 (heldBefore)
- scenario: A source capped at one visible child starts with pane P. The destination's land hook sends P back and moves a second visible pane into the source. Admission treats the source's previous count as Infinity because it lost P during the drop. Its count increased from one to two, so accepts.max should reject the transaction.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: assumes a vacated slot bounds the net change of a hook-driven redirect
- confidence: sure

## A redirected drop can reject a full container whose count stays the same
- where: src/dnd/DragEngine/accept/check.ts:79 (rowsBefore)
- scenario: A redirect container currently holds two visible panes with accepts.max set to one. A destination land hook sends the dragged pane there and moves one resident out. The redirect still holds two panes, which the cap permits because the drop did not increase occupancy. Admission defaults its previous count to zero because it was neither the hovered nor requested container, so the drop is rejected.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: missing baseline for a hook-selected destination
- confidence: sure

## Keyboard transfers into a tear-enabled stack leave stale float metadata
- where: src/dnd/DragEngine/accept/check.ts:239 (movePlan)
- scenario: Tear a tab out onto a desktop, then move it into a tear-enabled stack with the keyboard. The insert plan uses moveNode and carries the desktop coordinates and tear sizing record into the stack. The pointer insert into the same stack chooses dockNode, which releases the float metadata and restores the tab's previous preferred size.
- evidence: read
- severity: medium
- fix: src/move.ts
- size: function
- cause: keyboard insert planning omits the docking decision
- confidence: sure

## A withheld tab can miss a usable body size in its own stack
- where: src/dnd/DragEngine/commit/tear.ts:65 (bodySize)
- scenario: A custom stack draws one selected tab at zero width and a second at 240 by 160, in that order. Tear a withheld tab that has no size hint or natural measurement. The body reader checks the first placement only and misses the second drawn body. Re-running the same layout has the same result, so the tear loses the available default size or is refused for lack of one.
- evidence: read
- severity: low
- fix:
- size: line
- cause: fallback checks the first placement instead of the first positive-area body
- confidence: sure

## A throwing element reader can leave a registered target without a disposer
- where: src/dnd/DragController.ts:690 (registerDropTarget)
- scenario: During an active hover, register a new layer for the hovered id using an element callback that throws while its view is reconfiguring. The controller has already inserted the layer and registered it with the engine when reflectHover invokes the callback. Registration throws before returning the disposer, so the layer stays registered and subsequent hover samples can keep invoking the failed callback.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: fallible hover reflection after installing a registration
- confidence: sure

## Files read

src/dnd/DragController.ts
src/dnd/DragEngine/accept/check.ts
src/dnd/DragEngine/accept/intent.ts
src/dnd/DragEngine/accept/outcomes.ts
src/dnd/DragEngine/accept/planned.ts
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

<!-- done: 5 findings, files read: 15 -->
