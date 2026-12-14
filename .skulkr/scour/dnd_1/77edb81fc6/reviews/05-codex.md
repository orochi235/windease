## Docking into an existing stack can dissolve that stack before activating the tab
- where: src/dnd/DragEngine/commit/drop.ts:56 (commitDrop)
- scenario: An auto-unsplitting tear-enabled stack has one tab, an auto-pruning floating container that in turn holds the dragged panel as its only child. A stack intent onto that container bypasses `stackNodes` via the docking branch. The move empties and prunes the container, then unsplits the now-single-child stack. `setActiveChild` throws for the deleted stack after the move and coalescing have already mutated the tree. The structural drop should refuse this before moving anything.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/accept/intent.ts, src/store/wrap.ts
- size: function
- cause: docking bypasses the target-coalescing preflight
- confidence: sure

## The drag's target-level acceptance query omits configured tear size
- where: src/dnd/DragEngine/commit/tear.ts:39 (tearInputAt)
- scenario: A tab with preferred size 80×50 tears into a desktop ancestor with a configured tear size of 240×160. A destination policy rejects panes wider than 200 pixels. The host's `collapseDrag().accepts(targetId)` reports acceptance using the old 80-pixel width, while the pointer check projects the 240-pixel width and rejects. Both queries can use the configured size without knowing the cursor.
- evidence: read
- severity: low
- fix: src/dnd/DragEngine/accept/check.ts
- size: function
- cause: missing cursor discards tear sizing
- confidence: sure

## Tear hover runs the source stack's full layout before checking destination capacity
- where: src/dnd/DragEngine/accept/check.ts:63 (checkAccept)
- scenario: Drag one tab out of a stack with hundreds of tabs into its floating ancestor, which may hold only the stack and have no acceptance hook. Every pointer sample builds and lays out all the source tabs to calculate a size that no policy reads. Acceptance should stay bounded by the destination's items and defer unnecessary tear geometry.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/commit/tear.ts
- size: design
- cause: eager full tear projection in the acceptance path
- confidence: sure

## A controlled grid reorder is accepted using a cell change the drop never makes
- where: src/dnd/DragEngine/accept/prospective.ts:49 (prospectiveItems)
- scenario: Give a grid child an explicit cell and register an order control whose callback applies the new order with `store.setChildOrder`, as in the controlled-order story. During a flow reorder, the accept policy receives the child with its cell deleted. The release calls only the order callback. `setChildOrder` preserves the cell, so the pane stays at its old coordinates and the approved layout never materializes.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/accept/check.ts, src/dnd/DragEngine/commit/drop.ts
- size: design
- cause: controlled order commits cannot express the projected placement change
- confidence: sure

## Scrolled content can claim drops on the scrollbar or border
- where: src/dnd/DragController.ts:68 (targetBounds)
- scenario: Register a scrollable target with a classic vertical scrollbar and full-width overflowing content. The pointer over the scrollbar is outside the visible content viewport, but the scroll wrapper's bounding rect includes the scrollbar and border, so the clipped target can accept and commit there.
- evidence: read
- severity: medium
- size: function
- cause: clipping against the scroller's border box
- confidence: sure

## Mounting a deeper drop target leaves the stationary cursor hovering the old target
- where: src/dnd/DragEngine/engine.ts:99 (addDropTarget)
- scenario: A drag hovers an outer container, then an asynchronous render mounts a deeper target under the stationary pointer. Registering the inner id never queues a sample because the existing hover names the outer id. The outer highlight and preview persist until movement, but a release re-hit-tests and can commit to the inner target.
- evidence: read
- severity: medium
- size: line
- cause: registration invalidates only a match on the current target id
- confidence: sure

## A headless drag can ignore its explicit initial cursor on release
- where: src/dnd/DragEngine/engine.ts:303 (drop)
- scenario: Call `tryBegin(source, { x: 50, y: 50 })` over a registered target, then call `drop()` without any intervening pointer sample. The engine publishes that cursor as the active position, but release never samples it and cancels outside. Releasing at the known cursor should resolve the target just as an explicit `drop({ x: 50, y: 50 })` does.
- evidence: read
- severity: low
- size: line
- cause: release fallback omits the initial cursor
- confidence: sure

## A throttled move can trigger the old parent's drag-out lock when starting a new drag
- where: src/dnd/DragEngine/engine.ts:164 (tryBegin)
- scenario: With store throttling enabled, force-move a child from a drag-out-locked parent into an unlocked one and then start a drag before publication. `tryBegin` reads the published parent and rejects the drag. Acceptance and the actual store move inspect truth, where the old parent no longer owns the child. The inverse also lets a drag start under a new parent's drag-out lock.
- evidence: read
- severity: medium
- size: line
- cause: mixed published membership and truth lock checks
- confidence: sure

## Keyboard transfer checks the destination policy using append order instead of the planned slot
- where: src/dnd/DragEngine/accept/check.ts:107 (checkReparentPolicy)
- scenario: The destination contains a footer tab and its policy requires that tab to remain last. Directional navigation targets the footer's slot, so `applyMove` would insert the incoming pane before it. Acceptance calls `prospectiveItems` without an index, presents the incoming pane after the footer, and refuses a valid move. The reverse policy can approve an order that the keyboard move never commits.
- evidence: read
- severity: medium
- fix: src/move.ts, src/dnd/DragEngine/accept/prospective.ts
- size: function
- cause: keyboard reparent policy drops the planned order index
- confidence: sure

## A drop into a no-pinning container is evaluated with the source's old pin
- where: src/dnd/DragEngine/accept/prospective.ts:47 (prospectiveItems)
- scenario: Drag a pinned tab into a no-pinning container whose policy accepts panes only when every projected placement is unpinned. The copied source placement still contains its old pin, so the policy refuses the drop even though the move's `clampPins` would clear it on arrival.
- evidence: read
- severity: low
- size: function
- cause: placement projection skips destination pin reconciliation
- confidence: sure

## A throwing state subscriber prevents other hosts from observing drag teardown
- where: src/dnd/DragEngine/engine.ts:349 (emit)
- scenario: A host's earlier subscriber throws while clearing its preview on the null notification. Later subscribers never see null, and any overlay or listener they remove in response stays active even though the engine has cleared the drag. A failing subscriber should leave the remaining teardown notifications deliverable.
- evidence: read
- severity: medium
- size: function
- cause: subscriber exceptions escape the notification loop
- confidence: sure

## Files read

src/dnd/DragController.ts
src/dnd/DragEngine/accept/check.ts
src/dnd/DragEngine/accept/intent.ts
src/dnd/DragEngine/accept/prospective.ts
src/dnd/DragEngine/commit/drop.ts
src/dnd/DragEngine/commit/tear.ts
src/dnd/DragEngine/engine.ts
src/dnd/DragEngine/hover.ts

<!-- done: 11 findings, files read: 8 -->
