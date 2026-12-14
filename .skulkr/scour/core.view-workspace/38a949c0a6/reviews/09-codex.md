## Importing core tracing reads browser storage
- where: src/trace.ts:113 (readInitialConfig)
- scenario: Import the core in a browser without an explicit trace override → module initialization reads window-local storage for windease.trace. The repository's core boundary requires browser-specific reads to live in adapters.
- evidence: read
- severity: low
- fix: src/trace.ts, src/trace-dom.ts
- size: function
- cause: browser configuration discovery in the core module initializer
- confidence: sure

## Scrolling the layout element offsets drop coordinates from their cells
- where: src/view-dom.ts:67 (layoutPointIn)
- scenario: Render a grid Container with overflow auto on the container itself and cell drops enabled. Scroll it down 100 layout pixels and hover 20 layout pixels inside its top border → useDropIntentTarget sends y=20 to cellAt even though the pointer is over layout y=120. The same conversion supplies the drop-preview cursor. The conversion should add the target element's own scroll after converting from screen pixels.
- evidence: read
- severity: medium
- fix: src/view-dom.ts
- size: line
- cause: omitted local scroll offset
- confidence: sure

## Width fitting falls back to identity for a frame with a measured width
- where: src/view.ts:33 (fitScale), src/view.ts:42 (fitView)
- scenario: Call observeFit with width mode on a 400px-wide empty auto-height host and an 800×600 viewport, or pass those dimensions to fitView directly → the frame's zero height forces scale 1 and an 800px box. Width mode should use the available width and return scale 0.5 at the top edge.
- evidence: read
- severity: medium
- fix: src/view.ts
- size: function
- cause: width mode shares contain mode's height guard
- confidence: sure

## The frozen identity view is exposed as writable
- where: src/view.ts:20 (IDENTITY_VIEW)
- scenario: Initialize a local view from the exported identity and assign view.x = 10 to pan it → TypeScript accepts the assignment and the ES module throws because the object is frozen. The exported type should express that its fields are readonly.
- evidence: read
- severity: low
- fix: src/view.ts
- size: design
- cause: mutable type assertion on a frozen object
- confidence: sure

## A stale reveal can reopen a root after a related resize lock takes effect
- where: src/workspace.ts:132 (canCommitWorkspaceReveal)
- scenario: A sidebar sizes its width against two stacked neighbors, A and B. Hide A, leaving a reveal handle for A, and arm the handle. In a throttled Store, lock B against resize and release before the lock publishes → the commit checks only the sidebar and A, so A reopens. The arrangement path checks B too because both seams control the same sidebar width, so the live lock should prevent the reveal.
- evidence: read
- severity: medium
- fix: src/workspace.ts, src/react/Workspace.tsx
- size: function
- cause: reveal commit checks only the selected seam
- confidence: sure

## Horizontal and vertical seams between the same roots share a drag ID
- where: src/workspace.ts:81 (seamId), src/workspace.ts:432 (dispatchWorkspaceSeam)
- scenario: Declare both x and y seams for two overlapping root boxes whose horizontal and vertical spans intersect → arrangeWorkspace emits two handles with the same ID. Drag the y handle and dispatch resolves the x seam if it was declared first, so the height stays unchanged and diagonal movement can change the width. Each axis should resolve its own seam.
- evidence: read
- severity: low
- fix: src/workspace.ts
- size: line
- cause: seam identity omits the axis
- confidence: sure

## A seam drag can move a pane opposite to the pointer
- where: src/workspace.ts:237 (constrainSeam), src/workspace.ts:446 (dispatchWorkspaceSeam)
- scenario: A sidebar starts from a 200px CSS width with no saved hints.size, and the main pane's floor leaves at most 150px for the sidebar in the current window. Move the seam 1px toward widening the sidebar → dispatch clamps 201px to 150px and shrinks it by 50px. A drag outward from beyond the ceiling should leave the seam in place. The reverse case occurs below a floor.
- evidence: read
- severity: medium
- fix: src/workspace.ts
- size: function
- cause: drag clamps the final position without accounting for an out-of-range start
- confidence: sure

<!-- src/throttle.ts is absent at the frozen commit. Commit a2cbc3b split it into src/throttle/ modules, which are outside the listed review scope. -->

## Files read

src/test-utils/record-events.ts
src/trace.ts
src/turn-dom.ts
src/view-dom.ts
src/view.ts
src/workspace.ts

<!-- done: 7 findings, files read: 6 -->
