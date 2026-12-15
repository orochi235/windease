## Importing the core reads browser storage
- where: src/trace.ts:128 (readInitialConfig)
- scenario: Import the core in a browser with no trace environment variable or window override. Module initialization reads window and calls the DOM Storage API even if the caller only uses the headless store. Browser trace bootstrapping belongs in an adapter under the core boundary.
- evidence: read
- severity: low
- fix: src/trace.ts, src/trace-dom.ts
- size: design
- cause: browser trace bootstrapping in the core module
- confidence: sure

## A rotated workspace maps its roots back to inflated layout boxes
- where: src/view-dom.ts:364 (contentRectMapper)
- scenario: Place a 100×100 root inside a workspace rotated 45 degrees with CSS. Workspace passes the root's axis-aligned 141×141 screen bounding rect to this helper. Applying the inverse to all corners of that bounding rect gives a roughly 200×200 local rect, shifted 50px on both axes, so workspace seams are positioned and constrained using the wrong root geometry. A flow split preview uses the same mapping and can shade an area larger than its pane.
- evidence: read
- severity: medium
- fix: src/view-dom.ts, src/react/Workspace.tsx, src/react/Container.tsx
- size: design
- cause: inverting an axis-aligned bounding box after rotation lost the original corners
- confidence: sure

## Positive SVG transforms use the HTML ancestor's scale for pointer coordinates
- where: src/view-dom.ts:230 (elementTransform)
- scenario: Use an SVG rect at x=0 with CSS scale 2 inside an otherwise unscaled HTML wrapper, and call layoutPointIn on its midpoint. The composed matrix has positive scale 2, but measuredScale uses the nearest HTML element's box and returns 1. The pointer maps to twice the correct local coordinate. This makes the positive-scale path disagree with the reflected SVG path, which measures the SVG box itself.
- evidence: read
- severity: low
- size: function
- cause: HTML ancestor fallback reused for an SVG coordinate frame
- confidence: sure

## Restoring an emit spy silently stops an active recorder
- where: src/test-utils/record-events.ts:36 (recordEvents)
- scenario: Use the spy-before-recorder order already exercised by record-events.test.ts. Record node registration, restore the spy while keeping the recorder active, then register another node before starting any other recorder. Spy restoration removes the installed emit wrapper. The second event never reaches the active recorder, so an assertion that the event was absent can pass incorrectly.
- evidence: read
- severity: low
- size: design
- cause: event capture depends on an emit override that spy restoration removes
- confidence: sure

## The exported identity view permits writes that throw
- where: src/view.ts:20 (IDENTITY_VIEW)
- scenario: Initialize a view from the exported identity constant and set its x offset before passing it to setView. An assignment such as `const view = IDENTITY_VIEW; view.x = 20` typechecks against the exported View type, then throws in an ES module because the object is frozen.
- evidence: read
- severity: low
- size: design
- cause: a frozen export is asserted to have a mutable type
- confidence: sure

## Dragging a workspace root to zero removes its only way back
- where: src/workspace.ts:306 (constrainSeam)
- scenario: Use the README's fixed-width sidebar and flexible main area with the default zero floor. Drag the sidebar to 0px and let the host measure again. The sidebar is still visible in lifecycle terms, but arrangeWorkspace drops the seam and dispatchWorkspaceSeam refuses further motion. With overshoot configured, even an armed release after the new measurement fails canCommitWorkspaceBury, leaving neither a resize seam nor a reveal handle. A root collapsed by this seam needs to remain recoverable through it.
- evidence: read
- severity: medium
- fix: src/workspace.ts, src/react/Workspace.tsx
- size: design
- cause: a seam-owned zero extent is treated as an endpoint clipped out of view
- confidence: sure

## A responsive axis change reuses the old workspace seam ID
- where: src/workspace.ts:81 (seamId)
- scenario: A headless host switches the same sidebar and content roots from columns to rows at a responsive breakpoint. It dispatches a queued drag from the old x seam with both pointer deltas. The old ID resolves to the new y seam and writes a height using dy, although the x seam that emitted the event is gone. If the host declares both axes for the same pair and both geometries resolve, the two handles also share an ID and dispatch always picks the first.
- evidence: read
- severity: medium
- size: function
- cause: seam identity encodes only the endpoint pair
- confidence: sure

## An unrelated locked neighbor can prevent a hidden root from reopening
- where: src/workspace.ts:131 (resizeLocked)
- scenario: Let A size its width against B and C. Hide B on its hide-enabled seam. In a responsive arrangement C is now below A, with no shared vertical extent, and C has lock.resize. The ordinary resize path excludes a measured neighbor with no overlap, and workspaceSizing treats C as detached. The reveal path still counts C, suppressing B's handle and rejecting reveal even though reopening beside A would move no edge of C.
- evidence: read
- severity: medium
- size: function
- cause: reveal lock checks skip the measured overlap check for other visible neighbors
- confidence: sure

## Files read

src/test-utils/record-events.ts
src/trace.ts
src/turn-dom.ts
src/view-dom.ts
src/view.ts
src/workspace.ts

<!-- done: 8 findings, files read: 6 -->
