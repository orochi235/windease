## Stepping can pull a deliberately undersized pane above its minimum
- where: src/layout/strip/step.ts:24 (snapAxis)
- scenario: Store an explicit 16px width for a compact pane whose normal minimum is 18px, beside a fill pane in a 100px strip with step 10. The compact pane renders at 20px, and the fill pane absorbs the rounding difference. The compact pane should stay below its normal minimum as requested.
- evidence: read
- severity: low
- size: line
- cause: rounding applies no upper limit to an extent stored below the floor
- confidence: sure

## Extent-based admission can keep panes that only fit by squeezing
- where: src/layout/strip/placed.ts:46 (placedOf)
- scenario: In a 100px strip with overflowMode 'unplaced', A and C each have preferred width 80 and B, between them, has fixed width 200. The admission pass sees B's fixed width, ignores both preferred widths, keeps A and C, and rejects B. Final sizing sees only A and C, uses their preferred widths, and squeezes both to 50px. A should render at 80px and C should be unplaced.
- evidence: read
- severity: medium
- fix: src/layout/strip/row.ts
- size: design
- cause: admission and layout select different sizing modes
- confidence: sure

## Redistributing a capped share can leave the seam stuck
- where: src/layout/strip/drag/stored.ts:71 (toStored)
- scenario: A 300px row has two equal shares capped at 100px each. Drag the seam 20px left. The strategy encodes A's requested 80px as 80/300 and leaves B's weight at 0.5. Weighted layout keeps B at its cap and gives A the remaining space up to its own 100px cap, so both panes stay at 100px. A should shrink to 80px.
- evidence: read
- severity: medium
- fix: src/layout/strip/drag/dispatch.ts, src/layout/strip/row.ts
- size: design
- cause: share writes assume allocated pixels are a direct fraction of the budget despite normalization and caps
- confidence: sure

## An end-aligned seam can get stuck when the row exactly fills
- where: src/layout/strip/row.ts:145 (resizesTrailing)
- scenario: In a 200px end-aligned row with two fixed 100px panes, cap the first at 100px. Drag the seam 20px right. With zero free space the strategy tries to grow the first pane, which is capped, so the seam stays at 100px. Shrinking the second pane to 80px would move the seam to 120px while keeping the first at its cap and the row anchored at the right edge.
- evidence: read
- severity: medium
- fix: src/layout/strip/drag/dispatch.ts, src/layout/strip/layout.ts, src/layout/strip/bounds.ts
- size: design
- cause: trailing resize is selected only after free space exists
- confidence: sure

## Scroll seams advertise a maximum below what their drag can reach
- where: src/layout/strip/bounds.ts:45 (rawBoundsFor)
- scenario: In a 400px scroll strip, two panes ask for 300px each and the first has a 500px maximum. Its seam advertises 400px as the maximum, yet a 150px right drag writes and renders 450px. Keyboard and accessibility bounds should use the same ceiling as pointer dispatch.
- evidence: read
- severity: medium
- fix: src/layout/strip/layout.ts, src/layout/strip/drag/dispatch.ts
- size: function
- cause: bounds use the viewport ceiling while scroll dispatch uses the pane ceiling
- confidence: sure

## A stepped redistribute drag can write below the pane minimum
- where: src/layout/strip/drag/dispatch.ts:135 (sizeFor inside dispatchStrip)
- scenario: A fixed 56px pane has min 55px, max 58px, and step 10, beside a second pane with room to adjust. Layout leaves the first at 56px because the interval contains no whole step. A 6px left drag rounds to 50px, floors up to 60px, then caps down to 50px and writes that undersized value. The seam should stay put when there is no valid step.
- evidence: read
- severity: medium
- size: function
- cause: quantized maximum clamp can undo the minimum clamp
- confidence: sure

## A small neighbor drag can move a stepped seam against the pointer
- where: src/layout/strip/drag/dispatch.ts:74 (dispatchStrip)
- scenario: A 196px row has a fill pane at 96px and a fixed next pane at 100px, with step 10 and neighbor resize. The initial layout rounds the fill pane and returns the remainder to it, leaving it at 96px. A 1px left drag targets 95px, rounds to 100px and moves the seam 4px right. It should stay put or move left.
- evidence: read
- severity: medium
- size: line
- cause: neighbor snapping accepts a rounded extent on the opposite side of the current extent
- confidence: sure

## Pushing against one pane's maximum can destroy its neighbor above its floor
- where: src/layout/strip/handles.ts:29 (buryFor)
- scenario: Use neighbor resizing and overshoot 'destroy' with a 100px first pane capped at 100px and a 200px second pane with a 40px minimum. A right drag cannot grow the first pane, so the seam reports atMax. Drag past the bury threshold and release: the handle destroys the second pane even though it never reached its floor. The first pane's cap should stop the seam without arming destruction.
- evidence: read
- severity: high
- fix: src/layout/strip/layout.ts, src/layout/strip/bounds.ts
- size: design
- cause: bury uses generic seam endpoint flags without checking which pane bound stopped the drag
- confidence: sure

## A stepped trailing seam advertises an endpoint that End cannot reach
- where: src/layout/strip/bounds.ts:114 (trailingBounds)
- scenario: In a 300px end-aligned row with two fixed 100px panes, set step 10 and give the second pane a 53px minimum. The seam starts at 200px and advertises a maximum of 247px. End requests 47px of travel, but the second pane snaps to 60px, so the seam stops at 240px. Pressing End again still leaves it there.
- evidence: read
- severity: medium
- size: function
- cause: trailing bounds carry the keyboard increment without quantizing the underlying extent range
- confidence: sure

## Legacy placement sizes are ignored when sizing a strip
- where: src/layout/strip/extent.ts:20 (explicitAxis)
- scenario: A direct strategy caller uses the deprecated LayoutItem.meta placement alias and supplies size.w of 80 for a fixed-width item. With default strip options and no preferred size, it renders at 0px. The same bag in placement renders at 80px. The shared placement reader preserves the legacy alias and strip already uses it for sticky.
- evidence: read
- severity: low
- fix: src/layout/strip/drag/stored.ts
- size: function
- cause: extent readers bypass the shared placement alias resolution
- confidence: sure

## Several reveal handles in one slot can extend beyond the strip
- where: src/layout/strip/handles.ts:88 (revealHandles)
- scenario: In a clipped 100px strip with neighbor resize and overshoot 'hide', keep an 80px pane and a 20px pane visible with six hidden panes between them. Their reveal handles start at 82, 86, 90, 94, 98 and 102px. The last is outside the strip and cannot be reached by pointer; the occupied slot should keep all its reveal handles within reach.
- evidence: read
- severity: low
- size: function
- cause: handles before a visible pane stack without a viewport bound
- confidence: sure

## One narrow pane can disable a custom overlap peek for wider panes
- where: src/layout/strip/row.ts:197 (overlapSpacing)
- scenario: Use overlap mode with widths 70, 90 and 100px in a 200px strip, with peek 80. The 70px pane cannot honor that peek, but the 90px pane can. Strip discards the configured peek for the entire row and uses a -30px gap, exposing only 60px of the 90px pane. The second pane should keep 80px showing and the extra width should be reported as overflow.
- evidence: read
- severity: low
- size: function
- cause: peek validity is tested against the smallest pane instead of applied per pane
- confidence: sure

## A content-sized turned pane reserves its unrotated width
- where: src/layout/strip/row.ts:62 (resolveRow)
- scenario: A pane measures 50 × 100px, asks for content width, and turns 90° in a roomy horizontal scroll strip. The row takes the 50px measurement as an explicit width and never asks the turn logic for its 100px footprint. To fit the allocated width, layout draws the pane at 25 × 50px before rotation, despite the available space and scroll mode's content-sizing guarantee.
- evidence: read
- severity: medium
- fix: src/layout/strip/shape.ts, src/layout/strip/extent.ts
- size: function
- cause: measured main-axis sizes bypass the turned-footprint sizing path
- confidence: sure

## Files read

src/layout/strip/bounds.ts
src/layout/strip/config.ts
src/layout/strip/drag/dispatch.ts
src/layout/strip/drag/stored.ts
src/layout/strip/drag/travel.ts
src/layout/strip/extent.ts
src/layout/strip/handles.ts
src/layout/strip/index.ts
src/layout/strip/layout.ts
src/layout/strip/placed.ts
src/layout/strip/row.ts
src/layout/strip/shape.ts
src/layout/strip/step.ts
src/layout/strip/strategy.ts

<!-- done: 13 findings, files read: 14 -->
