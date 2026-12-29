## A zero-extent collapsed child still adds a gap to the strip's advertised size limits
- where: src/layout/strip/limits.ts:28 (stripLimits)
- scenario: Nest a horizontal strip with a 12px gap, two open children each bounded to 100px wide, and an empty group whose collapse policy returns zero. The strip advertises a 224px main-axis minimum and maximum. Its actual row has one gap and needs 212px because placedOf removes the collapsed group from the row. A parent sizing from limits reserves an extra 12px.
- evidence: read
- severity: medium
- size: line
- cause: gap count includes zero-extent collapsed slots
- confidence: sure

## A capped, resize-locked fill pane can freeze an otherwise movable scrolling seam
- where: src/layout/strip/reach.ts:256 (reachable)
- scenario: In a 300px scrolling strip, give A a stored width of 100px and give B placement.fill, a 100px maximum, and lock.resize. A 20px rightward drag could widen A to 120px while B stays at its 100px cap. The endpoint probe instead makes A so large that B shrinks to zero, proposeStrip refuses that write, and reachable treats the failed probe as proof that the seam cannot move at all.
- evidence: read
- severity: medium
- size: function
- cause: a vetoed endpoint probe is treated as zero legal travel
- confidence: sure

## Stepping can overflow a bounded row whose admitted panes fit
- where: src/layout/strip/step.ts:71 (stepped)
- scenario: In a 190px strip with overflowMode set to unplaced and a 10px step, place two resize-locked panes storing 95px each. Both are admitted because their requests total 190px. Stepping rounds each to 100px, then excludes both from drift correction. Layout puts the second pane past the viewport edge even though the two admitted requests fit exactly.
- evidence: read
- severity: medium
- fix: src/layout/strip/placed.ts, src/layout/strip/row.ts, src/layout/strip/step.ts
- size: function
- cause: admission counts unstepped sizes and rounding cannot recover drift from locked panes
- confidence: sure

## Negative gaps can make a nested strip advertise a width smaller than its fixed panes
- where: src/layout/strip/limits.ts:29 (stripLimits)
- scenario: A horizontal squeeze strip contains panes with matching min and max widths of 100px and 20px, and gap -40px. Its limits both advertise 80px. Layout starts the panes at 0px and 60px, so the first still reaches 100px and overflows the 80px slot the parent was told to allocate.
- evidence: read
- severity: medium
- size: function
- cause: limits use the last trailing edge instead of the full row footprint
- confidence: sure

## End and center justification can push a fitting negative-gap row out of view
- where: src/layout/strip/row.ts:283 (rowSpacing)
- scenario: Lay out fixed widths of 100px and 20px in a 100px scrolling strip with gap -40px. At start alignment the first pane spans the viewport and the second sits inside it at x=60px. With justify set to end, the code counts 20px of free space from the second pane's trailing edge, moves both panes 20px right, and reports 20px of overflow. The actual footprint already fills the viewport and has no space to justify.
- evidence: read
- severity: medium
- fix: src/layout/strip/row.ts, src/layout/strip/placed.ts
- size: function
- cause: justification computes slack from the last pane's edge instead of the row footprint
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

<!-- done: 5 findings, files read: 10 -->
