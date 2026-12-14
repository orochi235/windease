## The core trace module reads browser storage during import
- where: src/trace.ts:111 (readInitialConfig)
- scenario: A browser app imports the core without a trace override, so importing the library calls localStorage.getItem. The core boundary requires this browser I/O to live in an adapter.
- evidence: read
- severity: low
- fix: src/index.ts
- size: function
- cause: browser configuration discovery in core initialization
- confidence: sure

## A nested store emission can be recorded ahead of the emission that triggered it
- where: src/test-utils/record-events.ts:29 (recordEvents)
- scenario: A test installs an app-style `node.registered` listener that immediately shows the new root, then starts recording `node.registered` and `node.transitioned`. Registering the root starts the registration emission first, but the earlier listener emits the lifecycle transition before the recorder receives its registration callback. The log puts the transition first despite promising emission order across names.
- evidence: read
- severity: low
- fix: src/events.ts
- size: design
- cause: recording listener delivery order
- confidence: sure

## A nested container under a turned pane distorts drag and drop coordinates
- where: src/view-dom.ts:52 (elementScale), src/view-dom.ts:63 (layoutPointIn)
- scenario: Put a nested container inside a 200×100 strip pane with `hints.turn: 90` and drag a gutter or position a grid drop inside it. The bounding box of a 90°-turned 200×100 element measures 100×200 even at unit scale. The helper infers scales of 0.5 and 2 from those extents, and its point conversion uses the corner of the bounding box as the origin. Screen movement along the pane's local horizontal axis should change its layout x coordinate, but appears as a change in y.
- evidence: read
- severity: medium
- fix: src/react/AffordanceHandle.tsx, src/react/dnd/useDropIntentTarget.ts, src/react/dnd/useDropPreview.ts, src/container-host/dom.ts
- size: design
- cause: axis-aligned bounding-box ratios used as an inverse transform
- confidence: sure

## View helpers expose frozen results with writable types
- where: src/view.ts:20 (IDENTITY_VIEW), src/view.ts:43 (fitView), src/view-dom.ts:3 (UNSCALED)
- scenario: A host obtains an initial view from `fitView` while its frame is still zero-sized, then updates `view.x` to pan. The assignment typechecks, but throws in a module because the empty-frame result is the frozen identity object. The same assignment works after measurement. Likewise, assigning to the result of `elementScale(el)` throws at unit scale and works at ordinary non-unit scales.
- evidence: read
- severity: low
- fix: src/view-dom.ts
- size: design
- cause: frozen objects asserted as mutable types
- confidence: sure

## Two workspace seams can give the same root conflicting sizes
- where: src/workspace.ts:318 (arrangeWorkspace), src/workspace.ts:353 (dispatchWorkspaceSeam)
- scenario: A 200px left sidebar borders two stacked right-hand roots, each with a horizontal seam sizing the sidebar. Each row has 600px to divide, and the top and bottom right roots have 350px and 200px minimum widths respectively. A drag on the lower seam can store a 350px sidebar width. The two seams then independently report 250px and 350px as its effective width, and the last seam declaration decides which width is applied. The top root can lose its minimum width, or the lower handle can report a width the sidebar never reaches.
- evidence: read
- severity: medium
- fix: src/workspace.ts
- size: design
- cause: independent bounds for seams writing the same root axis
- confidence: sure

## Hiding one of several neighbors releases a workspace width still shared with a visible root
- where: src/workspace.ts:313 (arrangeWorkspace)
- scenario: A full-height sidebar borders two stacked right-hand roots, each with a seam sizing the sidebar width. Hide the upper right root while the lower one remains visible and still shares the width. The hidden neighbor marks the sidebar as filling that axis and the final pass deletes its stored layout width, even though the lower seam still needs to divide the space.
- evidence: read
- severity: medium
- fix: src/workspace.ts
- size: function
- cause: fill determined by any hidden neighbor
- confidence: sure

## An impossible resize range causes a workspace to reapply the full saved size
- where: src/workspace.ts:165 (resolveSeam), src/workspace.ts:318 (arrangeWorkspace)
- scenario: A sidebar has a saved width of 500px and a 200px minimum, while the main area has a 300px minimum. Narrow the workspace until the two measured widths total less than 500px. The range becomes infeasible, so arrangement drops the seam and switches from a clamped sidebar width back to the full 500px saved width. Narrowing the window can therefore grow the sidebar and push the main area out of view, even though the saved size is documented as being held to the available room.
- evidence: read
- severity: medium
- fix: src/workspace.ts
- size: function
- cause: infeasible geometry treated as missing measurement
- confidence: sure

## A border on a container offsets grid drop coordinates
- where: src/view-dom.ts:67 (layoutPointIn)
- scenario: Render a grid in a `<Container>` with a 4px border and no padding. Its absolutely positioned panes start at the inner edge of the border, but the drop-cell hit test converts the cursor from the outer edge. At unit scale, a pointer 2px before a column boundary is reported 2px past it and can select the next cell.
- evidence: read
- severity: medium
- fix: src/view-dom.ts
- size: line
- cause: border-box origin used for positioned content
- confidence: sure

## Files read

src/test-utils/record-events.ts
src/trace.ts
src/turn-dom.ts
src/view-dom.ts
src/view.ts
src/workspace.ts

<!-- done: 8 findings, files read: 6 -->
