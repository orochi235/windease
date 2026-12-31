## A replacement bounds layer can give a torn tab the body size of a different view
- where: src/dnd/DragEngine/targets.ts:100 (mergeAvailableLayers)
- scenario: A headless host registers a stack's 600 px-wide view with bounds and drawnPlacements, then registers a 300 px-wide replacement for the same stack with bounds and layoutExtent. The replacement owns the geometry while it is present, but the merged target still returns the first view's drawnPlacements. When DragEngine tears a tab without a fixed tearSize or a pressed-view override, tearSizeReader uses the 600 px body and never lays out the 300 px view.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: body measurements outlive their geometry registration
- confidence: sure

## The no-pin shortcut can skip the settled order of an in-place dock
- where: src/dnd/DragEngine/landing.ts:38 (landingPreviewFor)
- scenario: A visible floating pane belongs to a paged floating stack with tear enabled. Drop it as a tab into that same parent, with its placement assigned to another page. The docking check can accept it as a tab independent of its page, while the store's same-parent stack-arrival path can still call land because the current page excludes it. A mounted strategy's land hook that reorders the arrival can then change the index or sibling order in the accepted trial. The local, synchronized, unpinned shortcut returns the requested seam without reading that trial.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: same-parent inserts assumed to have no arrival hooks
- confidence: likely

## A zero-width frozen heading can manufacture a frozen gutter
- where: src/dnd/paneLayer.ts:73 (stickyGutterAt)
- scenario: A grid track is resized to zero width while its heading stays marked sticky on y. A neighboring heading with positive width starts one gap away. With the row scrolled vertically and no pane covering the pointer in that gap, stickyGutterAt treats the zero-width heading as the left boundary of a frozen gutter. The cell probe then translates the pointer back to that heading's row even though the heading paints no box. The gap should need two nonempty headings.
- evidence: read
- severity: low
- fix:
- size: line
- cause: only the cross-axis extent is checked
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
