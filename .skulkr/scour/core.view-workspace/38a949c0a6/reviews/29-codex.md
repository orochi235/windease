## Importing core reads browser storage
- where: src/trace.ts:134 (readInitialConfig)
- scenario: Import windease in a browser tab with no WINDEASE_TRACE override → the core module probes window and synchronously reads localStorage before the caller uses tracing. Repository guidance requires browser reads to be in an adapter.
- evidence: read
- severity: low
- fix: src/index.ts, CLAUDE.md
- size: design
- cause: browser initialization in shared trace module
- confidence: sure

## A rotated frame drops each child's own transform when measuring its local bounds
- where: src/view-dom.ts:422 (contentRectMapper.mapElement)
- scenario: Put two 100px-wide WorkspaceRoot elements in a workspace with a CSS rotation, and scale one root horizontally by 2 about its center. The mapper inverts the child's screen center but returns its untransformed 100px width and puts its edges 50px from that center. Its bounds in the workspace's coordinates are 200px wide, so workspace measurement uses the wrong edges and resize budget. The same child scale is reflected in the result under an unrotated frame.
- evidence: read
- severity: medium
- fix: src/react/view-dom.test.ts
- size: function
- cause: relative transform omitted from the projected child box
- confidence: sure

## A responsive workspace can draw a seam that dispatch resolves to the wrong axis
- where: src/workspace.ts:83 (seamId)
- scenario: Declare both a horizontal and a vertical seam between the same sidebar and main roots, with the horizontal entry first. At a narrow breakpoint CSS puts the sidebar above the main root. Their boxes overlap on x and have no y overlap, so arrangeWorkspace emits just the vertical handle. Both declarations have the same ID, so dispatchWorkspaceSeam and canCommitWorkspaceBury find the horizontal declaration first and reject the vertical handle's events when it has no geometry.
- evidence: read
- severity: medium
- fix: src/workspace.test.ts
- size: function
- cause: seam identifiers omit the axis
- confidence: sure

## An armed resize seam can hide a root after scrolling clips away the handle
- where: src/workspace.ts:332 (canCommitWorkspaceBury)
- scenario: In a headless workspace with an overflow frame, arm a hide-enabled seam at the sidebar's floor, then supply the updated clips after scrolling the seam out of view while the roots' measured boxes still overlap on the cross axis. arrangeWorkspace still emits the fully clipped resize affordance, and canCommitWorkspaceBury still permits the stale hide. Under the same clipping change canCommitWorkspaceReveal rejects a stale reveal.
- evidence: read
- severity: medium
- fix: src/workspace.test.ts, src/react/Workspace.tsx
- size: function
- cause: clip checks only applied to reveal affordances
- confidence: sure

## An unrelated hidden root's resize lock suppresses a reveal
- where: src/workspace.ts:118 (resizeLocked)
- scenario: A visible sidebar has two horizontal seams controlling its width, one against the upper main root and one against the lower dock. Hide both neighbors and put a resize lock on the dock. The main root's hide-enabled seam cannot show the main root again, because reveal mode treats the hidden locked dock as sharing the sidebar's width. The dock stays hidden throughout the main root's reveal and holds no edge to resize.
- evidence: read
- severity: medium
- fix: src/workspace.test.ts
- size: function
- cause: reveal mode counts locked hidden neighbors beyond the one being revealed
- confidence: sure

## Files read

src/test-utils/record-events.ts
src/trace.ts
src/turn-dom.ts
src/view-dom.ts
src/view.ts
src/workspace.ts

<!-- done: 5 findings, files read: 6 -->
