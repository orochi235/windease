## Shrinking a turned pane leaves its drawing larger than its reserved box
- where: src/layout/warp.ts:461 (swell)
- scenario: Compose a strip containing a pane with `hints.turn: 90` with `swell({ gain: 0.5 })` and hover over that pane. The pass shrinks the placement but preserves the original `turn.w` and `turn.h`. React still draws the full-size rotated pane centered in the smaller placement, so the pane spills into neighboring space instead of shrinking with its footprint.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: stale turned drawing dimensions after rect deformation
- confidence: sure

## Cell hit-testing activates swell even when the rendered grid has no hover pointer
- where: src/layout/warp.ts:848 (warp)
- scenario: Wrap a one-column, two-row grid in `swell({ lift: 40 })`, with 100px rows and pointer-driven layout disabled. Keep row 1 occupied so both rows exist. A drop at y=80 is visibly in empty row 0, but the wrapper uses the drop point as the hover pointer and the inverse adds 40px, so the grid checks occupied row 1 and refuses the cell.
- evidence: read
- severity: medium
- fix: src/layout-types.ts, src/container-host/strategy-calls.ts
- size: design
- cause: hit-test cursor substituted for the layout's optional hover pointer
- confidence: sure

## Floating a window onto a tilted desktop misses the requested top-left corner
- where: src/layout/warp.ts:797 (warp)
- scenario: Drop a 50px-high window at (50, 50) on a 200×200 desktop under `tilt({ tilt: 1 })`, with the default horizon. The point inverse stores (12.5, 50). Layout projects the window from its bottom edge at y=100, so the shown top-left is (41.7, 50) instead of (50, 50).
- evidence: read
- severity: medium
- fix: src/layout-types.ts, src/tear.ts
- size: design
- cause: point projection inverted for a window positioned using its bottom edge
- confidence: sure

## Tilt separates the resize handle from the shared edge of short strip panes
- where: src/layout/warp.ts:142 (mapResult)
- scenario: In a 200×200 horizontal strip with `crossAlign: 'start'`, put the flat seam at x=60 between two aspect-shaped panes that are both 50px tall. With `tilt({ tilt: 1 })`, their shared edge moves to x≈77.1. The full-height seam is transformed at its own bottom edge at y=200, so it stays at x=60 and lies inside the first pane instead of on the shared edge.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: affordance and pane projected at different near-edge depths
- confidence: sure

## Swell leaves frozen grid track handles at their original scroll insets
- where: src/layout/warp.ts:149 (mapResult)
- scenario: In a scrolling grid with a sticky first 100px column, apply horizontal `swell({ gain: 2, reach: 100 })` with the pointer at x=100. The first column changes from x=0…100 to x=-50…100, so when stuck at x=0 it ends at x=150. The sticky track seam lacks a child ID and retains its old sticky inset around x=100, placing the resize handle roughly 50px inside the frozen column.
- evidence: read
- severity: medium
- fix: src/layout/grid/sticky.ts
- size: function
- cause: sticky track seams have no pane anchor for inset remapping
- confidence: sure

`src/layout/strip.ts` is absent at the frozen commit `a657e359ec707e18084482dcee39c1f1667ee1ef`. The strip implementation is under `src/layout/strip/`, outside the listed paths.

## Files read

src/layout/turn.ts
src/layout/warp.ts
src/layout/zoom.ts

<!-- done: 5 findings, files read: 3 -->
