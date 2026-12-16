## Wrapping a tilted grid disables its empty-cell hit testing
- where: src/layout/warp.ts:1462 (gridRowPoint)
- scenario: Use a 400×400 grid with four 100px columns and one pane in the first cell. At screen point (175, 45), warp(gridStrategy, [tilt({ tilt: 1 })]) finds column 1 of row 0. Add an inner identity wrapper with warp(warp(gridStrategy, [bow(0)]), [tilt({ tilt: 1 })]) and the same displayed grid refuses that cell. The row-frame fallback is disabled by the function identity check, and the global perspective inverse sends y=45 to roughly −12, outside the grid.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: grid detection relies on immediate cellAt function identity
- confidence: sure

## A dragged floating window misses frozen snap targets after scrolling
- where: src/layout/warp.ts:1551 (warp forwarded event)
- scenario: Wrap floatingStrategy(gridStrategy) in tilt, use snap: 'fill', and scroll a grid with a sticky heading row until that row is held at the viewport top. Drag an unfilled floating window over the visible heading. The warp checks unscrolled placement rectangles and sends an explicit different target or null, overriding floatingStrategy's viewport-aware sticky hit test. The heading can only be targeted where its unscrolled rectangle lies. The special case for the currently filled pane does not help a window entering the heading.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: warped fill hit testing omits sticky positioning for target panes
- confidence: sure

## Frozen columns overlap in the near rows of a tilted grid
- where: src/layout/warp.ts:418 (mappedSticky)
- scenario: Use a 400×400 viewport and a scrolling grid with eight columns of fixed 100px cells. Mark the first two cells of the first and fourth rows sticky on x. With tilt 1, those cells are about 57px wide in the first row and 100px in the fourth. Scroll right 300px so both columns stick. In row-major order the first row supplies the 57px inset for the second column in both rows, so the bottom row's second frozen cell covers about 43px of its first frozen cell.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: one representative pane width is used for all rows' sticky offsets
- confidence: sure

## A tilted strip seam falls behind the pointer when resizing a turned pane
- where: src/layout/warp.ts:1331 (correctStripResize)
- scenario: In a 400×400 horizontal strip with neighbor resizing and crossAlign: 'start', give the first pane a 60px width, a 100×100 preferred size, and turn: 90 with no aspect hint. With tilt 1, dragging its right seam 20px right uses the old scale and adds about 37 layout pixels. The pane grows taller as well as wider, so the redrawn seam ends around x=141 instead of the pointer's x=144. The same correction used for aspect-shaped panes is skipped for the turned shape.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: resize correction recognizes aspect changes but omits turned footprints
- confidence: sure

## Tearing a tab into a twice-tilted desktop misses the drop point
- where: src/layout/warp.ts:1449 (warp float.place)
- scenario: Tear a 40×100 tab into warp(desktopStrategy(), [tilt({ tilt: 1 }), tilt({ tilt: 1 })]) in a 400×400 container. A window whose flat origin is (0, 0) would render at about (134.69, 67.35). Dropping there should recover (0, 0), but the outer inverse treats the window as 100px tall even though the first pass shrank it to about 57.14px. It hands the inner inverse y≈46.67 instead of y≈42.86, so the window appears away from the drop point.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: every inverse uses the same undeformed window size
- confidence: sure

## Swell separates a grid's row resize handle from both visible row edges
- where: src/layout/warp.ts:285 (mapResult)
- scenario: Use a resizable grid with two 100px columns and two 100px tracked rows, and swell({ lift: 40, reach: 80 }) with the pointer at x=50. The row boundary is drawn at y=60 in the left column and y=100 in the right column. The row handle remains one rectangle centered at y=85 because its lift is computed at x=100. Dragging either visible boundary misses the handle.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: a row-wide handle gets one cross-axis displacement for differently displaced cells
- confidence: sure

## Files read

src/layout/turn.ts
src/layout/warp.ts
src/layout/zoom.ts

<!-- done: 6 findings, files read: 3 -->
