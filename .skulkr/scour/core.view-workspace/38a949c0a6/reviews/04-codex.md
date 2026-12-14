## Importing core reads browser storage
- where: src/trace.ts:113 (readInitialConfig)
- scenario: Import core on a browser page with no trace environment value or global override → module initialization reads the page's localStorage even when tracing is disabled, crossing the required DOM adapter boundary. Browser trace configuration should be read at the adapter boundary.
- evidence: read
- severity: low
- fix: src/trace-dom.ts
- size: design
- cause: browser configuration in core module initialization
- confidence: sure

## The recorder can reverse the order of nested events
- where: src/test-utils/record-events.ts:28 (recordEvents)
- scenario: Register a node.registered listener that calls showNode, then record node.registered and node.transitioned and register a node. The earlier listener synchronously emits node.transitioned before the recorder receives node.registered → the log places the transition before registration, despite promising emission order.
- evidence: read
- severity: low
- fix: src/events.ts
- size: design
- cause: using ordinary listener delivery order to record emission order
- confidence: sure

## A rotated ancestor distorts pointer deltas and point coordinates
- where: src/view-dom.ts:53 (elementScale), src/view-dom.ts:68 (layoutPointIn)
- scenario: Put a 200×100 container under a CSS rotate(90deg) and use the built-in drag handles or grid drop targeting → the enclosing screen rectangle is 100×200, so the helper reports scales of 0.5 and 2 and leaves input on the original axes. Dragging along the pane's visual axis moves it incorrectly, and screen points map to the wrong layout cells. The documented consumer-transform path needs to map through the actual transform.
- evidence: read
- severity: medium
- fix: src/react/AffordanceHandle.tsx, src/react/RevealHandle.tsx, src/dnd/DragController.ts, src/react/dnd/useDropIntentTarget.ts
- size: design
- cause: treating the axis-aligned bounding box as a diagonal transform
- confidence: sure

## A seam can write a size the workspace is suppressing
- where: src/workspace.ts:302 (arrangeWorkspace), src/workspace.ts:374 (dispatchWorkspaceSeam)
- scenario: In a three-pane row A–B–C, configure both seams to size B. Hide A so B is marked fill.w. The B–C seam still shows and accepts pointer and keyboard input, writing B's width even though the layout discards it on that axis. The seam fails to move B, and showing A later applies the width from the ineffective drag.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: seam eligibility and dispatch ignore the fill decision
- confidence: sure

## Seams sharing one sized root can override each other's constraints
- where: src/workspace.ts:319 (arrangeWorkspace), src/workspace.ts:367 (dispatchWorkspaceSeam)
- scenario: Place a 200px sidebar beside two vertically stacked 400px roots. Both x seams size the sidebar. The top root has a 350px width floor and the bottom has a 150px floor. Set the sidebar's saved width to 300px. The top seam clamps it to 250px but the bottom seam clamps it to 300px and overwrites the result when declared last. The applied width depends on seam order and can disagree with the top handle's reported position and violate the top root's floor.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: per-seam clamping followed by last-writer-wins assignment
- confidence: sure

## Workspace zoom can withhold the whole workspace for a former root
- where: src/workspace.ts:253 (zoomedOf)
- scenario: Restore a snapshot into the existing store in which a previously zoomed root is now a child, while the host still supplies the workspace IDs and explicit zoom. The store still contains the zoomed ID and its lifecycle is visible, so the workspace withholds its remaining roots. The zoom lookup should require a current root, as normal seam geometry already does. The same issue applies to hint-based zoom.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: zoom checks existence and lifecycle but omits the membership check
- confidence: sure

## The runtime tracing example imports the wrong package
- where: src/trace.ts:8 (module documentation)
- scenario: A user installs windease and copies the runtime tracing example → the import from @windease/core fails module resolution. The published entry point exporting configureTrace is windease.
- evidence: read
- severity: low
- fix: CLAUDE.md
- size: line
- cause: stale package name in the example
- confidence: sure

<!-- src/throttle.ts is absent at the frozen commit. Commit a2cbc3b moved its implementation into src/throttle/. -->

## Files read

src/test-utils/record-events.ts
src/trace.ts
src/turn-dom.ts
src/view-dom.ts
src/view.ts
src/workspace.ts

<!-- done: 7 findings, files read: 6 -->
