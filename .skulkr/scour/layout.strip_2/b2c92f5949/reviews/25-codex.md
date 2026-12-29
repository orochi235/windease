## A zero-width collapsed child contributes a gap to its parent's propagated limits
- where: src/layout/strip/limits.ts:28 (stripLimits)
- scenario: A nested horizontal strip has gap 12, one open pane with min and max width 100, and one empty child collapsed to 0. Its layout uses one row slot and no gap, but its limits report both a floor and a cap of 112 to the outer layout. The inner strip should contribute 100.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: spacing counts zero-extent collapsed children
- confidence: sure

## A locked fill pane blocks seam travel that would leave the pane unchanged
- where: src/layout/strip/reach.ts:255 (reachable)
- scenario: In a 300px scrolling strip, A requests 100px and B has placement.fill, max width 100px, and lock.resize. Dragging the A/B seam right by 50px should leave B at its 100px cap and grow A to 150px. The endpoint probe grows A far enough to leave B at 0px, so proposeStrip rejects it. reachable treats that rejection as zero travel and discards the legal 50px move too. The seam also reports that it is already at its right limit.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: rejected endpoint probe is treated as proof of no reachable movement
- confidence: sure

## End justification can push a fitting negative-gap row outside the viewport
- where: src/layout/strip/row.ts:282 (rowSpacing)
- scenario: A 200px scrolling horizontal strip with widths 100px and 10px, gap -80px, and justify end shifts the row 170px. The first pane then ends at 270px and creates a scroll range, although the entire row fits. Shifting by 100px would align the row's actual trailing edge at 200px.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: free space assumes the last pane ends farthest to the right
- confidence: sure

## Rounding can overflow an unplaced strip whose admitted panes fit
- where: src/layout/strip/step.ts:74 (stepped)
- scenario: Two resize-locked panes request 26px each in a 52px strip with step 10 and overflowMode unplaced. Admission keeps both, then rounding grows each to 30px. Both are excluded from drift correction, leaving 8px of overflow with the second pane partly outside the strip. The admitted row should fit, with rounding yielding where needed.
- evidence: read
- severity: low
- fix:
- size: function
- cause: initial rounding changes locked extents even when drift correction cannot
- confidence: sure

## A stepped neighbor seam can arm a bury before the pane reaches its floor
- where: src/layout/strip/reach.ts:188 (seamBounds)
- scenario: A 145px neighbor strip has step 10 and overshoot hide. A stores 45px with a 40px minimum. B stores 100px with a 100px maximum. Rounding leaves A at 45px because it carries the remainder. The seam cannot move left because B is already capped. The floor check accepts 45px as below 40px plus one step, so pushing the stopped seam can hide A even though its 40px floor was never reached.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: floor test uses a full-step tolerance instead of the first legal step
- confidence: sure

## A fixed collapsed rail can disappear from the minimum width reported to an outer strip
- where: src/layout/strip/limits.ts:38 (stripLimits)
- scenario: A nested horizontal strip has a 24px collapsed rail, a 10px gap, and one open pane with no minimum. The rail stays 24px when squeezed and the gap still takes 10px, but stripLimits returns no main-axis minimum. An outer strip can therefore allocate the nested strip 20px, causing its contents to overrun the box. It should receive at least 34px to protect the rail and gap.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: floor calculation is gated on an open pane having a positive floor
- confidence: sure

## Files read

src/layout/strip/handles.ts
src/layout/strip/index.ts
src/layout/strip/layout.ts
src/layout/strip/limits.ts
src/layout/strip/placed.ts
src/layout/strip/reach.ts
src/layout/strip/row.ts
src/layout/strip/shape.ts
src/layout/strip/step.ts
src/layout/strip/strategy.ts

<!-- done: 6 findings, files read: 10 -->
