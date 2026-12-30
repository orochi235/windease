## A store-backed controlled drop reuses callback arguments mutated by its own trial
- where: src/dnd/controlledOrder.ts:164 (prepareControlled)
- scenario: A destination uses a storeOrderCommit callback that reverses its proposed child IDs in place before applying the order, and the source has a host-owned order callback. On release, commitOrder runs the store-backed callback in a trial, then calls the same prepared callback for the actual write. Both calls receive the same mutable array, so the second reverse undoes the first. The committed order can differ from the accepted preview, or release can reject an order the trial accepted. Both calls should receive the original proposal.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: mutable proposals reused across trial and commit
- confidence: sure

## A replacement bounds provider can inherit a previous provider's coordinate conversion
- where: src/dnd/DragEngine/targets.ts:100 (mergeAvailableLayers)
- scenario: A headless host registers a floating destination with bounds at x=0 and contentPoint converting into that box, then adds a second registration for the destination with bounds at x=400 using the default conversion. A tab released at x=420 hits the second box but tearInputAt still calls the first box's contentPoint, placing the tab at local x=420 instead of 20. The replacement bounds provider already clears the old frame and clip callbacks and should also own the geometry used to convert coordinates.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: only part of the box geometry is invalidated on replacement
- confidence: sure

## Sticky grid hit testing treats holes between separated headers as gutters
- where: src/dnd/paneLayer.ts:62 (stickyGutterAt)
- scenario: In a scrolled grid with sticky headings in columns one and three, leave the middle header cell empty and hover the middle column at the height of the headings. The function finds a sticky pane on each side and calls the entire empty cell a frozen gutter. The drop resolver can then scope the hit to the frozen header track even though this point is in scrolling content.
- evidence: read
- severity: low
- fix: src/react/dnd/useDropIntentTarget.ts
- size: function
- cause: no check that the two panes share a gutter
- confidence: likely

## A host-owned destination receives an outdated proposal when the source owner writes the transfer
- where: src/dnd/controlledOrder.ts:166 (prepareControlled)
- scenario: Register a host-owned destination and a storeOrderCommit for the source whose callback applies the transfer using change.toParentId and moves the arrival to the end of that destination. Drop the pane at the first seam. The store-backed callback runs and admission sees the pane at the end. The destination's host callback then receives the original first-seam order and cell metadata because prepareControlled refreshes the landing only when the destination callback itself is store-backed. Applying the host proposal can undo the accepted landing.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: settled proposal refresh assumes the destination is the only writer
- confidence: sure

## A pinned hover can report an incomplete child order during throttled publication
- where: src/dnd/DragEngine/landing.ts:90 (landingPreviewFor)
- scenario: The published destination order is [a, pinned] and a newly added trailing child c is still waiting for publication. Drop x at seam zero. Keeping the pin at index one can produce [x, pinned, a, c] in the admitted trial. The hover reports insertOrder [x, pinned, a] because it uses the filtered geometry order. An engine consumer relying on the documented full order loses c from its proposed ordering even though c survives the drop.
- evidence: read
- severity: low
- fix:
- size: line
- cause: public order taken from the mounted subset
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
