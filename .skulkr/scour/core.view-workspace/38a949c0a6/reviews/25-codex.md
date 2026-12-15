## Restoring a spy can silently stop an active event recorder
- where: src/test-utils/record-events.ts:36 (recordEvents)
- scenario: Spy on a fresh store's emit, start recording node.registered, restore the spy while the recorder is still active, then register a node. Spy restoration puts the original emit back, so the recorder misses the event until another call to recordEvents happens to reinstall forwarding. An active recorder should capture through stop().
- evidence: read
- severity: medium
- fix: src/store/events.ts
- size: design
- cause: capture depends on retaining a replaceable emit method
- confidence: sure

## Core tracing reads browser globals at module import
- where: src/trace.ts:127 (readInitialConfig)
- scenario: Import the core in a browser with no environment override. The module probes window and reads the document realm's localStorage before any binding runs. Browser configuration should enter through an adapter while the core stays DOM-independent.
- evidence: read
- severity: low
- size: design
- cause: browser configuration bootstrap lives in the core trace module
- confidence: sure

## A rotated flow container draws its split preview over the wrong area
- where: src/view-dom.ts:365 (contentRectMapper)
- scenario: Rotate a flow Container by 45 degrees and drag a split onto a 100 by 100 child. FlowSplitPreview passes the child's screen-space bounding box to the mapper. Inverting that 141 by 141 bounding box and taking its bounds again returns a 200 by 200 local box. The preview should cover the original 100 by 100 pane, which requires preserving its corners or measuring in local space.
- evidence: read
- severity: medium
- fix: src/react/Container.tsx, src/react/Workspace.tsx
- size: design
- cause: taking axis-aligned bounds before inversion loses the original corners
- confidence: sure

## Nested 3D rotations produce the wrong layout point
- where: src/view-dom.ts:185 (linearTransform)
- scenario: In a preserve-3d hierarchy, rotate a parent by 60 degrees around Y and its grid by −60 degrees around Y, with a 30-degree Z rotation on an outer ancestor. The two Y rotations cancel for the drawn grid. The mapper discards Z before composition, compressing the grid's X axis by 0.25 before applying the outer rotation. Fitting the resulting bounding box to the measured width and height cannot remove that directional compression, so a screen point can map to the wrong drop cell.
- evidence: read
- severity: low
- size: design
- cause: each transform is projected into two dimensions before composition
- confidence: sure

## A zero-floor root loses its seam before the hide can commit
- where: src/workspace.ts:303 (constrainSeam)
- scenario: Put an ordinary flex sidebar with no minimum next to a main root and set overshoot: 'hide'. Drag the sidebar to zero width, then pause with the pointer still down. Once ResizeObserver reports width zero, hasVisibleEndpoints becomes false, the seam disappears, and canCommitWorkspaceBury also refuses it. The sidebar remains lifecycle-visible at zero width, so it gets no reveal handle and cannot be dragged open. The seam needs to remain usable at the zero floor, including for a reverse drag or a hide on release.
- evidence: read
- severity: medium
- size: function
- cause: zero main-axis size is treated as proof that the seam is unavailable
- confidence: sure

## Perpendicular seams for the same two roots route to the first axis
- where: src/workspace.ts:81 (seamId)
- scenario: In a workspace with two staggered, overlapping roots, declare an x seam and a y seam between the same ordered pair. Both boxes share extent on both axes, so arrangeWorkspace emits two handles with the same ID. If the x seam is declared first, dragging the y handle resolves to the x seam and reads dx instead of dy. A vertical drag should resize the height independently.
- evidence: read
- severity: low
- size: function
- cause: seam identity omits the axis
- confidence: sure

## A clipped reveal can suppress the only visible way to reopen a root
- where: src/workspace.ts:479 (arrangeWorkspace)
- scenario: A full-height sidebar shares hide seams with two stacked neighbors. Put the first neighbor inside an overflow frame and scroll its box out of that frame while the box still lies within the workspace bounds. Hide the sidebar. The first neighbor's positive measured box wins the core's per-root reveal deduplication, then Workspace clips that handle away. The second neighbor is visible but gets no reveal handle. Reveal selection should consider whether the candidate can actually be drawn.
- evidence: read
- severity: medium
- fix: src/react/Workspace.tsx
- size: design
- cause: reveal candidates are deduplicated before clipping
- confidence: sure

## Files read

src/test-utils/record-events.ts
src/trace.ts
src/turn-dom.ts
src/view-dom.ts
src/view.ts
src/workspace.ts

<!-- done: 7 findings, files read: 6 -->
