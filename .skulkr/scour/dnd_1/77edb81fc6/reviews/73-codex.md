## A split can lose its requested source wrapper when both custom ID makers propose the same ID
- where: src/dnd/DragEngine/commit/plan.ts:140 (planDrop)
- scenario: Enable drop.wrap and use custom stack and split ID callbacks that both choose the first available group ID from the live store. Both callbacks see that ID as free because neither wrapper has been created. Retrying the split name returns the same reserved ID through readWrapperId, which ignores the reservation for custom makers. The trial cannot create both wrappers and refuses the split even though another group ID is available.
- evidence: read
- severity: low
- fix: src/dnd/DragEngine/engine.ts
- size: function
- cause: custom ID reuse ignores the other wrapper's reservation
- confidence: sure

## Replacing an order owner can change the preview while leaving subscribers on the old layout
- where: src/dnd/DragEngine/engine.ts:458 (takeSample)
- scenario: Hover an accepted cross-parent grid cell drop. Register a storeOrderCommit owner for the destination that applies the arrival cell and repacks its other icons, as the Pixel page order owner does. Registration clears the trial and resamples. The cell intent, cursor, acceptance and target geometry stay equal, so no state is published even though previewOutcome now contains different resident positions. A subscribed preview can keep drawing the old arrangement until the pointer moves, while release uses the new order owner.
- evidence: read
- severity: medium
- size: function
- cause: publication compares the hover fields and geometry but omits the trial outcome
- confidence: sure

## Tear placement uses the unadjusted cursor for a displaced target
- where: src/dnd/DragEngine/commit/tear.ts:27 (tearInputAt)
- scenario: A headless host uses childPoints as in DragEngine.displaced.test.ts. The floating ancestor that will receive a tab is drawn 80 pixels below its baseline box. A release 40 pixels down its baseline box hits it using the mapped point, 120 pixels down from the baseline origin. The tear candidate carries the raw release position into contentPoint, which measures from the displaced box, yielding -40 instead of 40. The float hook receives the wrong local position and can clamp or snap the tab to the wrong place.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/targets.ts
- size: function
- cause: tear placement discards the hit's mapped coordinates
- confidence: sure

## A redirected drop can fail a count cap even when it leaves that container no fuller
- where: src/dnd/DragEngine/accept/check.ts:148 (heldBefore)
- scenario: Destination A has a land hook that sends the incoming pane to B and moves one resident of B elsewhere, keeping B's count at two. B was already above accepts.max: 1 due to an imperative move. Redirected admission uses B's final count but rowsBefore recorded counts only for the requested and hovered containers. It compares against zero and rejects the whole drop, whereas an equally full original destination is admitted under the no-growth rule.
- evidence: read
- severity: medium
- size: function
- cause: the pre-drop count is missing for a landing hook's destination
- confidence: sure

## An empty placement can mask the visible body used to size a torn tab
- where: src/dnd/DragEngine/commit/tear.ts:65 (bodySize)
- scenario: A stack layout wrapper preserves a leading zero-height placement for a collapsed pane, then reports a 300 by 200 rect for the visible tab. Tear a third, inactive tab without tearSize. The source is absent from the placements map, so bodySize tries only the collapsed rect and returns undefined. If the fallback layout produces that same map, the tear misses the available 300 by 200 body and falls back to the source's own size or the floating strategy's default.
- evidence: read
- severity: low
- size: line
- cause: fallback stops at the first map entry even if it has no area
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
