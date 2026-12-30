## Replacing a target's bounds can leave its old coordinate system in use
- where: src/dnd/DragEngine/targets.ts:98 (mergeAvailableLayers)
- scenario: A headless host registers a floating destination at x=0 with a contentPoint converter and later stacks a registration that supplies the destination's replacement bounds at x=300. The hit-test uses the later box, but a tab torn onto it at x=330 still goes through the first box's converter. In a 1:1 view with no inset or clamping this stores x=330 in place of local x=30. The merge already discards frame and clips when bounds changes, while contentPoint, scale and layoutExtent still describe the earlier box.
- evidence: read
- severity: medium
- size: function
- cause: geometry override resets only frame and clipping
- confidence: sure

## A host-controlled source receives an order from before the store-backed destination committed
- where: src/dnd/controlledOrder.ts:175 (prepareControlled)
- scenario: Source S holds [a, b, c] and has a host callback. Drop b onto D, whose storeOrderCommit callback moves b to D and changes S's remaining order to [c, a]. Both S and D are offered parents, so the commit can make those writes and the accepted trial sees [c, a]. The source callback still receives [a, c] from the bare move, so rendering that order can undo the settled order. If D instead sends b to an admitting uncontrolled parent E, the callback can also still name D as toParentId because the refresh only accepts a landing in D.
- evidence: read
- severity: medium
- size: function
- cause: source notification retains the bare move's orders and destination
- confidence: sure

## A custom headless layout without optional hooks is mistaken for the built-in stack
- where: src/dnd/DragEngine/tree.ts:46 (suppliedDrawingStrategy)
- scenario: A canvas host uses a custom layout with just name and layout for a container whose persisted strategy ID is stack, and supplies that layout through DragEngine's getStrategy. Its target returns a stack intent onto child A. Admission resolves the custom layout, but the drawing lookup discards it and falls back to the built-in stack. The structural drop joins the existing container instead of wrapping A with the incoming pane. Supplying the same custom layout through the store registry preserves its identity and yields the wrapper.
- evidence: read
- severity: medium
- size: function
- cause: optional hooks used to recognize a supplied drawing strategy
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
<!-- done: 3 findings, files read: 19 -->
