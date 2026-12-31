## Replaying a shadow subscription can announce the replacement drag’s root twice
- where: src/dnd/DragController.ts:484 (watchDragShadows)
- scenario: Add a shadow observer during a drag. While receiving its initial attachment, cancel the drag and start a replacement from the same shadow root, an order exercised by the controller’s shadow observer tests. The replacement announces the attachment through publishDragShadow. The original replay then visits the root again because the live Map iterator sees the deleted and reinserted entry. The observer receives two attachments for the replacement drag, so a listener that installs per-attachment resources can retain an extra registration.
- evidence: read
- severity: low
- fix: src/dnd/DragController.ts
- size: function
- cause: live iteration across reentrant shadow notifications
- confidence: sure

## Equivalent strategy lookups defeat the drop trial cache
- where: src/dnd/DragEngine/accept/trial.ts:147 (trialFor)
- scenario: A headless host supplies getStrategy that returns a shallow copy of a registered strategy to expose its hooks. With the pointer held over the same insertion seam, each lookup returns an equivalent object with the same functions. The scope keys each copy by object identity, so every sample reruns the move and its admission trial. The recorded strategy input also compares by reference, so changing only the key would still rerun the trial. The unchanged plan and equivalent strategy should reuse the result.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/accept/outcomes.ts, src/dnd/DragEngine/accept/check.ts
- size: function
- cause: strategy object identity used as both cache key and validity check
- confidence: sure

## Pointer updates can turn an already released drop into a rejected hover while its transaction is open
- where: src/dnd/DragEngine/engine.ts:623 (offer)
- scenario: A headless host releases onto an accepted target inside store.transact, then submits another pointer sample before the enclosing call returns. The default scheduler samples inline. Gesture.offer returns false while waiting for the transaction to settle, and DragEngine publishes that result as a rejected hover. Submitting a point outside all targets instead clears the hover. The drag is already provisionally released, so subscribers should keep seeing its release state until the transaction settles.
- evidence: read
- severity: low
- fix: src/dnd/DragEngine/engine.ts
- size: function
- cause: sampling remains active while gesture settlement is pending
- confidence: sure

## A registered display-contents target cannot receive a drop on its rendered contents
- where: src/dnd/DragController.ts:675 (registerDropTarget)
- scenario: Register a flow container’s element with display: contents as a drop target and drag over its visible children. The controller’s fast hit test and targetBounds both read its own getBoundingClientRect, which is empty because the element has no box. The drop misses the whole container even though the flow-pane geometry decision uses the bounds of its rendered content for a display-contents pane and useDropIntentTarget already computes those bounds for seams.
- evidence: read
- severity: medium
- fix: src/element-frame.ts
- size: function
- cause: target hit testing uses only the element’s own border box
- confidence: sure

## A drag in another window depends on the controller’s window staying visible
- where: src/dnd/DragController.ts:315 (rafScheduler)
- scenario: A controller created in a main tab starts a drag in a foreground pop-out through tryBegin with the pop-out as targetWindow. With the main tab in the background, its animation frames can be suspended. Pointer events still arrive in the pop-out, but queued hover samples and the loop that refreshes hover and auto-scrolls both wait on the main tab’s animation frames. They should run on the drag window’s frame clock.
- evidence: read
- severity: medium
- fix: src/dnd/DragController.ts
- size: function
- cause: frame scheduling uses ambient window globals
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
