## Tearing a tab into a swollen desktop displaces it from the drop point
- where: src/layout/warp/compose.ts:487 (warp, float.place)
- scenario: Give a desktop `swell({ reach: 120, lift: 40 })` and pointer tracking, then tear a 100px-wide tab into it while the pointer is over the destination. If the pointer stays at the drop point, the tab's center is 50px away on the main axis, so the first layout lifts the tab by about 23px. The persisted origin was computed with swell inactive because the float inversion receives no pointer, even though `floatNode` has the destination host's pointer in its layout context. The drawn top-left should land at the requested point.
- evidence: read
- severity: medium
- fix: src/layout-types.ts, src/tear/float.ts
- size: function
- cause: missing destination pointer in float inversion
- confidence: sure

## Warp hit tests can select a pane painted behind its neighbor
- where: src/layout/warp/compose.ts:568 (pointOnCell), src/layout/warp/compose.ts:627 (floating fill hit test)
- scenario: Tilt a 400×400 grid with 100px cells and two panes in adjacent columns, the left spanning three rows and the later right spanning four. At (110, 100) their drawn boxes overlap. The left pane has depth 0.25 and paints above the right pane at depth 0, but the hit test rounds both depths to 0 and maps the drop through the right pane, returning column 1. The warped floating fill hit test makes the same rounding error when choosing between overlapping targets. Both should use the pane paint order, which preserves fractional depths.
- evidence: read
- severity: medium
- size: line
- cause: fractional paint depths rounded before hit testing
- confidence: sure

## Warp restores overflow that a moving pass explicitly clears
- where: src/layout/warp/compose.ts:107 (reportsOverflow)
- scenario: A custom pass over a scrolling layout moves its overflowing pane back inside the viewport and returns the new placements with the optional overflow field omitted. With 50px of overflow in the base result, warp still returns 50px and the host still offers that blank scroll range. The new result states zero overflow by omitting the field, but warp keeps the earlier overflow and only considers positive growth from there.
- evidence: read
- severity: low
- size: function
- cause: absent overflow treated as unchanged even when previously present
- confidence: sure

## A tilted desktop title drag loses its vertical grab point as the window changes depth
- where: src/layout/warp/invert.ts:157 (desktopGrip)
- scenario: Grab a tilted desktop title band near its bottom edge and drag the window vertically across the desktop. As the band shrinks or grows with depth, the inversion keeps using the original drawn offset from the title band's center. After the first move changes scale, the next event can treat the pointer as ahead of or behind the window, even when the original point on the title band is tracking it. The vertical grip should be recovered in the current frame, as the horizontal grip already is.
- evidence: read
- severity: medium
- size: function
- cause: press-time vertical offset reused at a different scale
- confidence: sure

## A tilted grid probes the wrong empty cell where rows overlap
- where: src/layout/warp/compose.ts:516 (gridRowPoint)
- scenario: Lay out a 400×400 grid with four 100px columns, 100px rows, a −20px gap, and panes only in column 0 of rows 0 and 1. With tilt 1 and the default horizon, the two drawn rows overlap between about y=87 and y=100. Probe (200, 88) in the empty third column. The fallback stops at row 0 and maps that y to 79 in the flat grid, just before row 1's start at 80. Row 1 should win in the overlap, matching the grid's later-track precedence.
- evidence: read
- severity: low
- size: function
- cause: first projected row wins instead of the last containing row
- confidence: sure

## Bow can throw on a large headless layout
- where: src/layout/warp/bow.ts:40 (bow apply)
- scenario: Run the documented warp composition over a headless grid laying out a catalog of 200,000 items, with a nonzero bow amount. Every placement contributes an argument to Math.min, so runtimes such as V8 can throw a RangeError before emitting any angles. Scanning the centers for extrema would work without a function argument limit.
- evidence: read
- severity: low
- size: function
- cause: unbounded spread into extrema calls
- confidence: sure

## Files read

src/layout/warp/bow.ts
src/layout/warp/compose.ts
src/layout/warp/invert.ts
<!-- done: 6 findings, files read: 3 -->
