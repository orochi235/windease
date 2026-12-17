## Importing core tracing reads browser storage
- where: src/trace.ts:128 (readInitialConfig)
- scenario: Import the core in a browser with no trace environment override. Module initialization checks window and calls localStorage.getItem, crossing the core's DOM boundary even when tracing is disabled.
- evidence: read
- severity: medium
- fix: CLAUDE.md, src/index.ts
- size: design
- cause: browser configuration in a core module initializer
- confidence: sure

## Store-state snapshots skip pending deletions from the published view
- where: src/test-utils/store-state.ts:38 (captureStoreState)
- scenario: Flush a node into a throttled store's published view, unregister it, and capture state before its deletion publishes. The node is still in store.nodes and getPending(id) can report its deletion, but the helper builds pending entries exclusively from nodesTruth, where the ID is already gone. An equality assertion cannot check that pending episode's metadata.
- evidence: read
- severity: low
- size: function
- cause: pending IDs sourced only from truth
- confidence: sure

## Fixed-position geometry treats a transform on an ordinary inline as a containing block
- where: src/view-dom.ts:44 (establishesPositionedBlock)
- scenario: Wrap a fixed workspace root in a span styled with transform: scale(2), inside an overflow-hidden frame. The ordinary inline span ignores the transform for layout, so the viewport-fixed root can escape that overflow frame. Workspace's fixed-block search stops at the span and wrongly clips the root's seam to the frame.
- evidence: read
- severity: medium
- fix: src/react/Workspace.tsx, src/dnd/DragController.ts
- size: function
- cause: containing-block detection checks the declaration without checking whether it applies to the box
- confidence: sure

## A collapsed layout box loses its ancestor transform gain
- where: src/view-dom.ts:121 (measuredScale)
- scenario: Measure a zero-width, zero-height box under transform: scale(2). elementScale returns { x: 1, y: 1 } before reading the transform, although its contract uses the available transform gain on unmeasured axes. A binding converting pointer travel from that box sees 20 layout pixels for a 20-screen-pixel move instead of 10.
- evidence: read
- severity: low
- size: function
- cause: early identity fallback skips transform composition
- confidence: sure

## Fitting to an SVG frame starts without its available dimensions
- where: src/view-dom.ts:382 (contentBoxSize)
- scenario: Call the exported observeFit on an SVG group whose graphics span a 300-by-200 box, with a 150-by-100 viewport. The group has a graphics bounding box but zero client dimensions and auto CSS width/height. The synchronous callback reports identity instead of a 2x fit until ResizeObserver delivers the SVG bounding box.
- evidence: read
- severity: low
- size: function
- cause: initial fit relies on HTML client box or pixel CSS dimensions
- confidence: sure

## Nested preserved 3D rotations can reverse the local X direction undetected
- where: src/view-dom.ts:263 (linearTransform)
- scenario: Put a drop frame with rotate: y 60deg inside a parent with rotate: y 60deg and transform-style: preserve-3d. In the orthographic screen projection the combined 120-degree rotation reverses X. The helper multiplies only the two projected 2D matrices, whose X gains are both positive, so elementTransform recovers a positive gain from the measured width and layoutPointIn maps a drop from the wrong edge.
- evidence: read
- severity: medium
- size: function
- cause: 3D ancestor transforms are projected before composition
- confidence: sure

## Overlapping frame clips can erase a seam across an exposed gap
- where: src/workspace.ts:344 (workspaceAffordanceClip)
- scenario: Place the left root at x=0..100 and the right root at x=120..220, at the same height, with overflow frame clips of x=0..130 and x=120..220 respectively. Both facing edges are exposed. The seam is centered at x=110, but the clip intersection x=120..130 has positive width, so the gap bridge is skipped and the handle disappears.
- evidence: read
- severity: medium
- size: function
- cause: gap detection uses overlap of the frame clips instead of exposure of the root edges
- confidence: sure

## Seams on different axes for the same pair dispatch to the first axis
- where: src/workspace.ts:81 (seamId)
- scenario: Declare x and y seams between the same two diagonally overlapping workspace roots. Both have positive cross overlap and arrangeWorkspace emits both handles with the same ID. A y drag from the second handle resolves the first x seam in dispatchWorkspaceSeam, so it ignores dy or changes the width if dx was supplied too.
- evidence: read
- severity: medium
- fix: src/react/Workspace.tsx, src/workspace.test.ts
- size: function
- cause: seam identity omits axis
- confidence: sure

## A reveal band can extend outside its anchor root
- where: src/workspace.ts:461 (revealAffordance)
- scenario: With overshoot 'hide', hide the left root and leave a 2px-wide visible neighbor, as can happen in a narrow workspace with zero minimum sizes. With the default 4px seam thickness, the reveal band extends 2px past the neighbor and intercepts pointer input outside it. An omitted clip is documented to mean the entire measured box, but this reveal applies no clip in that case.
- evidence: read
- severity: low
- size: function
- cause: reveal band thickness exceeds the anchor extent
- confidence: sure

## Files read

src/test-utils/record-events.ts
src/test-utils/store-state.ts
src/trace.ts
src/turn-dom.ts
src/view-dom.ts
src/view.ts
src/workspace.ts

<!-- done: 9 findings, files read: 7 -->

