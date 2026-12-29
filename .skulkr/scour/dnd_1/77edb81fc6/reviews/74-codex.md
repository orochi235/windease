## A trial can approve a store-controlled drop that the real callbacks leave in a different state
- where: src/dnd/DragEngine/commit/apply.ts:175 (commitOrder)
- scenario: Register an ordinary destination order callback that moves the pane into the destination and a store-only source callback that adjusts the destination order if the pane is already there. In the trial the destination callback is skipped, and the source callback sees the pane in its original parent, so admission falls back to the bare move. The real destination callback runs before the source callback, so the source callback can write a different order that the destination's order-sensitive accept policy would refuse. The real callbacks' result is never checked.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/commit/apply.ts, src/dnd/controlledOrder.ts
- size: design
- cause: mixed callbacks replayed without checking the resulting tree
- confidence: sure

## A store-only order callback can rewrite an unrelated controlled parent's order without notifying its owner
- where: src/dnd/DragEngine/commit/apply.ts:161 (commitOrder)
- scenario: A destination registered with storeOrderCommit sets its own order and also calls setChildOrder on another mounted container with an onChildOrderChange owner. The bare move passes moveUnlessOwned's journal check. The subsequent callback writes are outside that check, so the drop silently changes the other controlled order, which can snap back on the next host render.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/commit/apply.ts
- size: function
- cause: controlled-order journal check covers only bare writes
- confidence: sure

## A store-only order callback can delete the dragged pane from a controlled transfer
- where: src/dnd/DragEngine/commit/apply.ts:163 (commitOrder)
- scenario: A destination's storeOrderCommit callback unregisters the incoming pane when reconciling the proposed order. The bare move has a destination. With only store-backed owners, the callback trial proceeds to admission even though the pane no longer has a parent. With ordinary destination policies, the callback is replayed and the pane disappears. The documented controlled-transfer rule requires refusing removal of the pane.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/commit/apply.ts
- size: function
- cause: source membership checked only after the bare move
- confidence: sure

## Acceptance counts the dragged child even when the destination layout filters it out
- where: src/dnd/DragEngine/accept/check.ts:68 (countsChild)
- scenario: Use the host filter from the outcome-preview test that draws only children without a fixed grid cell. Give the destination one drawn child and accepts.max of 1, then drop a pane from another container into a fixed cell. The cell written in the trial makes the pane invisible to the host, so the layout still draws one child. Admission forcibly includes the dragged child and refuses on a count of two, contrary to the documented rule that filtered children do not count.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/accept/check.ts
- size: function
- cause: unconditional filter bypass for the source
- confidence: sure

## A redirect back to the original parent can exceed its visible child limit
- where: src/dnd/DragEngine/accept/check.ts:148 (heldBefore)
- scenario: A source container has two visible panes and accepts.max of 2. A routing destination's land hook sends the dragged pane back to its original parent and also moves one queued pane there. The original parent now holds three children, but it is the vacatedId, so its baseline is Infinity and the max check passes. The redirect should be refused because it made the original parent fuller.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/accept/check.ts, src/dnd/DragEngine/accept/trial.ts
- size: design
- cause: vacated parent gets an unlimited baseline
- confidence: sure

## A redirected swap is refused in a container that was already over its child limit
- where: src/dnd/DragEngine/accept/check.ts:74 (rowsBefore)
- scenario: A routing strategy's land hook moves one visible pane out of a third container and moves the incoming pane into its place. That third container has two drawn children and accepts.max of 1 before and after the swap. Because it is neither the requested target nor the source parent, its baseline is missing and defaults to zero. Admission refuses the swap although the documented max rule allows it.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/accept/check.ts, src/dnd/DragEngine/accept/trial.ts
- size: design
- cause: pre-drop counts exclude redirect destinations
- confidence: sure

## The keyboard move keeps float placement when a pointer insert would dock the pane
- where: src/dnd/DragEngine/accept/check.ts:239 (movePlan)
- scenario: Move a floating pane with Shift+Arrow into a tear-enabled stack wrapped by floatingStrategy. A pointer insert into that same stack uses dockingFromFor, which makes dockNode clear the floating flag and release the previous parent's position record. The keyboard move always plans a bare insert and carries floating through moveNode, so the destination still draws the pane in its floating layer instead of as a tab.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/accept/check.ts, src/move.ts
- size: function
- cause: keyboard insert plan omits dock metadata
- confidence: sure

## Turning a rectangular SVG target swaps the tear viewport dimensions
- where: src/dnd/DragEngine/commit/tear.ts:50 (layoutFrame)
- scenario: Register an outer SVG target with a 300-by-100 viewBox in a matching CSS box and rotate the box 90 degrees. The controller deliberately skips layoutExtent for SVG, so layoutFrame divides a screen bounding box of 100 by 300 by the unit axis scales and passes a viewport of 100 by 300 to the float strategy. The cursor is independently mapped into the actual 300-by-100 viewBox. A clamp or snap can therefore put the torn pane on the wrong edge.
- evidence: read
- severity: medium
- fix: src/dnd/DragController.ts, src/dnd/DragEngine/commit/tear.ts
- size: function
- cause: screen bounding extent treated as local extent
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

<!-- done: 8 findings, files read: 15 -->
