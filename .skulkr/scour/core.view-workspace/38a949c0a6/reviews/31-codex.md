## Importing core tracing in a browser reads browser storage
- where: src/trace.ts:128 (readInitialConfig)
- scenario: Import core into an ordinary browser with no trace environment variable or global override → module initialization probes window and calls localStorage.getItem, despite the core's DOM-independent boundary.
- evidence: read
- severity: low
- fix: src/index.ts, src/trace-dom.ts
- size: design
- cause: Browser configuration is read during core module initialization
- confidence: sure

## Workspace resize and hide accept stale gestures after the seam is fully clipped
- where: src/workspace.ts:545 (dispatchWorkspaceSeam)
- scenario: A headless or custom workspace starts a drag, then updates clips when an overflow frame scrolls the seam entirely out of view. The roots still overlap in rects. A queued drag still changes hints.size, and a pending hide at the floor still passes canCommitWorkspaceBury at src/workspace.ts:349. The workspace uses the same clip input to reject a stale reveal after its handle disappears.
- evidence: read
- severity: medium
- fix: src/react/Workspace.tsx
- size: function
- cause: Resize geometry and revalidation ignore the handle clip
- confidence: sure

## Workspace seams on different axes reuse the same affordance ID
- where: src/workspace.ts:83 (seamId)
- scenario: An overlapping pair of root boxes has a declared x seam and a y seam, with x first → arrangeWorkspace emits both with the same ID. A dy-only drag on the y handle resolves the x seam and is ignored, and a diagonal drag can resize the width instead of the height.
- evidence: read
- severity: medium
- fix: src/workspace.test.ts, src/react/Workspace.test.tsx
- size: design
- cause: Seam identity omits the axis
- confidence: sure

## Mapping an element under a rotated frame loses the element’s own scale
- where: src/view-dom.ts:422 (contentRectMapper.mapElement)
- scenario: Put a 100px-wide workspace root with transform: scale(2) inside a workspace rotated 15deg → mapping the root recovers its center but reports width 100px rather than its 200px extent in workspace pixels. The workspace uses that box to place its seams and determine the resize budget.
- evidence: read
- severity: medium
- size: function
- cause: The rotated-frame branch substitutes the child’s untransformed border box
- confidence: sure

## Fitting a hidden frame can produce a zoom before it has a layout box
- where: src/view-dom.ts:333 (contentBoxSize)
- scenario: Call observeFit on a frame with display:none and declared dimensions 800.25px by 600.25px → the client dimensions are zero, but the scrollbar estimate subtracts only 800px and 600px. The initial callback receives a view fitted to a 0.25px square instead of the identity view for an unmeasured frame.
- evidence: read
- severity: low
- size: function
- cause: CSS lengths are used without checking whether the element generates a box
- confidence: likely

## Composed 3D rotations can reverse a drop axis that the pointer mapping keeps positive
- where: src/view-dom.ts:185 (linearTransform)
- scenario: Put a drop target on a panel rotated 60deg around Y inside a parent also rotated 60deg around Y with transform-style: preserve-3d. The combined rotation is 120deg, so the panel's local x axis runs right to left. Taking the 2D part of each transform before multiplying gives positive x, and layoutContentPointIn maps pointer positions to the opposite side of the panel.
- evidence: read
- severity: low
- size: design
- cause: Each transform loses its depth components before composition
- confidence: sure

## Files read

src/test-utils/record-events.ts
src/trace.ts
src/turn-dom.ts
src/view-dom.ts
src/view.ts
src/workspace.ts

<!-- done: 6 findings, files read: 6 -->
