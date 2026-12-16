## Tilt overstates the screen travel before a strip divider can arm a hide
- where: src/layout/warp.ts:158 (mapBuryTravel)
- scenario: In a 400×400 horizontal neighbor-resize strip with overshoot hide, a 100px-wide square first pane aligned at the top draws its right edge at x≈142.86 under tilt 1. At its 50px width floor that edge draws at x=120. The handle follows the pane, but buryTravel maps the separate full-height seam, whose bottom is at y=400, and reports 50px of travel instead of about 22.86px. A pointer move that reaches the floor and exceeds the hide threshold can therefore leave the hide unarmed.
- evidence: read
- severity: medium
- fix: src/layout/strip/layout.ts
- size: function
- cause: bury endpoint travel uses the standalone seam instead of the changing pane frame
- confidence: sure

## The top edge of a tilted desktop window outruns a vertical resize drag
- where: src/layout/warp.ts:573 (tilt.invertAffordance)
- scenario: In a 400×400 desktop tilted at strength 1, resize the top edge of a window that spans y=100 to y=200. The bottom stays at y=200, so the top handle keeps its 2/3 drawing scale and a 40px screen drag needs a 60px layout delta. The single-edge resize takes the generic vertical-seam inverse, which changes depth as the cursor moves and produces a larger delta.
- evidence: read
- severity: medium
- fix: src/layout/warp.ts
- size: function
- cause: desktop resize detection excludes single-axis edges
- confidence: sure

## A tab torn into a tilted desktop lands away from the drop point
- where: src/layout/warp.ts:1207 (warp float.place)
- scenario: Tear a 100×100 tab into a 400×400 desktop at screen x=200, y=150 with tilt 1 and the default horizon. The generic inverse writes y≈177.78. The window's bottom at y≈277.78 determines its drawing scale, so its top draws at y≈159.57 instead of the requested y=150.
- evidence: read
- severity: medium
- fix: src/layout-types.ts, src/tear.ts
- size: design
- cause: floating placement inversion has no incoming pane height and uses point depth
- confidence: sure

## Nesting tilt outside swell changes the scroll extent
- where: src/layout/warp.ts:1152 (warp compose)
- scenario: Swell a 100px-tall grid row starting at y=0 with axis y, reach 100, gain 2, viewport height 400 and screen hover y=80. warp(grid, [swell, tilt]) with tilt 1 recomputes content with cursor y=80 and reports 48px of top overflow. warp(warp(grid, [swell]), [tilt]) instead inherits content already swelled at the tilt-inverted cursor y≈63.16 and reports about 43.21px. A viewport-only tilt is supposed to leave the scrollable extent alone in both compositions.
- evidence: read
- severity: medium
- fix: src/layout/warp.ts
- size: design
- cause: nested overflow reuses content computed with a viewport-transformed pointer
- confidence: sure

## Tilt rejects drops inside the projected footprint of an empty grid cell
- where: src/layout/warp.ts:1234 (pointOnCell)
- scenario: Use a 400×400 tilted grid with 100px cells, tilt 1, and an occupied first cell in row zero. Its near-edge scale is 4/7, so an arriving pane in the second cell of that row would draw at x≈142.86–200 and y≈42.86–100. At screen (150, 45), the empty cell supplies no frame and the generic inverse returns a negative table y. The grid refuses the cell, even though a pane placed there would cover the cursor.
- evidence: read
- severity: medium
- fix: src/layout/grid/strategy.ts
- size: design
- cause: empty cells use the global perspective inverse instead of a cell frame
- confidence: sure

## Resize deltas are inflated when a swell hover point stays still during a drag
- where: src/layout/warp.ts:973 (invertEvent)
- scenario: A host drives a horizontal strip's swell pointer independently and keeps it at x=100 while moving a divider from screen x=100 to x=120. With reach 100 and gain 2, the true layout delta is about 10.26px. The wrapper invents a previous hover at x=80 and inverts the old point through that different field, delivering a 20px layout delta. A plain unstepped strip applies the inflated delta and the seam overshoots the cursor.
- evidence: read
- severity: medium
- fix: src/layout-types.ts, src/container-host/strategy-calls.ts
- size: design
- cause: previous hover is inferred from gesture delta even when the host supplies hover independently
- confidence: sure

## Tilt splits a swelled frozen grid divider using its old row boundaries
- where: src/layout/warp.ts:257 (mapResult)
- scenario: Freeze the first column of a resizable grid with two 100px rows. Wrap it in a vertical swell with gain 2 and reach 100, then wrap that in tilt 1 on a 400px-tall viewport. With hover y=100 the second row grows to end at y=250. The inner warp updates the sticky divider's overall rect but leaves its row-band metadata ending at y=200. The outer tilt splits at those stale bands and projects the second handle at the depth of y=200 while its bordering panes project at the depth of y=250.
- evidence: read
- severity: medium
- fix: src/layout/warp.ts
- size: line
- cause: sticky affordance return drops the transformed grid row bands
- confidence: sure

## Files read

src/layout/turn.ts
src/layout/warp.ts
src/layout/zoom.ts

<!-- done: 7 findings, files read: 3 -->
