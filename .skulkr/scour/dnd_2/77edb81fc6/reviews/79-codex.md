## A host-owned destination receives a stale proposal after a store-backed source completes the move
- where: src/dnd/controlledOrder.ts:164 (prepareControlled)
- scenario: Register a store-backed source owner and a host-state destination owner, as supported for mixed ownership. Have the source owner move the pane to the destination and pack it into a cell through the store. The trial and release both accept the source owner's move and cell. The destination owner still receives the original bare-move order and cell fields captured before that owner ran. A host that applies those callback arguments can undo the accepted packing on its next render.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/commit/apply.ts
- size: function
- cause: destination arguments always come from the bare move
- confidence: sure

## A host-owned source receives a stale own order after a store-backed destination reorders its survivors
- where: src/dnd/controlledOrder.ts:176 (prepareControlled)
- scenario: In the mixed-owner setup covered by DragController.controlled-order.test.ts, start with source [a, b, c] and drag b. Extend the store-backed destination callback to move b and set the source's surviving order to [c, a] through the store. The release allows writes to both participating parents and admission sees their settled state. The source callback receives [a, c] from the bare move even though its change.toOrder and cell are recomputed from the settled state. Applying that callback's own order restores the stale order.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: only the transfer metadata is refreshed after the store-backed callback
- confidence: sure

## A hand-set preview can stay visible after an ancestor stops placing its destination
- where: src/dnd/hand-preview.ts:93 (tryHandPreview)
- scenario: Reverse the viewport sequence in the hand-preview test that retries a refused destination after its ancestor grows. Start with the shelf at 300px, preview the insert into its 200px-minimum child, then shrink the shelf to 100px while retaining the child host and its preview request. This time the first preflight passed, so the host retained no check of the ancestor's visibility. The move trial takes place below that ancestor and does not depend on the shelf's viewport. Reading the cached child layout still shows the insert after a fresh preflight would reject the unplaced destination.
- evidence: read
- severity: medium
- fix: src/container-host/compute.ts, src/container-host/outcome-preview.ts
- size: function
- cause: successful preflight dependencies are outside the cached trial
- confidence: likely

## A mixed controlled transfer names the wrong destination after a store-backed redirect
- where: src/dnd/controlledOrder.ts:170 (prepareControlled)
- scenario: Drag from a host-owned source A to a store-backed destination B. Let B's store-backed callback move the pane to an uncontrolled overflow container C. The release checks C's admission and can commit the redirect. The source callback still receives toParentId B and a toOrder containing the pane in B because the committed membership is used only when it agrees with the bare move's destination. A host applying that transfer sends the pane to B even though the admitted drop settled in C.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/commit/apply.ts
- size: function
- cause: callback arguments assume the bare move's destination remains final
- confidence: sure

## Hover reports a partial order as the full settled child order while publication is pending
- where: src/dnd/DragEngine/landing.ts:90 (landingPreviewFor)
- scenario: Use the pinned reorder from DragEngine.pinned.test.ts with a throttled store. Flush the order [p, a, head, b], with head pinned at index 2, then register another child at the end and sample the drag of p to the last drawn seam before the new registration publishes. The pin reroutes the other drawn siblings, so hover.insertOrder is populated, but the new child is filtered out even though the accepted trial still keeps it in childOrder. A consumer of the documented full order gets a list missing a current child.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: the rendered-order projection is exposed as the complete order
- confidence: sure

## Files read

src/dnd/DragEngine/index.ts
src/dnd/DragEngine/landing.ts
src/dnd/DragEngine/samples.ts
src/dnd/DragEngine/targets.ts
src/dnd/DragEngine/tree.ts
src/dnd/DragEngine/types.ts
src/dnd/acceptsConfig.ts
src/dnd/controlledOrder.ts
src/dnd/dropIntent.ts
src/dnd/edgeScroll.ts
src/dnd/hand-preview.ts
src/dnd/insertionIndex.ts
src/dnd/paint-stack.ts
src/dnd/paneLayer.ts
src/dnd/reject-trace.ts
src/dnd/seamIndex.ts
src/dnd/structuralDrop.ts
src/dnd/touchHold-dom.ts
src/dnd/touchHold.ts

<!-- done: 5 findings, files read: 19 -->
