## Browser trace overrides are ignored in a renderer with Node integration
- where: src/trace.ts:107 (readInitialConfig)
- scenario: In an Electron renderer with Node integration and no WINDEASE_TRACE environment variable, the host sets window.WINDEASE_TRACE = 'dnd' before importing windease. The Node version check skips the browser's documented global switch, so tracing stays off.
- evidence: read
- severity: low
- fix: —
- size: function
- cause: Node detection suppresses the global override along with localStorage
- confidence: sure

## Individual CSS scale reflections reverse the workspace drag mapping
- where: src/view-dom.ts:103 (linearTransform)
- scenario: A Workspace sits under an ancestor styled with the CSS longhand scale: -1 1. Computed transform remains none, and the bounding box gives only an unsigned width. Dragging its seam right therefore increases the layout x coordinate when it should decrease it. The same missing sign mirrors the measured positions of the roots used to place the handle.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: transform composition omits the individual CSS transform properties
- confidence: sure

## A boxless ancestor can inject a reflection that the browser never renders
- where: src/view-dom.ts:103 (linearTransform)
- scenario: A workspace is wrapped in a shared wrapper styled with display: contents and transform: scaleX(-1). The wrapper creates no box and applies no visual reflection, but the composed matrix gives the workspace a negative x scale. Its seams are placed and dragged in the wrong direction even though the rendered workspace is unreflected.
- evidence: read
- severity: low
- fix: —
- size: function
- cause: composition uses transforms on ancestors without transformable boxes
- confidence: sure

## Workspace seams on different axes share the same dispatch ID
- where: src/workspace.ts:81 (seamId)
- scenario: A host overlaps two roots at a corner and supplies both an x and a y seam between them, with the same before and after order. The rectangles overlap on both cross axes, so both seams are emitted. They have the same ID, and dispatch finds the first seam even for a drag on the second. A pure y drag writes no size if the x seam comes first.
- evidence: read
- severity: low
- fix: src/workspace.test.ts
- size: function
- cause: seam identity omits its axis
- confidence: sure

## A saved workspace size can keep overflowing a narrowed frame
- where: src/workspace.ts:208 (resolveSeam)
- scenario: Use the README's flex row with a fixed-width sidebar and a flexible main area. Drag the sidebar to 320px, then narrow the row to 250px. Once main shrinks to zero, the measured sidebar is still 320px because its inline width cannot flex. The two root widths sum to 320px, so the saved width remains 320px and the sidebar keeps overflowing. The documented behavior holds the applied size to the available room and restores the saved width when space returns.
- evidence: read
- severity: medium
- fix: src/react/Workspace.tsx
- size: design
- cause: the sum of the root boxes is treated as available space even when they overflow
- confidence: sure

## A workspace applies a size below the root floor when the seam range is impossible
- where: src/workspace.ts:437 (arrangeWorkspace)
- scenario: A sidebar has a saved width of 240px and a 200px floor. Its flexible neighbor has a 200px floor. Narrow the combined space to 320px. The seam correctly has no attainable range, but the result sets the sidebar to 120px, taking it below its own floor. The root layout should handle the infeasible range without issuing a size that violates that root's minimum.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: arrangement collapses the minimum to the impossible maximum
- confidence: sure

## One failing easing callback stalls every turn on the RAF driver
- where: src/turn-dom.ts:24 (driveWithRaf)
- scenario: A host starts two animated turns. One uses an easing callback that throws when its host-provided curve is unavailable. The frame clears its pending handle before calling tick, so the exception skips scheduling the next frame and strands the other turn along with the failed one. Starting a fresh turn is needed to wake the driver.
- evidence: read
- severity: low
- fix: src/store/turn.ts
- size: function
- cause: frame scheduling depends on all easing callbacks returning normally
- confidence: sure

## A dock that no longer shares the sidebar edge can freeze its remaining seam
- where: src/workspace.ts:120 (resizeLocked)
- scenario: Declare horizontal seams from a sidebar to a main pane and a dock, both sizing the sidebar. At a responsive breakpoint move the resize-locked dock below the row so its measured rect no longer overlaps the sidebar vertically. The dock's seam disappears and stops imposing size limits, but its lock still removes the working sidebar-to-main seam and refuses drags on it. The remaining seam can resize the sidebar without resizing the dock.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: the resize lock group includes seams whose measured endpoints no longer share an edge
- confidence: sure

## Files read

src/test-utils/record-events.ts
src/trace.ts
src/turn-dom.ts
src/view-dom.ts
src/view.ts
src/workspace.ts

`src/throttle.ts` is absent from the frozen commit. Its contents were split into `src/throttle/` before this commit.

<!-- done: 8 findings, files read: 6 -->
