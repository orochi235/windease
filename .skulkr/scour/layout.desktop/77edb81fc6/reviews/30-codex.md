## Resize can pull an edge out through the opposite side of the desktop
- where: src/layout/desktop/resize.ts:77 (edgeRange)
- scenario: An unclamped 100px-wide window at x=-60 has its east edge at x=40. Drag the east handle left by 70px. The range lets the edge reach x=-30 and the entire window disappears to the left. The dragged edge should stop at x=0 under the documented border rule. The same missing opposite-side limit applies to the other three handles.
- evidence: read
- severity: medium
- size: function
- cause: resize ranges bound each edge against only one viewport border
- confidence: sure

## A minimized fill pane takes up the icon strip
- where: src/layout/desktop/place.ts:75 (layers)
- scenario: Move a pane with placement.fill from a strip into a desktop that uses a strip for its icon row, then minimize it under minimize 'icon'. Placement carries between parents. The icon projection leaves fill set, so the strip allocates the icon the space left over by the other icons instead of using its configured icon width. Restoring the window should still preserve the original pane flags.
- evidence: read
- severity: medium
- size: line
- cause: minimized icon projection retains the strip fill directive
- confidence: sure

## Minimizing and restoring can discard a window's saved clamped position
- where: src/layout/desktop/dispatch.ts:127 (holdMinimizedWindows)
- scenario: A 100px-high window saved at y=270 opens in a 300px-high desktop with clamp 'all', so it draws at y=200. Minimize and restore it, then enlarge the viewport to 400px. It stays at y=200 because the shade's temporary position overwrote the saved coordinate. It should recover y=270 when that position fits, as it would without the minimize and restore.
- evidence: read
- severity: medium
- size: design
- cause: shade position hold overwrites the saved open-window coordinate
- confidence: sure

## A single-window minimize can skip its placement callback
- where: src/layout/desktop/dispatch.ts:131 (holdMinimizedWindows)
- scenario: Give the clamped window in a 300px-high desktop a saved y=270, a height of 100px, and an onPlacementChange handler. Click Minimize under clamp 'all'. Keeping the shade at the displayed y=200 adds a coordinate to the same window's patch, but the desktop marks that single patch atomic. The host refuses atomic proposals for controlled children, so the click neither changes the window nor calls its handler. The handler should receive the combined minimize and position proposal.
- evidence: read
- severity: medium
- size: line
- cause: an individual placement proposal is marked as a multi-write batch
- confidence: sure

## Nested desktop depth dispatch can lose a displayed icon
- where: src/layout/desktop/strategy.ts:145 (desktopStrategy dispatchAffordance)
- scenario: Use an inner desktop with Depth controls as the icon layer. A minimized pane with stored size.w=0, which a strip seam can write before the pane moves to the desktop, displays as a normal icon because the outer desktop strips its window size. Clicking its Depth control restores the raw zero width while computing the inner desktop's dispatch geometry. The pane disappears from that computation, and the click returns without changing rank even with another icon present. The click should use the icon geometry that produced the control.
- evidence: read
- severity: low
- size: function
- cause: dispatch replaces projected placement with the original store placement
- confidence: sure

## Files read

src/layout/desktop/config.ts
src/layout/desktop/dispatch.ts
src/layout/desktop/index.ts
src/layout/desktop/layout.ts
src/layout/desktop/mirror.ts
src/layout/desktop/place.ts
src/layout/desktop/resize-edge.ts
src/layout/desktop/resize.ts
src/layout/desktop/strategy.ts

<!-- done: 5 findings, files read: 9 -->
