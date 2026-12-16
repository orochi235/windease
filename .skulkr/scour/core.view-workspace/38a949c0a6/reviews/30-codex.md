## Importing core reads browser storage
- where: src/trace.ts:134 (readInitialConfig)
- scenario: Import the core entry point in a browser with no trace global or environment setting → the module initializer reads browser localStorage, crossing the core's DOM boundary merely to load Store or a strategy.
- evidence: read
- severity: low
- fix: src/index.ts
- size: design
- cause: browser trace bootstrap in core
- confidence: sure

## A rotated frame loses a descendant's scale when measuring its box
- where: src/view-dom.ts:435 (contentRectMapper.mapElement)
- scenario: Place a 100 px wide Workspace root with CSS scale 2 inside a Workspace rotated 90 degrees → the mapper recovers the center but returns the unscaled width of 100 and moves its left edge 50 layout pixels inward. The seam budget and position should use the 200 px extent in workspace coordinates, as they do with the same root in an unrotated workspace.
- evidence: read
- severity: medium
- size: function
- cause: inverse transforms applied only to the center
- confidence: sure

## A fit observer reports a measured size for a frame with no layout box
- where: src/view-dom.ts:339 (contentBoxSize)
- scenario: Mount an observed 400 by 300 px frame inside a display:none tab, with a designed viewport of 800 by 600 → the frame can still resolve its fixed CSS dimensions despite zero client dimensions and no box. The synchronous report returns scale 0.5 until the observer corrects it. A frame with no measurement should start at identity.
- evidence: read
- severity: low
- size: function
- cause: computed dimensions accepted without checking for a layout box
- confidence: sure

## Workspace seams for the same root pair share an ID across axes
- where: src/workspace.ts:83 (seamId)
- scenario: Declare a horizontal and vertical seam between the same two partially overlapping workspace roots, such as two floating panes offset on both axes. Both projections overlap, so arrangement emits two handles with one ID. Dragging the vertical handle resolves to the first horizontal seam and consumes dx or ignores an event carrying only dy. Each emitted seam needs an identity that resolves to its own axis.
- evidence: read
- severity: medium
- fix: src/workspace.test.ts
- size: function
- cause: seam identity omits the axis
- confidence: sure

## The headless workspace emits resize handles outside the supplied clips
- where: src/workspace.ts:480 (arrangeWorkspace)
- scenario: Pass full root boxes and narrower clips for two roots inside overflow frames, with the seam outside their common visible region. Arrangement still emits a resize handle and dispatch and bury validation still accept it. The React adapter removes that handle in a second pass, while the headless path exposes it. Reveal already checks its clip in core.
- evidence: read
- severity: medium
- fix: src/react/Workspace.tsx
- size: function
- cause: resize and bury geometry omit the handle clip
- confidence: sure

## A root can be resized by a workspace before it has been shown
- where: src/workspace.ts:209 (resolveSeam)
- scenario: Register two roots and supply both boxes while one root is still mounted and waiting for showNode. The workspace can emit a seam and dispatch its drag into the mounted root's hints, although the mounted root is not yet visible. The same lifecycle state makes that root ineligible for workspace zoom.
- evidence: read
- severity: low
- size: function
- cause: seam endpoints exclude only hidden nodes
- confidence: sure

## Files read

src/test-utils/record-events.ts
src/trace.ts
src/turn-dom.ts
src/view-dom.ts
src/view.ts
src/workspace.ts

<!-- done: 6 findings, files read: 6 -->
