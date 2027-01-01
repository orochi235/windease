## Redirected tears are refused by a destination that accepts tears
- where: src/dnd/DragEngine/accept/check.ts:234 (admitsRedirect)
- scenario: Tear a tab onto its floating ancestor, whose custom land hook forwards the tab to a visible container configured with accepts: 'tear'. The original target is checked with tear set, but the settled target receives a new candidate with only its ID, so acceptsConfigAdmits reads the same gesture as an ordinary drop and refuses it.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: redirect loses tear flag
- confidence: sure

## The drop trial cache misses every time a strategy lookup returns an equivalent object
- where: src/dnd/DragEngine/accept/trial.ts:147 (trialFor)
- scenario: Supply getStrategy as () => ({ ...exactlyTwoStrategy, canAccept }), as DragEngine.accept.test.ts does. Hold the cursor over a drop with the same plan and unchanged store. Every site lookup allocates an equivalent strategy object, so the identity cache key changes on each sample and the accepted hover's preview can run a second complete trial immediately. The strategy input validator also uses reference equality, so stable method and config values cannot preserve reuse.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/accept/outcomes.ts, src/dnd/DragEngine/accept/check.ts
- size: function
- cause: strategy descriptor identity used as a cache dependency
- confidence: sure

## A store-owned drop can notify the host of a destination it never entered
- where: src/dnd/DragEngine/commit/apply.ts:178 (commitOrder)
- scenario: A drop on B has a bare land hook that routes the pane to C, whose order is host-controlled. B has a store-backed order callback that instead uses the store to move the pane to an uncontrolled overflow D, like the overflow callback in DragController.controlled-order.test.ts. The final tree passes keepsOwnedOrders because C was never changed. The engine still calls C's host callback with C's untouched order and a change naming D, because it bound the recipient to the bare trial before the store-backed callback ran.
- evidence: read
- severity: medium
- fix: src/dnd/controlledOrder.ts
- size: function
- cause: host recipients captured before final settlement
- confidence: sure

## Dragging from a view that cannot receive drops can use a sibling view’s measurements
- where: src/dnd/DragController.ts:910 (preferSourceView)
- scenario: Render two views of the same stack under a shared workspace. The view with the pressed handle registers its natural-size reader but has drop targets disabled, while the other view accepts drops and has a differently sized body. The sibling registration counts as a match through the shared ancestor, so the sibling supplies drawnPlacements for tear sizing. Its natural-size reader can also outrank the reader whose surface actually contains the grip because the selected drop view gets score -1.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: shared ancestor treated as proof of source view ownership
- confidence: sure

## A registered display-contents target never hits its rendered children
- where: src/dnd/DragController.ts:675 (registerDropTarget)
- scenario: Register a flow container's display: contents element with useDropTarget and drag over its visible child boxes. The controller's mayContain and bounds both take the element's own bounding client rect, which is empty for display: contents. The flow pane resolver already uses the bounding box of rendered content for that CSS mode, so the visible area can resolve a drop seam while the same element cannot be hit as a registered target.
- evidence: read
- severity: low
- fix:
- size: function
- cause: target hit testing reads only the principal box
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
