## Zero-collapse panes add phantom gaps to nested strip limits
- where: src/layout/strip/limits.ts:28 (stripLimits)
- scenario: Nest a strip with two open panes that each have a 100px minimum and one empty child collapsed to zero, with gap 12. The strip reports a 224px minimum to its parent although its own layout removes the collapsed child and needs 212px. The parent can overflow or squeeze its other panes to pay for a gap that never renders.
- evidence: read
- severity: medium
- size: line
- cause: spacing counts children removed from row geometry
- confidence: sure

## A nested strip containing only collapsed headers loses its main-axis minimum
- where: src/layout/strip/limits.ts:24 (stripLimits)
- scenario: An outer strip holds an inner strip with two empty groups collapsed to 24px headers and a 4px gap. The inner row needs 52px, with both headers held at their policy extents. Its limits query returns undefined, so the outer strip can allocate less than 52px and the inner strip overflows.
- evidence: read
- severity: medium
- size: function
- cause: early exit treats positive collapse extents as absent
- confidence: sure

## Cross-axis caps constrain parents even when shaped panes already fit
- where: src/layout/strip/limits.ts:52 (stripLimits)
- scenario: A horizontal inner strip uses crossAlign center and has a 100px-wide pane with aspect 2 and a 60px maximum height. The pane occupies 50px of height even in a 200px inner strip. The limits query caps the whole inner strip at 60px, so an outer vertical strip cannot allocate the space needed to center that pane.
- evidence: read
- severity: medium
- size: function
- cause: cross-axis cap assumes every pane stretches
- confidence: likely

## A capped locked fill pane blocks seam travel that would leave it unchanged
- where: src/layout/strip/reach.ts:255 (reachable)
- scenario: In a 300px scrolling strip, put two 100px pixel panes before a resize-locked fill pane capped at 50px. Drag the seam after the first pane 20px right. Widths of 120, 100, and 50 fit and preserve the locked pane. The endpoint probe instead tries to grow the first pane by millions of pixels, gets rejected because the fill pane would shrink, and reports zero reach. The 20px drag is discarded before its proposal is evaluated.
- evidence: read
- severity: medium
- size: function
- cause: rejected extreme proposal treated as proof of zero travel
- confidence: sure

## A stepped seam can bury a pane a full step above its floor
- where: src/layout/strip/reach.ts:182 (seamBounds)
- scenario: Use neighbor resize, overshoot hide, and step 10 with a 60px pane whose minimum is 50px and a 40px neighbor capped at 40px. The neighbor's cap stops all leftward travel. The 60px pane still passes the floor test because 60 is less than 50 plus 10 plus the tolerance. A left overshoot can therefore hide it at 60px although the 50px step was never reached.
- evidence: read
- severity: medium
- size: function
- cause: floor detection uses a full-step tolerance
- confidence: sure

## Adding resize locks makes an admitted stepped row overflow
- where: src/layout/strip/step.ts:75 (stepped)
- scenario: In a 110px strip with overflowMode unplaced and step 10, two panes storing 55px each are both admitted and render at 60px and 50px. Apply lock.resize to both. They are still admitted, but the initial snap rounds both to 60px and the remainder pass excludes both, so the second pane protrudes 10px. Changing gesture permission can resize the panes and turn a fitting row into overflow.
- evidence: read
- severity: medium
- size: function
- cause: resize locks disable drift correction but leave initial rounding in force
- confidence: sure

## Negative gaps make the nested minimum underestimate earlier pane edges
- where: src/layout/strip/limits.ts:28 (stripLimits)
- scenario: Nest a horizontal squeeze strip with pane floors of 200px and 50px, gap -150, and no padding. The limits query reports a 100px minimum. At that width the inner row gives the panes their floors at x=0 and x=50, so the first pane still extends to x=200 and the row reports 100px of overflow. A parent using the derived minimum can allocate 100px where the row needs at least 200px.
- evidence: read
- severity: medium
- size: function
- cause: net row extent used in place of the farthest pane edge
- confidence: sure

## Nested strip limits reverse the layout rule for a cap below a floor
- where: src/layout/strip/limits.ts:39 (stripLimits)
- scenario: Give the only child of a nested horizontal strip a width minimum of 100px and a width maximum of 75px, as can happen when a capped pane gains a larger content floor. The row clamps that child to 75px. The limits query reports both a 100px minimum and a 100px maximum for the inner strip, so the parent reserves an extra 25px that the child cannot use.
- evidence: read
- severity: low
- size: function
- cause: aggregation raises the cap to the floor while row sizing honors the cap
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

<!-- done: 8 findings, files read: 10 -->
