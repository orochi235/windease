## Importing core tracing reads browser storage
- where: src/trace.ts:134 (readInitialConfig)
- scenario: Import the core package in a browser with no explicit trace configuration → module initialization reads window and calls localStorage.getItem even if the caller never enables tracing. Browser configuration should be read at the adapter boundary so the core has no DOM reads.
- evidence: read
- severity: medium
- fix: src/index.ts, browser adapter entry points
- size: design
- cause: browser configuration discovery in core module initialization
- confidence: sure

## Two seam axes for the same roots share one dispatch ID
- where: src/workspace.ts:81 (seamId)
- scenario: Declare x and y seams between the same two partially overlapping root boxes, with positive overlap on both axes → arrangement emits both handles with the same ID. Dispatching a vertical drag with dy selects the first, horizontal seam and ignores the drag. Each handle should dispatch to its own seam.
- evidence: read
- severity: medium
- fix: src/workspace.test.ts
- size: function
- cause: axis omitted from seam identity
- confidence: sure

## Two saved sidebars can make a workspace alternate widths indefinitely
- where: src/workspace.ts:600 (arrangeWorkspace)
- scenario: Use an 800px flex row with fixed left and right sidebars, seams sizing each sidebar, and a flexible center with a 200px minimum hint. Start at measured widths 200/400/200, then restore saved sidebar widths of 350px each through hints. Arrangement independently allows both 350px widths and leaves the center 100px. At widths 350/100/350, the next arrangement limits both sidebars to 250px, leaving 300px in the center. At widths 250/300/250 both limits become 350px again, so a measuring host such as Workspace alternates between the two layouts. The sidebars should share the 600px budget and settle.
- evidence: read
- severity: high
- fix: src/workspace.test.ts
- size: design
- cause: each rendered seam budgets the same flexible root independently
- confidence: sure

## CSS perspective maps drop coordinates through an affine box
- where: src/view-dom.ts:245 (linearTransform)
- scenario: Put a drop target with rotateY(45deg) under a perspective: 500px ancestor. Its near and far vertical edges have different on-screen heights. The adapter drops the depth components and perspective, then uses the bounding rectangle to fit a constant scale. Near the shorter edge, points outside the actual pane can pass pointInElementBox, and layoutContentPointIn gives incorrect local coordinates for points inside it. Both operations should use the projected box.
- evidence: read
- severity: medium
- fix: src/react/view-dom.test.ts
- size: design
- cause: projective transforms reduced to a two-dimensional affine matrix
- confidence: sure

## A collapsed axis loses inherited CSS zoom
- where: src/view-dom.ts:146 (measuredScale)
- scenario: A live 0px-wide, 30px-tall workspace root is inside an ancestor with zoom: 2. Its rendered height recovers the 2x gain, but its width is zero and the fallback matrix only includes transforms, returning x: 1. layoutPointIn maps a screen offset 20px from its origin to 20 layout pixels on x, when the inherited zoom makes that 10.
- evidence: read
- severity: low
- fix: src/react/view-dom.test.ts
- size: function
- cause: collapsed-axis fallback omits CSS zoom
- confidence: sure

## Pointer hit testing treats gaps between box fragments as part of the element
- where: src/view-dom.ts:409 (pointInElementBox)
- scenario: A DOM host calls observePointer on a span that wraps across two lines, with a short second line. Move the pointer to the blank space to the right of that line, within the width of the first line. The union bounding rectangle contains the pointer and the axis-aligned fast path reports a hit. The host receives a local pointer instead of clearing it outside the element's visible fragments.
- evidence: read
- severity: low
- fix: src/react/view-dom.test.ts
- size: function
- cause: union bounding rectangle substituted for the fragment boxes
- confidence: sure

## Files read
src/trace.ts
src/turn-dom.ts
src/view-dom.ts
src/view.ts
src/workspace.ts

<!-- done: 6 findings, files read: 5 -->
