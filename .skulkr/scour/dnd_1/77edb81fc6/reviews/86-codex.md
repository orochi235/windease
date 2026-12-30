## An explicitly registered scroller clips drop targets rendered in the browser top layer
- where: src/dnd/DragController.ts:201 (eachClip)
- scenario: A drop target inside a modal dialog or open popover uses the same registered scroll wrapper as its enclosing container. When the dialog extends outside the wrapper, its contents remain drawn there in the browser top layer. The explicit scroll-element branch still intersects the target with the old wrapper and rejects drops over the visible area outside it, even though holdingAncestors marks that wrapper above the top layer.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: explicit clip ignores top-layer escape
- confidence: sure

## A stack ID callback can leave the drop using the wrong docking rules
- where: src/dnd/DragEngine/accept/planned.ts:30 (plannedDrop)
- scenario: Drag a floated desktop pane onto a child of a strip. Set stackConfig.tear to 'float' and have makeStackId switch the destination to an existing stack whose tear option is off. The child and both parents keep their IDs, so the recheck accepts the old wrapper plan. The store joins the now-existing stack, but applyDrop chooses docking from the defaults for a new stack and clears the source's float metadata. The same drop planned after the strategy switch joins the stack without docking.
- evidence: read
- severity: low
- fix: src/dnd/DragEngine/commit/plan.ts, src/dnd/DragEngine/commit/apply.ts
- size: function
- cause: wrapper plan survives a change from wrapping to joining
- confidence: sure

## The source visibility check builds its ancestry quadratically
- where: src/dnd/DragEngine/branch.ts:14 (dropBranchVisible)
- scenario: Drag a pane from a deeply nested sequence of groups. Every admission sample builds the source's ancestry twice through store.truth.getAncestors, whose implementation prepends each parent to an array. For a single chain of N groups the array shifts take O(N²) work before acceptance examines any items, even when every ancestor is visible. A parent walk can check visibility in O(N).
- evidence: read
- severity: low
- fix:
- size: function
- cause: repeated array prepends during ancestor traversal
- confidence: sure

## A drop can skip the policy of the layer that offered it
- where: src/dnd/DragEngine/accept/check.ts:254 (admitsOutcome)
- scenario: A headless host layers an empty-zone drop target with a restrictive acceptPolicy over its ordinary zone target. The upper layer's present callback checks whether the zone is empty. The pointer hits the empty-zone layer, but the trial moves the pane before selecting which registration supplies the policy. The upper layer now reports absent, so acceptance uses the ordinary layer's policy. Release repeats that switch, and the merged target stays present through the ordinary layer, allowing a pane the empty-zone policy would refuse.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/accept/site.ts
- size: function
- cause: registration selected from post-drop presence
- confidence: sure

## A store-backed order owner can change its output while hover keeps drawing the old order
- where: src/dnd/DragEngine/accept/outcomes.ts:60 (DropTrials.reuseOrRun)
- scenario: Use the storeOrderCommit callback with a closed-over reversed flag from DragController.controlled-order.test.ts. Turn the flag off during a drag after the first hover trial and move the pointer within the same insertion seam. The plan, the store version, and all recorded inputs still match, so hover and previewOutcome keep the reversed order. The release clears the cache and applies the unreversed order. Store-backed controlled order is documented to preview what its owner will commit.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/accept/trial.ts, src/dnd/DragEngine/engine.ts
- size: design
- cause: trial cache has no dependency on controlled callback inputs
- confidence: sure

## A drag can arm a drop for a replacement pane that cannot be dropped
- where: src/dnd/DragEngine/engine.ts:379 (tryBegin)
- scenario: In a headless store transaction, replace the pane being dragged by unregistering and registering the same ID, show its replacement, and call updateHoverByPoint over an open destination. The default scheduler samples inline. The removal listener has not run because the transaction is still open, so hover admits the new record under the old drag. A drop at that same point in the transaction refuses it because commitDrop checks the original lifecycle identity. Hover should apply that identity check too.
- evidence: read
- severity: low
- fix: src/dnd/DragEngine/accept/site.ts
- size: line
- cause: hover admits a source by ID alone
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
<!-- done: 6 findings, files read: 15 -->
