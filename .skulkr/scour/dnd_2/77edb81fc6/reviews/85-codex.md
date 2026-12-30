## A replacement target can inherit pointer remapping from a different view
- where: src/dnd/DragEngine/targets.ts:106 (mergeAvailableLayers)
- scenario: Register a target whose preview maps points into its displaced children, then register a second view for the same ID with its own bounds and no childPoints callback. A nested target drawn at its ordinary position in the second view still gets the first view's remap via drawnPoints. The remap can shift the test point outside the nested target or return undefined for a child the second view draws. Child geometry should follow the view supplying the bounds.
- evidence: read
- severity: medium
- size: function
- cause: child coordinate mapper survives a bounds-owner change
- confidence: sure

## Auto-scroll reads a fixed target at its displaced logical position
- where: src/dnd/DragEngine/targets.ts:239 (scrollPoint)
- scenario: A nested headless drop target is drawn in an independent screen overlay, registers geometryCarrier returning null, and supplies a scroll box without within, which defaults to the target. A preview moves its logical slot down 150 pixels. With the pointer 10 pixels from the top of the overlay scroller, hit testing uses the original screen point, but auto-scroll uses the logical slot's remapped point 160 pixels down. A 200-pixel scroller then scrolls down instead of up.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/engine.ts
- size: function
- cause: default scroll mapping ignores the target's geometry carrier
- confidence: sure

## Overlapping inline siblings are treated as a block column for insertion
- where: src/dnd/insertionIndex.ts:116 (axisFromRects)
- scenario: A flow container uses ordinary inline-block pane wrappers with a negative inline margin to overlap adjacent cards. Three 100-pixel panes start at x=0, 80 and 160 on the same line. No adjacent pair passes the non-overlap test, so the block-flow fallback picks y. The insertion resolver then compares vertical midpoints for panes that share the same top and bottom, leaving horizontal movement unable to choose the expected seams.
- evidence: read
- severity: medium
- size: function
- cause: inline detection requires horizontally disjoint boxes
- confidence: sure

## An exactly centered pointer scrolls a narrow viewport toward its leading edge
- where: src/dnd/edgeScroll.ts:44 (edgeScrollDelta)
- scenario: Hold the cursor at x=30 in a 60-pixel-wide horizontally scrolling viewport with the default 48-pixel margin. Both edges have distance 30, but the tie chooses the leading edge and returns -6 pixels per sample. A pointer equally close to both edges should have no directional travel.
- evidence: read
- severity: low
- size: line
- cause: equal edge distances favor the leading edge
- confidence: sure

## Structural drops can leave a headless float's old position attached to the pane
- where: src/dnd/DragEngine/tree.ts:68 (noteDropStrategy)
- scenario: Supply floatingStrategy(stripStrategy) for a custom source container through DragEngine.getStrategy, and register an initially floating pane with placement.floating. Stack it onto a pane in an ordinary strip with the default stack config. The engine knows the source strategy, but the new-stack docking path only supplies it for tear-enabled stacks and only the destination gets a strategy note for the store's wrap operation. The store's normal wrap cleanup cannot resolve the custom source and leaves floating placement and any source float state behind.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/commit/apply.ts, src/dnd/DragEngine/accept/intent.ts
- size: function
- cause: structural wrap uses a narrower source strategy lookup than the drag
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
