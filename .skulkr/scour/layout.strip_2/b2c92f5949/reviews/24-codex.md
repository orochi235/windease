## Zero-extent collapsed children add phantom gaps to nested strip limits
- where: src/layout/strip/limits.ts:28 (stripLimits)
- scenario: A nested squeeze strip with gap 12, two panes with 100px minimums, and an empty group collapsed to 0 reports a 224px minimum instead of 212px. Its parent reserves space for a gap the strip never draws. With both panes capped at 100px the reported cap is overstated by the same amount.
- evidence: read
- severity: medium
- fix: src/layout/strip/limits.ts
- size: line
- cause: limits count zero-extent panes removed from the layout row
- confidence: sure

## A positive collapsed extent can disappear from the nested strip minimum
- where: src/layout/strip/limits.ts:38 (stripLimits)
- scenario: An empty group collapsed to a 32px rail beside an ordinary pane without a minimum needs at least 32px plus the gap. The squeeze strip reports no main-axis floor, so an outer layout can allocate less than the rail needs even though the inner row treats its collapse extent as a hard floor.
- evidence: read
- severity: medium
- fix: src/layout/strip/limits.ts
- size: line
- cause: minimum detection excludes positive collapsed extents
- confidence: sure

## A neighbor cap can arm a stepped bury one whole step above the pane floor
- where: src/layout/strip/reach.ts:188 (seamBounds)
- scenario: Two 100px panes fill a 200px neighbor strip with step 10 and overshoot destroy. The left pane has no minimum and the right pane has a 190px cap. Dragging left stops with the left pane still 10px wide because its neighbor is capped. The extra tolerance classifies 10px as the 0px floor, so pushing past that stop can destroy the left pane.
- evidence: read
- severity: high
- fix: src/layout/strip/reach.ts
- size: line
- cause: floor detection includes the next whole step when the floor is already aligned
- confidence: sure

## Unplaced admission can retain panes whose locked stepped sizes overflow
- where: src/layout/strip/placed.ts:54 (placedOf)
- scenario: In a 152px viewport with overflowMode unplaced and step 10, two resize-locked panes request 76px each. Admission keeps both, then layout snaps both to 80px. Neither can take the negative rounding remainder, so the second pane sticks 8px past the viewport even though this mode calls for withholding panes that do not fit.
- evidence: read
- severity: medium
- fix: src/layout/strip/placed.ts, src/layout/strip/step.ts
- size: function
- cause: nonnegative-gap admission checks nominal sizes only
- confidence: sure

## Negative gaps understate the space a nested strip needs
- where: src/layout/strip/limits.ts:29 (stripLimits)
- scenario: A nested squeeze strip holds panes with floors of 100px and 20px and a gap of -40px. Its parent can shrink it to the advertised 80px minimum. The 100px pane alone extends to x=100, so layout reports 20px of overflow at the size the minimum implies fits.
- evidence: read
- severity: medium
- fix: src/layout/strip/limits.ts
- size: function
- cause: sum of floors measures the final trailing edge instead of the furthest edge
- confidence: sure

## A collapsed rail can remove every unsized sibling from headless focus
- where: src/layout/strip/strategy.ts:72 (shownChildren)
- scenario: Before a viewport is available, a default strip with two ordinary hintless panes keeps both eligible as an unsized row. Add a visible empty group that the collapse policy holds at 32px. Its own extent makes the row count as sized, then the group is itself excluded and both original panes are filtered as zero-width. A headless focus successor query loses both candidates even though neither open pane has started stating a size.
- evidence: read
- severity: low
- fix: src/layout/strip/strategy.ts
- size: line
- cause: the headless sized-row test counts panes excluded from focus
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
