## Importing core reads browser globals to configure tracing
- where: src/trace.ts:107 (readInitialConfig)
- scenario: Import the core in a browser without WINDEASE_TRACE in the process environment → module initialization checks window and reads browser localStorage, crossing the core boundary at import time. Browser trace configuration belongs in an adapter.
- evidence: read
- severity: low
- fix: src/trace.ts
- size: design
- cause: browser configuration in a core module initializer
- confidence: sure

## Individual CSS rotate transforms are omitted from projected placement bounds
- where: src/view-dom.ts:125 (linearTransform)
- scenario: Put a 200 × 100 layout host under an ancestor styled with `rotate: 90deg` and project its leftmost pane with elementTransform and transformedPlacementBounds → the ancestor contributes an identity matrix, so the measured 100 × 200 bounding box is interpreted as axis scaling and the pane stays on the left instead of moving to the top.
- evidence: read
- severity: medium
- fix: src/view-dom.ts
- size: function
- cause: computed rotate property omitted from matrix composition
- confidence: sure

## Inline elements can report a scale even when there is no transform
- where: src/view-dom.ts:22 (borderBoxSize)
- scenario: Call the public elementScale helper on an ordinary inline span whose shared CSS sets width to 100px and whose text occupies about 40px → CSS ignores the width for layout, while getComputedStyle still returns 100px. The function reports about 0.4 on x at identity scale, so a caller dividing a drag delta by that scale gets more than twice the motion.
- evidence: read
- severity: low
- fix: src/view-dom.ts
- size: function
- cause: computed width treated as a used size for inline boxes
- confidence: sure

## Two seam axes for the same root pair share a dispatch ID
- where: src/workspace.ts:81 (seamId)
- scenario: A CSS grid places two partially overlapping roots with independent width and height controls. Declare an x seam and a y seam with the same before and after roots → arrangeWorkspace emits two handles with the same ID. A drag on the y handle resolves to the earlier x seam and its vertical delta cannot resize the height.
- evidence: read
- severity: low
- fix: src/workspace.ts
- size: line
- cause: seam identity omits axis
- confidence: sure

## A stored workspace size can exceed the whole available extent
- where: src/workspace.ts:440 (arrangeWorkspace)
- scenario: A sidebar has a stored 360px width and a 320px minimum. Open the saved workspace in a 280px-wide flex row where the main pane is allowed to shrink to zero → the adapter clips the measured total to 280px, but arranging applies 320px to the sidebar because the outer maximum reapplies its floor. The sidebar overflows the row even as subsequent measurements keep reporting the 280px cap. The saved width should be held to available room as documented and retained for when the frame grows.
- evidence: read
- severity: medium
- fix: src/workspace.ts
- size: function
- cause: root floor overrides measured space cap when limits conflict
- confidence: sure

## An unrelated non-overlapping seam can block a hidden root from reopening
- where: src/workspace.ts:125 (resizeLocked)
- scenario: A sidebar has declared x seams to a main pane and a dock. Responsive CSS moves the dock below the sidebar so their boxes no longer overlap, and the dock is resize-locked. The main pane's seam works while it is visible because the non-overlapping dock seam is excluded. Hide the main pane → the reveal path now counts the same dock seam and suppresses the only handle that can reopen main.
- evidence: read
- severity: medium
- fix: src/workspace.ts
- size: function
- cause: reveal lock grouping includes measured seams with no shared edge
- confidence: sure

<!-- src/throttle.ts is absent from the working tree and frozen commit. -->

## Files read
src/test-utils/record-events.ts
src/trace.ts
src/turn-dom.ts
src/view-dom.ts
src/view.ts
src/workspace.ts
<!-- done: 6 findings, files read: 6 -->
