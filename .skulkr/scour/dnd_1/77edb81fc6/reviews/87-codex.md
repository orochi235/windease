## A mixed controlled drop admits the gesture during its dry run
- where: src/dnd/DragEngine/commit/apply.ts:199 (commitOrder)
- scenario: Register a host-owned source order and a store-backed destination order. On release the preliminary trial calls settle(), which calls the actual admits closure and marks the gesture admitted before the store-backed callback runs for real. If that callback synchronously cancels the drag during the real write, Gesture.cancel ignores it and the transfer can commit. The final commit checks should still be interruptible at that point, as they are for the same destination callback with an uncontrolled source.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/commit/drop.ts
- size: function
- cause: release admission is shared by preflight and commit
- confidence: sure

## A store-backed order owner can leave a cross-parent drop accepted in its source
- where: src/dnd/DragEngine/commit/apply.ts:184 (commitOrder)
- scenario: A destination's storeOrderCommit callback declines a transfer by returning without writing, for example when its current application selection excludes the pane. With the source uncontrolled, writeOwners finds the pane still in the source and waitsForHost is false. Admission treats the original source as an ordinary redirect, so permissive containers produce an accepted hover and the release reports success without transferring the pane. The same cross-parent result is refused by settledPlace for keyboard moves.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/accept/check.ts
- size: function
- cause: unchanged source membership is treated as a settled redirect
- confidence: sure

## Oblique transforms disable single-axis overflow clipping for drop targets
- where: src/dnd/DragController.ts:238 (eachClip)
- scenario: Rotate a container 45 degrees with overflow-x: clip and overflow-y: visible. A registered descendant wide enough to extend beyond the local right clip edge can win a drop over its fully clipped portion. In this transform the horizontal clip exists, but there is no vertical clip and the matrix's c is nonzero, so eachClip emits no constraint at all. Points past the local clip edge should be refused.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/targets.ts, src/dnd/DragEngine/types.ts
- size: design
- cause: clip constraints represent only screen-aligned intervals
- confidence: sure

## An unchanged hover can keep subscribers on an obsolete structural preview
- where: src/dnd/DragEngine/engine.ts:520 (takeSample)
- scenario: A headless host subscribes to drag state and draws previewOutcome when notified. Hold the pointer over a split edge, then update an existing destination child's preferred size through the store. The next sample sees the new store version and produces a fresh accepted trial, but the cursor, split intent, and registered screen geometry are unchanged. No notification reaches the host, so it keeps the old preview even though a fresh previewOutcome read reflects the updated tree. The trial comparison is only enabled for order-control registration changes.
- evidence: read
- severity: medium
- size: function
- cause: stationary samples compare geometry and hover but omit the previous trial
- confidence: sure

## A policy layer on the pressed stack can replace its measured tear size
- where: src/dnd/DragController.ts:818 (tryBegin)
- scenario: Register a stack's layout element with its drawnPlacements callback, then add an acceptPolicy-only registration on that same element. Start a tear from a tab in the stack. The controller selects the last raw layer as its preferred source, which has no drawnPlacements; tearSizeReader deliberately suppresses the store's drawn placements whenever a preferred layer exists. It re-lays out the stack from element geometry instead, so a stack rendered with a fixed layout viewport can tear at a different size from its drawn tab body. Adding an acceptance policy should keep the initiating view's measured body.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/commit/tear.ts
- size: function
- cause: source geometry selects a raw registration instead of merging layers for its view
- confidence: sure

## An explicitly linked scroller clips a top-layer drop target that escapes it
- where: src/dnd/DragController.ts:203 (eachClip)
- scenario: A native modal or open popover contains a registered destination inside the DOM subtree of a panel scroller. The registration uses that panel as scrollEl. When the top-layer destination extends outside the panel, the browser displays that part, but the explicit scrollEl branch clips it to the panel's client viewport and refuses the visible drop. holdingAncestors already reports aboveTopLayer for that ancestor, but the explicit branch ignores it.
- evidence: read
- severity: medium
- size: line
- cause: explicit scroll clips ignore top-layer ancestry
- confidence: sure

## A landing hook can open an accepts-false destination to the drop that triggered it
- where: src/dnd/DragEngine/accept/check.ts:609 (admitsTarget)
- scenario: A destination begins with accepts: false. Its attached strategy uses a land hook to re-enable drops when an item arrives, including on ordinary imperative moves. A pointer insert writes the trial move and runs the hook before reading accepts, so the trial and commit both see the enabled setting and let the item in. The documentation says accepts: false refuses every drag drop. Tear already checks this setting before moving.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/accept/site.ts
- size: function
- cause: the hard refusal is read only after the arrival can rewrite it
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

<!-- done: 7 findings, files read: 15 -->
