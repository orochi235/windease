## A swell-only grid can select the wrong empty row under the cursor
- where: src/layout/warp/compose.ts:509 (gridCellPoint)
- scenario: Warp a one-column grid with 100×100 cells using `swell({ reach: 120, gain: 1, lift: 40 })`. In a 100×300 viewport with only row 2 occupied, hit-test at the hover point (1, 65). The drawn empty row 0 would end at about y=76, so the pointer is in row 0. The grid instead returns row 1 because the global inverse adds 40 to y. Occupied cells get a pane-frame inverse, but the empty-cell path is gated on a tilt pass.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: empty-cell frame inversion is gated on tilt
- confidence: sure

## A second warp can skip the free-size grab inverse when pulling a floating pane out of a fill zone
- where: src/layout/warp/compose.ts:632 (warp)
- scenario: Put `warp(floatingStrategy(gridStrategy), [tilt({ tilt: 1 })])` inside an assigned pager, then wrap the pager in another moving warp. With `snap: 'fill'`, drag a filled panel away from the tiles by its middle. The outside warp attaches a fill target of null. The inside warp sees that target and bypasses its free-size grab conversion, so the floating reducer detaches using a point inverted at the filled panel's depth or by the global inverse. The panel returns to its smaller free size at the wrong origin, moving its middle away from the grab.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: fill-target deduplication also skips the local grab inverse
- confidence: sure

## A wrapped strategy's departure hook receives its pointer in a different frame from layout
- where: src/layout/warp/compose.ts:617 (warp)
- scenario: Use `warp(floatingStrategy(warp(stripStrategy, [swell()])), [tilt({ tilt: 1 })])` with `snapToPanes: true`. Remove a tile while the pointer is over a corner-snapped floating pane and off the perspective vanishing line. The floating strategy recomputes the departing tile's last corner from the captured departure layout. That computation sees the outer pointer's x while the last normal layout saw the tilt-inverted x, so the swell has a different center and the float can jump when its anchor is released.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: no pointer transform supplied for forwarded contextual hooks
- confidence: sure

## An empty-space drop hit test projects the entire tilted grid
- where: src/layout/warp/compose.ts:516 (gridCellPoint)
- scenario: In a tilted scrollable board with 1,000 columns, place a pane at row 999 and leave most of the board empty. Hover in an empty cell. Each cell hit test builds and projects one million synthetic placements and their channels, despite there being only one actual pane. Even a viewport showing just a few tracks pays for the whole board on each hover, which can stall the drag.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: Cartesian product of tracks materialized on the drag hot path
- confidence: sure

## A bow-only warp discards the visibility query's pointer when size is omitted
- where: src/layout/warp/compose.ts:463 (warp)
- scenario: Use the pointer-driven strategy from the visibility test in `src/layout/warp.test.ts`, which returns right at x=120 and idle without a pointer. Wrap it with `bow(0.4)` and call `shownChildren` with the test's pointer and without the optional container. The wrapper returns idle even though bow leaves the pointer frame untouched and the base query can answer right without a size.
- evidence: read
- severity: low
- fix:
- size: function
- cause: missing size clears the pointer even for an identity inverse
- confidence: sure

## Files read

src/layout/warp/bow.ts
src/layout/warp/compose.ts
src/layout/warp/invert.ts
<!-- done: 5 findings, files read: 3 -->
