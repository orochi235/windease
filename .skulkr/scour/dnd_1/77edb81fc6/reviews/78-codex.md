## Edge auto-scroll keeps sampling at a scroll snap point that refuses movement
- where: src/dnd/DragController.ts:256 (scrollAxis)
- scenario: Drag near the bottom of a mandatory vertical snap scroller while it is snapped to its first item and the next snap point is far enough away that each small instant scroll request snaps back. The unchanged scrollTop is interpreted as subpixel rounding, and the frame loop keeps trying while the pointer rests there. As the accumulated request grows it can jump a whole snap interval instead of stopping when the scroller refuses movement.
- evidence: read
- severity: low
- fix: src/dnd/DragController.ts
- size: function
- cause: blocked scrolling treated as subpixel rounding
- confidence: likely

## A landing redirect can reject a drop that leaves a capped container at the same count
- where: src/dnd/DragEngine/accept/check.ts:79 (rowsBefore)
- scenario: Drop a pane into A whose land hook moves it to B and moves an existing child out of B in the same operation. B has accepts.max of 2 and three visible children before and after, which is reachable by setting the cap after filling the container. The max rule permits drops that leave the count unchanged, but rowsBefore records only A and the hovered container. admitsRedirect sees B's count of three with a default prior count of zero and rolls back the swap.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/commit/apply.ts
- size: design
- cause: admission baseline omits destinations chosen by landing hooks
- confidence: sure

## Keyboard moves leave float placement and size attached when joining a tear-enabled stack
- where: src/dnd/DragEngine/accept/check.ts:239 (movePlan)
- scenario: Tear a tab into a desktop, then use keyboard reparenting to move the resulting window into a neighboring stack with tear set to float. The keyboard plan calls moveNode without docking, so the window carries the desktop coordinates and the preferred size installed by the tear into the stack. A pointer insert into that same stack calls dockNode, releases the float record, and restores the pane's prior preferred size. The keyboard trial also judges the leftover placement and hints.
- evidence: read
- severity: medium
- fix: src/move.ts, src/dnd/DragEngine/commit/apply.ts
- size: function
- cause: keyboard insert plans omit docking
- confidence: sure

## Tearing into a rotated SVG gives the float strategy a transposed viewport
- where: src/dnd/DragController.ts:634 (registerDropTarget)
- scenario: Register an SVG with a 300 × 100 viewport under a quarter-turn CSS transform as the floating ancestor of a tear-enabled stack. The controller declines to supply its layout extent, so layoutFrame divides the 100 × 300 screen bounding box by the unit lengths of the transformed axes and supplies 100 × 300 to the float hook. The pointer itself is converted with the inverse matrix and is in the original 300 × 100 axes. Clamping or snapping therefore uses the wrong right and bottom edges.
- evidence: read
- severity: low
- fix: src/dnd/DragEngine/commit/tear.ts, src/view-dom.ts
- size: function
- cause: transformed screen extents used as local viewport axes
- confidence: sure

## Store-backed order reconciliation can silently rewrite another controlled order
- where: src/dnd/DragEngine/commit/apply.ts:161 (commitOrder)
- scenario: Register store-backed order control for the drop destination and separate order control for a sibling container. The destination callback synchronously applies the proposed move and normalizes the sibling's childOrder as part of reconciling the workspace. The journal guard checks the bare move only. The destination callback is then tried and replayed, including the sibling rewrite, even though the sibling's owner never receives a proposal. The controlled-drop contract says to refuse a landing that changes an owned order without a corresponding callback.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/commit/apply.ts
- size: function
- cause: controlled order guard excludes store-backed callback writes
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
