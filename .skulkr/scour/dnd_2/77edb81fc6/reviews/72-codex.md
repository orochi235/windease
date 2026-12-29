## A displaced target loses its hit area when it supplies clips without a frame
- where: src/dnd/DragEngine/targets.ts:184 (displacedFrame)
- scenario: A headless target supplies bounds and clips, relying on the documented default for frame. When its parent's preview maps the cursor into its drawn position, hit testing takes the displaced path and returns null even inside the bounds with every clip satisfied. The target should use bounds as its frame when frame is omitted.
- evidence: read
- severity: low
- fix:
- size: line
- cause: missing bounds fallback
- confidence: sure

## A dragged frozen header loses its own drop slot over scrolled content
- where: src/dnd/paneLayer.ts:30 (paneLayerAt)
- scenario: In a grid with a frozen heading row, scroll vertically until a body cell lies under a frozen heading. Drag that heading and hover back over its original slot where it overlaps the body cell. The helper excludes the heading from the frontmost pass, then returns the covered body cell before checking the held row. The grid probes the body cell instead of translating the pointer through the dragged heading's held slot, which the helper preserves when there is no body cell underneath.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: skipping the source also removes its held occlusion
- confidence: sure

## A tear uses the raw cursor against a destination frame moved by a preview
- where: src/dnd/DragEngine/targets.ts:343 (candidateFor)
- scenario: Drag a tab out of a tear-enabled stack into its floating ancestor while that ancestor is still displaced by a preview or sliding back from one. If its resting left edge is at 100 and its drawn edge at 160, a pointer at 120 hits the target using the mapped point at 180. The tear converts the raw 120 against the drawn edge at 160 and requests a local x of -40 instead of 20, putting the torn tab away from the cursor once the target goes back to its resting position.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/engine.ts
- size: line
- cause: tear discards the hit's mapped point
- confidence: sure

## A pending reparent changes the coordinate chain before the target moves on screen
- where: src/dnd/DragEngine/targets.ts:159 (drawnPoints)
- scenario: With throttled publication, programmatically move a registered nested drop target from container A to B while A is displaying a drag preview that displaces it. Before publication it is still drawn under A, but hit testing follows B and skips A's child-point conversion. The displaced target is missed at its resting slot or claims a hover in its displaced slot. The conversion should follow the ancestry responsible for the registered target's drawn geometry during the publication gap.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: truth ancestry applied to published geometry
- confidence: likely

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

<!-- done: 4 findings, files read: 19 -->
