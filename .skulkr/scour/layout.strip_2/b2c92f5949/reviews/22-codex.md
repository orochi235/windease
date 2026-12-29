## A zero-extent collapsed pane adds a phantom gap to a nested strip's limits
- where: src/layout/strip/limits.ts:28 (stripLimits)
- scenario: A horizontal strip has two panes with 80px minimum widths, a 12px gap, and a third child collapsed to zero. Layout removes the collapsed child from the row and fits the two open panes in 172px. The limits query still counts three children and reports a 184px minimum, so the parent can overflow or clamp its seam 12px before the inner row needs it. The same gap inflates the maximum when both open panes have caps.
- evidence: read
- severity: medium
- size: line
- cause: gap count includes zero-extent collapsed children
- confidence: sure

## A negative gap can make a nested strip advertise less space than its widest pane needs
- where: src/layout/strip/limits.ts:39 (stripLimits)
- scenario: A nested squeeze strip contains panes with minimum widths of 100px and 30px and a gap of -60px. Its minimum query returns 70px. At 70px, layout draws the first pane through x=100 and reports 30px overflow. A parent seam relying on the nested minimum can therefore squeeze the strip past the usable limit.
- evidence: read
- severity: medium
- size: function
- cause: main-axis minimum uses the last pane's trailing edge instead of the occupied bounds
- confidence: sure

## End justification can push a fitting overlapping row outside its container
- where: src/layout/strip/row.ts:283 (rowSpacing)
- scenario: Place 100px and 30px panes in a 120px horizontal strip with `overflowMode: 'overlap'`, `gap: -60` and `justify: 'end'`. The unshifted row occupies x=0 through x=100 and preserves the default 24px peek. The normal spacing path counts 50px of slack from the shorter last pane, shifts both panes 50px right, and reports 30px overflow. A 20px shift would align the occupied row with the end and fit both panes.
- evidence: read
- severity: medium
- size: function
- cause: free space ignores earlier panes that extend beyond the last one
- confidence: sure

## A stepped seam can bury a pane whose neighbor merely reached its cap
- where: src/layout/strip/reach.ts:182 (seamBounds)
- scenario: Use a 140px neighbor row with `step: 50` and `overshoot: 'hide'`. A is set to 40px with no minimum, and B is set and capped at 100px. The 10px rounding correction leaves A at 40px. B's cap prevents any leftward travel, but rightward travel is available. The floor test still marks A as a bury target because 40 is less than one step above zero. Pulling left past the threshold can hide a pane that never reached its floor.
- evidence: read
- severity: medium
- size: function
- cause: stepped floor detection accepts any size in the next step interval
- confidence: sure

## Centered seams announce bounds that disagree with their values at the endpoints
- where: src/layout/strip/layout.ts:129 (layoutStrip)
- scenario: In a 400px centered scrolling strip with two fixed 100px panes and a 20px minimum on the first, the seam starts at x=200 and reports valueNow=100. Shrinking the first pane to 20px moves the seam 40px because centering shifts the row 40px right. The initial valueMin is advertised as 60, but Home reaches the endpoint and the seam then reports valueNow=20 and valueMin=20. The announced range and current value need to use the same coordinate throughout the drag.
- evidence: read
- severity: medium
- fix: src/layout/strip/reach.ts
- size: function
- cause: seam-position deltas are added to pane extents
- confidence: sure

## Stepping can overflow a row that admitted both panes under the unplaced policy
- where: src/layout/strip/step.ts:74 (stepped)
- scenario: In a 102px strip with `overflowMode: 'unplaced'` and `step: 10`, two resize-locked panes request 56px and 46px. Both are admitted because their requests total 102px. The snap pass grows them to 60px and 50px, but the correction pass excludes both locked panes, leaving an 8px overflow and no unplaced panes. The admission and rounding paths should agree about what fits.
- evidence: read
- severity: medium
- fix: src/layout/strip/placed.ts
- size: function
- cause: admission counts unsnapped requests while rounding can leave uncompensated growth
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
