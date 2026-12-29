## Repeated keyboard resize proposals can grow the focused seam's log without bound
- where: src/react/AffordanceHandle.tsx:328 (AffordanceHandle.reportResize)
- scenario: A strip panel controls placement and declines a resize proposal, for example because the application temporarily freezes its width. Keep focus on the seam and tap the same resize arrow repeatedly. Each tap makes the same proposal from the same stored size. Each keyup merges its handoff into reportedKeys, and drag-log's chain retains all the handoffs while the stored size equals their original value. The gesture survives keyup, so it keeps every duplicate proposal until blur or cancellation, even on a seam that cannot bury.
- evidence: read
- severity: low
- fix: src/drag-log.ts
- size: function
- cause: duplicate unanswered handoffs retained in the cumulative keyboard log
- confidence: sure

## Keyboard window moves go unannounced when a placement owner clamps the proposal
- where: src/react/AffordanceHandle.tsx:150 (writeStands)
- scenario: A desktop window uses onPlacementChange to constrain its position to the application's work area. ArrowRight proposes an eight-pixel move near the edge and the owner applies the four pixels still available. The window and handle move, but the announcement requires every proposed placement value to equal the stored value exactly, so the live region never reports where the pane landed.
- evidence: read
- severity: low
- fix: src/react/AffordanceHandle.tsx, src/drag-log.ts
- size: function
- cause: announcement compares against the proposal instead of the controlled placement answer
- confidence: sure

## A pane suppressed by shadow slot assignment is still counted as drawn
- where: src/react/ParentContext.tsx:339 (useChildRegistry.bind.updateRoots)
- scenario: Portal a declared panel into the light DOM of an open shadow host inside its zone and give its portal wrapper a named slot. When the shadow host removes that slot, the browser stops drawing the panel. The registry still classifies the panel as drawn because its light DOM ancestry reaches the zone. The placed preset consequently retains the panel's strategy rect in the layout it publishes for focus and drop targeting. The same registry already excludes the panel from DOM ordering using flat-tree containment.
- evidence: read
- severity: medium
- fix: src/react/ParentContext.tsx
- size: function
- cause: drawn eligibility uses composed ancestry instead of flat-tree containment
- confidence: sure

## Moving a floating pane emits a resize completion event

- where: src/react/AffordanceHandle.tsx:390 (AffordanceHandle.dispatch)
- scenario: Drag a floatingStrategy pane by its move handle or nudge it with an arrow key, then release. The strategy changes its saved position in container state and leaves the pane's extent alone. The handle treats any strategy state change as a resize, so subscribers receive seam.resized with two empty lists for a move.
- evidence: read
- severity: low
- fix: src/react/AffordanceHandle.tsx
- size: line
- cause: any strategy state change counted as a resize
- confidence: sure

## Files read

src/react/AffordanceHandle.tsx
src/react/Container.tsx
src/react/LayoutContext.tsx
src/react/NodeRenderer.tsx
src/react/ParentContext.tsx
src/react/Provider.tsx

<!-- done: 4 findings, files read: 6 -->
