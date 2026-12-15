## Shared panes inherit a pixel default when calculating scroll and overlap budgets
- where: src/layout/strip/row.ts:131 (intrinsicAxis)
- scenario: Put two panes with `placement.share: 0.5` in a 200px strip configured with `defaultItemSize: 150` and `overflowMode: 'scroll'`. Neither pane requests pixels, but intrinsic sizing counts 150px for each, so the shared panes render at 150px each and report 100px of overflow. The shares should divide the available 200px. The same inflated budget can force unnecessary overlap under `overflowMode: 'overlap'`.
- evidence: read
- severity: medium
- fix: src/layout/strip/row.ts
- size: function
- cause: intrinsic sizing applies the pixel fallback to proportional panes
- confidence: sure

## A full end-aligned overlap strip advertises a leftward resize it cannot perform
- where: src/layout/strip/layout.ts:98 (layoutStrip)
- scenario: Put two 100px panes with no caps in a 200px strip using `justify: 'end'` and `overflowMode: 'overlap'`, with default redistribute resize. The seam is at 100px and advertises a 0px minimum because the second pane can absorb the first pane's width. Dragging left does nothing. The overlap drag path tries shrinking only the first pane, and end alignment adds the same amount of leading space, so its seam-position calculation always returns 100px. The second pane should absorb the released width as the advertised range assumes.
- evidence: read
- severity: medium
- fix: src/layout/strip/drag/dispatch.ts
- size: function
- cause: overlap dispatch bypasses the full end-aligned redistribution path
- confidence: sure

## Unplaced-mode admission rejects panes that fit at ordinary fractional pixel sizes
- where: src/layout/strip/placed.ts:52 (placedOf)
- scenario: Configure two panes with widths 100.2px and 149.9px in a 250.1px unplaced-mode strip with no gap or padding. JavaScript computes their sum as 250.10000000000002, so the second pane is sent to `unplaced`. Both should fit. Strip's overflow check already tolerates much larger rounding differences.
- evidence: read
- severity: low
- fix: src/layout/strip/placed.ts, src/layout/strip/row.ts
- size: function
- cause: extent admission and oversized-first checks compare exact floating-point sums
- confidence: sure

## A pixel-sized sibling stops a turned card from reserving its footprint in a scroll strip
- where: src/layout/strip/row.ts:54 (resolveRow)
- scenario: In a 300px-wide scroll strip, put a 120px fixed pane beside a card with a 100×240 preferred size and a 90° turn, with enough height for either orientation. The fixed sibling disables the hint-sized path for the entire row, including the card's rotated width. The card receives only the remaining 180px, and its drawing scales down with no overflow. The turn should reserve 240px and produce 60px of scrollable overflow.
- evidence: read
- severity: medium
- fix: src/layout/strip/row.ts
- size: function
- cause: a row-wide sizing switch discards a turned pane's intrinsic extent
- confidence: sure

## A zoomed pane jumps to a different aspect when its turn reaches upright
- where: src/layout/strip/shape.ts:86 (zoomedStripRect)
- scenario: Zoom a pane with a 100×50 preferred box in a 300×300 strip and animate its turn toward 0° with `store.turnTo`. Just before 0°, zoom fits its drawn box to approximately 300×150 inside the 300×300 reservation. At 0° the helper drops the draw-box metadata, so the pane abruptly draws at 300×300. The fitted drawing should keep the same aspect through the upright frame.
- evidence: read
- severity: medium
- fix: src/layout/strip/shape.ts
- size: function
- cause: zoom stops fitting the intrinsic box at whole turns
- confidence: sure

## Files read
src/layout/strip/handles.ts
src/layout/strip/index.ts
src/layout/strip/layout.ts
src/layout/strip/placed.ts
src/layout/strip/row.ts
src/layout/strip/shape.ts
src/layout/strip/step.ts
src/layout/strip/strategy.ts

<!-- done: 5 findings, files read: 8 -->
