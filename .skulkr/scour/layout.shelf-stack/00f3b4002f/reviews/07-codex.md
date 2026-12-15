## A rotated item raises a bounded shelf even when it can start the next shelf upright
- where: src/layout/shelf.ts:81 (shelfStrategy.layout)
- scenario: In a 100×100 bin with rotation enabled, pack 60×30 followed by 55×35. The second item takes the rotated 35×55 slot on the current shelf and raises its height to 55, although it can start the next shelf upright at (0, 30). The documented exception for raising a shelf with a turned item is when turning is its only remaining bounded fit.
- evidence: read
- severity: low
- fix: src/layout/shelf.test.ts
- size: function
- cause: rotated current-row fallback runs before checking the next row
- confidence: sure

## Split preview flattens the split strategy's child depths
- where: src/layout/split-preview.ts:49 (splitPreviewPlacements)
- scenario: Register a custom strategy under the split strategy ID, strip, that places two overlapping panes at depths 1 and 0 in that order. The committed wrapper renders the first pane above the second, but the preview gives both panes the wrapper slot's depth and loses the strategy's ordering.
- evidence: read
- severity: low
- fix: src/layout-node-adapter.ts, src/layout/split-preview.test.ts
- size: design
- cause: flattened preview discards child depth
- confidence: sure

## A failed controlled placement restore can leave a partial hide-bury
- where: src/layout/seam-bury.ts:224 (commitBury)
- scenario: Drag a hide seam with an uncontrolled first pane and a controlled second pane. On release the first pane's size is restored, then the second pane's placement callback throws while processing its restoration. The transaction ends with the first pane restored and the victim still visible. The restore path needs to handle callback failure without leaving a partly restored row.
- evidence: read
- severity: medium
- fix: src/container-host/placement.ts
- size: design
- cause: fallible host callbacks interleaved with store mutations
- confidence: sure

## A fast reversal subtracts old overshoot from the push at the opposite clamp
- where: src/layout/seam-bury.ts:74 (trackBury)
- scenario: A custom seam host dispatches the raw pointer delta and feeds the returned overshoot back into the reducer. Start 30px past max, with 100px of travel to min. A single −140px event moves the seam to min and pushes another 40px, enough to arm at a 24px threshold. The reducer returns −10px and leaves the seam unarmed because it carries forward the overshoot from max.
- evidence: read
- severity: medium
- fix: src/layout/seam-bury.test.ts
- size: function
- cause: overshoot from opposite clamps is combined
- confidence: sure

## Headless frozen-band clipping hides seams through unfrozen cells
- where: src/layout/sticky.ts:53 (frozenBands)
- scenario: A grid has 30px-high rows, with left-sticky cells in rows one and three but no sticky cell in row two. Scroll a nonsticky column seam under the sticky column and clip it using the README's frozenBands and clipUnderBand pair. The bounding rectangle covers all three rows and removes the whole seam. The React binding clips against both cells individually and keeps the 30px segment the user can grab through row two.
- evidence: read
- severity: medium
- fix: README.md
- size: design
- cause: disjoint frozen cells collapsed into one bounding rectangle
- confidence: sure

## Files read

src/layout/seam-bury.ts
src/layout/shelf.ts
src/layout/skyline.ts
src/layout/split-preview.ts
src/layout/stack.ts
src/layout/sticky.ts

<!-- done: 5 findings, files read: 6 -->
