## Importing the core reads browser storage
- where: src/trace.ts:114 (readInitialConfig)
- scenario: A browser app imports the core with no explicit trace override → module initialization reads localStorage and can enable trace logging from a persisted browser preference. Core initialization should leave browser storage access to an adapter.
- evidence: read
- severity: medium
- fix: src/trace.ts, browser trace adapter
- size: design
- cause: browser trace configuration discovered in core
- confidence: sure

## A rotated ancestor makes pointer conversion report the wrong layout point
- where: src/view-dom.ts:63 (layoutPointIn), src/view-dom.ts:52 (elementScale)
- scenario: Put an interactive grid inside a card turned 90 degrees using the documented strip turn. On a 200×100 grid, a 20px move along its local horizontal axis becomes a vertical move on screen. The adapter derives scales of 0.5 and 2 from the enclosing rectangle and cannot map that move back to the grid's horizontal axis, so a cursor-based cell target can select the wrong cell.
- evidence: read
- severity: medium
- fix: src/view-dom.ts, src/dnd/DragController.ts, src/react/AffordanceHandle.tsx, src/react/RevealHandle.tsx
- size: design
- cause: axis-aligned bounding box used as a transform
- confidence: sure

## Seams on different axes can share an ID and dispatch to the wrong seam
- where: src/workspace.ts:81 (seamId), src/workspace.ts:353 (dispatchWorkspaceSeam)
- scenario: Two overlapping root boxes in a host-arranged workspace declare both horizontal and vertical resize seams for the same pair. Both affordances receive the same ID. The dispatcher resolves either handle to the first declaration, so dragging the vertical handle with only a y delta cannot resize height when the horizontal declaration is first.
- evidence: read
- severity: low
- size: design
- cause: seam identity omits axis
- confidence: sure

## Hiding one neighbor releases a size that another visible seam still uses
- where: src/workspace.ts:312 (arrangeWorkspace)
- scenario: A full-height left sidebar shares horizontal seams with two roots stacked on the right, and both seams size the sidebar. Hide the upper-right root. The lower seam is still rendered and dispatches width changes, but the hidden neighbor sets fill.w and the cleanup discards every width written by the remaining seam. The sidebar still has a neighbor to take the rest of the width, and dragging that seam should continue resizing the sidebar.
- evidence: read
- severity: medium
- size: function
- cause: any hidden neighbor suppresses size for the entire axis
- confidence: sure

## A later seam can override the stricter limit on a shared root width
- where: src/workspace.ts:318 (arrangeWorkspace), src/workspace.ts:365 (dispatchWorkspaceSeam)
- scenario: A full-height left sidebar shares horizontal seams with two roots stacked on the right, both sizing the sidebar. Each pair has 600px of width. The upper neighbor has a 300px minimum and the lower has a 100px minimum. A stored sidebar width of 400px yields a 300px width from the upper seam and 400px from the lower one. With the lower seam listed last, the workspace applies 400px and its upper seam announces a different position. The shared width must respect both visible neighbors' bounds.
- evidence: read
- severity: medium
- size: design
- cause: seam bounds and writes are resolved per pair despite a shared size
- confidence: sure

## A headless workspace can emit and dispatch seams for roots outside the workspace
- where: src/workspace.ts:127 (resolveSeam), src/workspace.ts:220 (revealAffordance)
- scenario: A headless host removes a root from a workspace's roots list while keeping it registered in the store and measured in a shared rect map. While the old seam declaration is still present, arrangeWorkspace still emits that seam, and dispatchWorkspaceSeam can change the out-of-workspace root's hints. Once either endpoint leaves the workspace, the seam should no longer appear or write sizes.
- evidence: read
- severity: medium
- size: function
- cause: seam endpoints validated against the store but not workspace membership
- confidence: sure

## A mounted root can zoom over visible roots before it is shown
- where: src/workspace.ts:253 (zoomedOf)
- scenario: Register a new workspace root with hints.zoom while leaving it mounted until the host calls showNode. With an existing visible root, arrangeWorkspace chooses the mounted root as zoomed and withholds the visible root immediately. Automatic and explicit zoom should only select a shown root.
- evidence: read
- severity: medium
- size: function
- cause: zoom checks for absence of hidden state instead of visible state
- confidence: sure

## A bordered drop target shifts cursor-based grid cell selection
- where: src/view-dom.ts:63 (layoutPointIn)
- scenario: Use a grid with cell drops on a positioned container with an 8px left border and 100px columns. Click or drag at layout x=97 inside the first column. The adapter subtracts the border-box edge, returning x=105 at scale 1, and the grid can target the second column. The conversion must use the layout origin inside the border.
- evidence: read
- severity: medium
- size: function
- cause: border-box origin used for positioned layout coordinates
- confidence: sure

## A shared resize seam can resize a locked root indirectly
- where: src/workspace.ts:111 (resizeLocked), src/workspace.ts:353 (dispatchWorkspaceSeam)
- scenario: A full-height left sidebar shares horizontal seams with two roots stacked on the right, and both seams size the sidebar. Lock the upper-right root on resize. Its own handle is gone, but dragging the lower handle still widens the sidebar and narrows the locked upper-right root in the host's shared column. Both handles control the same width and should honor that lock.
- evidence: read
- severity: medium
- size: design
- cause: lock validation checks only the dispatched seam's two endpoints
- confidence: sure

`src/throttle.ts` does not exist at frozen commit `f3ca269c58cc15621038c8d5c6a384ca889569a3`. The files under `src/throttle/` were outside the supplied list.

## Files read

src/test-utils/record-events.ts
src/trace.ts
src/turn-dom.ts
src/view-dom.ts
src/view.ts
src/workspace.ts

<!-- done: 9 findings, files read: 6 -->
