## Importing the headless core reads browser storage
- where: src/trace.ts:113 (readInitialConfig)
- scenario: Import the core in a browser without an explicit trace global. Module initialization accesses localStorage even if the caller only uses headless store and layout APIs. Browser storage belongs in a DOM adapter under the repository's core boundary.
- evidence: read
- severity: low
- fix: CLAUDE.md
- size: design
- cause: browser trace discovery at core module initialization
- confidence: sure

## Reflected containers map pointer movement in the wrong direction
- where: src/view-dom.ts:51 (elementScale)
- scenario: Apply an axis-aligned CSS scaleX(-1) to a container. A pointer moving right moves toward smaller local x coordinates, but the bounding-width ratio is positive. Affordance dragging receives a positive x delta and layoutPointIn also reports x from the wrong edge.
- evidence: read
- severity: low
- fix:
- size: function
- cause: unsigned bounds ratio loses reflection
- confidence: sure

## A scrolled layout box reports the cursor in viewport coordinates
- where: src/view-dom.ts:67 (layoutPointIn)
- scenario: Render a grid container with a fixed height, CSS overflow auto on its own box, and cell drops enabled. Scroll that box down 200 layout pixels and point 20 pixels below its inside top edge. The grid's cellAt path passes 20 to the strategy, so it targets a row near the top of the grid instead of the row at layout y=220. An external scroller already moves the measured box on screen, so the missing offset here is the layout element's own scroll.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: viewport-relative point omits the box's own scroll offset
- confidence: sure

## A stale workspace reveal can bypass a shared resize lock
- where: src/workspace.ts:132 (canCommitWorkspaceReveal)
- scenario: Put one sidebar beside two stacked roots and declare two x seams that both size the sidebar. Hide the upper root, then start revealing it. In a throttled store, lock the lower root against resizing before releasing the reveal and before the lock publishes. Arrangement would suppress both handles with that lock, but the release checks only the sidebar and upper root and shows the upper root anyway.
- evidence: read
- severity: medium
- fix: src/react/Workspace.tsx
- size: function
- cause: reveal commit drops the seam group used for the render-time lock check
- confidence: sure

## Orthogonal workspace seams between the same roots share one handle ID
- where: src/workspace.ts:81 (seamId)
- scenario: A host places a floating root diagonally over another so their x and y ranges overlap, and declares both an x seam and a y seam for the pair. Arrangement emits both handles with the same ID. Dispatching the y handle's drag resolves the first declaration, so it writes width from dx or does nothing for a purely vertical movement instead of writing height from dy.
- evidence: read
- severity: low
- fix:
- size: function
- cause: seam identity omits its axis
- confidence: sure

The frozen commit does not contain `src/throttle.ts`. Commit `a2cbc3b` split it into `src/throttle/`, which falls outside the listed review scope.

## Files read

src/test-utils/record-events.ts
src/trace.ts
src/turn-dom.ts
src/view-dom.ts
src/view.ts
src/workspace.ts

<!-- done: 5 findings, files read: 6 -->
