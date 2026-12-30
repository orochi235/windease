## An unavailable target layer still gets asked to test its geometry
- where: src/dnd/DragEngine/targets.ts:24 (mergedTarget)
- scenario: A headless host registers bounds and a fast containment check for its main view, then registers a second view for the same ID whose present() is false while unmounted. The second view's mayContain reads geometry from its mounted surface. A pointer outside the main view calls the unmounted view's mayContain and can throw, even though its present() already excluded it from the effective registration. The fast check should consult the available view's geometry.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: the broad-phase predicate closes over all layers
- confidence: sure

## A hand-set preview can show a drop that destroys the source
- where: src/dnd/hand-preview.ts:137 (tryHandPreview)
- scenario: A destination strategy's land hook unregisters the arriving pane, such as a drop into a container that consumes its arrivals. The pointer drop rolls back because admitsOutcome checks that the original source still has membership and retains its lifecycle identity. The equivalent ContainerHost.setPreview trial sees no redirect and returns the tree with that pane removed. Skipping accept policies should still preserve the source identity check.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/accept/check.ts
- size: function
- cause: hand preview omits the source settlement check
- confidence: sure

## A dragged frozen corner can probe the neighboring grid cell
- where: src/dnd/paneLayer.ts:40 (paneLayerAt)
- scenario: In a grid with 100px tracks and a 10px gap, put the sticky top-row cell in column 2 before the doubly sticky corner in childOrder. Scroll 80px horizontally and drag the corner. At content x=130 the corner is in front, but the fallback scans the frozen row in child order and returns the column-2 cell, which also covers x=130. cellProbePoint leaves x=130 and probes column 2. Reading the corner's own slot would undo its 80px sticky shift and probe column 1.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: the sticky-source fallback loses the selected pane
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
