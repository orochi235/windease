## Pointer tracking loses overflowing panes inside the observed element's shadow root
- where: src/view-dom.ts:405 (pointOnDescendant)
- scenario: Bind the documented observePointer(host, { over: 'panes' }) to an open shadow host whose shadow tree draws a pane past the host's border box. Over the protruding pane, the document hit is retargeted to host. The function only descends through roots containing host, so it rejects the hit as the host itself and clears the layout pointer even though it is over the pane.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: hit testing stops before the observed element's shadow root
- confidence: sure

## Fragmented blocks rotated 45 degrees accept hits in their empty corners
- where: src/view-dom.ts:477 (fragmentBoxSizes), src/view-dom.ts:436 (pointInElementBox)
- scenario: Observe a block that spans two CSS columns under an ancestor rotated 45 degrees. Both projected extent equations are the same. The fallback only measures inline line boxes, so the block's fragments get no recovered sizes. A pointer in a fragment's bounding-box corner, outside the drawn fragment, is then accepted and supplied to the layout.
- evidence: read
- severity: low
- fix:
- size: function
- cause: singular fragment extent calculation falls back to an axis-aligned hit
- confidence: sure

## Dragging a sidebar expanded by the center's ceiling makes both sidebars jump
- where: src/workspace.ts:693 (scaledSiblings), src/workspace.ts:961 (dispatchWorkspaceSeam)
- scenario: In an 800px row with a 450px center ceiling and two sidebars saved at 100px each, arrangement draws both sidebars at 175px. Drag the left seam 10px toward the center. Dispatch saves 185px on the left and leaves 100px on the right because the sibling helper only preserves sizes that were scaled down. The next arrangement redistributes 350px in the ratio 185:100, drawing roughly 227px and 123px. The 10px drag should draw 185px and leave the right sidebar at 175px.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: dispatch preserves sibling shrinkage but drops sibling expansion
- confidence: sure

## Shared ceiling expansion can violate a feasible ceiling in a neighboring row
- where: src/workspace.ts:380 (workspaceSizing)
- scenario: In two 500px rows, put the same tall sidebar A on the left, separate flexible roots F and G in the middle, and sidebars B and C on the right. Start with each sidebar measured and saved at 100px and each middle at 300px. Set F's maximum to 200px and G's minimum to 300px. The ceiling pass raises A and B to 150px each for F. G's projected limits then cap A at 100px and C at 50px using A's projected 150px. Final arrangement draws A/B/C at 100/150/50, leaving F at 250px. A/B/C at 100/200/100 satisfy both rows.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: group projections retain sizes that intersected limits later reduce
- confidence: sure

## Hiding two stacked roots puts their reveal handles on top of one another
- where: src/workspace.ts:749 (revealAffordance)
- scenario: Place two stacked left roots beside one tall flexible root and declare an x seam with overshoot hide for each. Hide both left roots, for example with the host's hide controls. Their reveal handles get the exact same full-height band on the flexible root's left edge. The default workspace renders both, so pointer users can only grab the topmost handle and cannot choose which hidden root to reopen.
- evidence: read
- severity: medium
- fix: src/react/Workspace.tsx
- size: design
- cause: reveal geometry loses the hidden endpoint's cross-axis span
- confidence: sure

## Workspace affordances disagree with dispatch when the host suspends locks
- where: src/workspace.ts:129 (resizeLocked), src/workspace.ts:643 (buryFor)
- scenario: A host uses the documented store.withLocksSuspended to drive a workspace resize on a locked root. Inside the callback, arrangeWorkspace still suppresses its seam because resizeLocked reads the raw lock, but dispatchWorkspaceSeam accepts a drag with the seam ID because its live path uses StoreView.isLocked. A hide-locked endpoint also still omits bury metadata inside the callback. Arrangement and dispatch should both honor the suspension.
- evidence: read
- severity: low
- fix:
- size: line
- cause: raw lock reads bypass the effective lock API
- confidence: sure

## A captured pointer remains active in the clipped-away part of a container
- where: src/view-dom.ts:422 (pointInElementBox)
- scenario: A pane takes pointer capture during a press in a container partly visible inside an overflow-hidden frame. Move the captured pointer beyond the frame while staying within the container's uncut client rect. The move still bubbles through the container and passes the box test, feeding the layout a point where the container is clipped away. Pointer tracking should clear it when it leaves the visible box.
- evidence: read
- severity: low
- fix:
- size: function
- cause: box hit testing omits ancestor clipping
- confidence: sure

## Files read

src/view-dom.ts
src/view.ts
src/workspace.ts

<!-- done: 7 findings, files read: 3 -->
