## Importing core reads browser storage to configure tracing
- where: src/trace.ts:128 (readInitialConfig)
- scenario: Import core from a browser app with no trace environment variable or global override → module initialization checks window and reads the document environment's localStorage. Core initialization should stay independent of browser APIs, with the documented browser settings applied through the browser adapter.
- evidence: read
- severity: low
- fix: src/trace-dom.ts
- size: design
- cause: browser bootstrap in core module initialization
- confidence: sure

## Mapping a rotated child's screen rect back to workspace space inflates its size
- where: src/view-dom.ts:365 (contentRectMapper)
- scenario: Mount a workspace inside a frame rotated 45 degrees and measure an aligned 100 by 100 root → its screen AABB is roughly 141 by 141, and inverse-projecting that AABB produces a 200 by 200 layout rect instead of recovering the original box. Workspace uses these sizes and edges to place and constrain its seams.
- evidence: read
- severity: medium
- fix: src/react/Workspace.tsx
- size: design
- cause: inverse projection after flattening corners into a bounding box
- confidence: sure

## Transformed SVG points inherit the HTML ancestor's scale
- where: src/view-dom.ts:231 (elementTransform)
- scenario: Use layoutPointIn on an SVG rect with a 2x axis-aligned transform inside an unscaled HTML wrapper → the transform takes the positive diagonal path, measuredScale walks up to the wrapper, and a 20px displacement from the rect's origin maps to 20 layout units instead of 10.
- evidence: read
- severity: low
- size: function
- cause: SVG ancestor fallback reused for element-local coordinates
- confidence: sure

## Restoring an emitter spy silently stops an active recorder
- where: src/test-utils/record-events.ts:36 (recordEvents)
- scenario: Install the emitter spy before the recorder as in record-events.test.ts, then restore the spy before stopping the recorder and register another node → restoration removes the only forwarding method and the active recorder misses the new event. It should capture until stop is called.
- evidence: read
- severity: medium
- fix: src/store/events.ts
- size: design
- cause: recording depends on a method override another observer owns
- confidence: sure

## Seams between the same roots on different axes dispatch to the first seam
- where: src/workspace.ts:81 (seamId)
- scenario: Place A at (0, 0) and B at (80, 80), both 100 by 100, with an x seam and a y seam from A to B. Both cross-axis overlaps are positive, so arrange emits both handles with the same ID. With x declared first, a vertical drag on the y handle looks up the x seam and uses dx, so it fails to resize height and can resize width.
- evidence: read
- severity: medium
- size: function
- cause: seam identity includes endpoints only
- confidence: sure

## A zero-floor workspace root loses its hide gesture after remeasurement
- where: src/workspace.ts:353 (canCommitWorkspaceBury)
- scenario: Use an overshoot-hide seam on a sidebar with no minSize and a flexing main area. Drag the sidebar past its floor to 0px, pause long enough for layout to measure its 0-width box, then release → constrainSeam rejects the now-zero endpoint, so the release cannot hide the sidebar or restore its previous width. The sidebar remains lifecycle-visible at zero width, with neither an ordinary seam nor a reveal handle.
- evidence: read
- severity: medium
- size: function
- cause: release requires the same positive endpoint geometry as a new gesture
- confidence: sure

## A detached locked neighbor still blocks a workspace reveal
- where: src/workspace.ts:132 (resizeLocked)
- scenario: Declare two horizontal seams sizing a sidebar, one against the main area with overshoot-hide and one against a resize-locked dock. Move the dock to another row so its measured box has no cross-axis overlap with the sidebar. The main seam can still hide the sidebar because resize mode ignores the detached dock. Once hidden, reveal mode counts the same dock's lock unconditionally and provides no handle to show the sidebar.
- evidence: read
- severity: medium
- size: function
- cause: reveal lock grouping includes geometrically detached seams
- confidence: likely

## Files read

src/test-utils/record-events.ts
src/trace.ts
src/turn-dom.ts
src/view-dom.ts
src/view.ts
src/workspace.ts

<!-- done: 7 findings, files read: 6 -->
