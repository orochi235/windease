## A full end-aligned scroll seam accepts shrink writes without moving
- where: src/layout/strip/drag/admission.ts:165 (redistributeResize)
- scenario: A 200px horizontal strip with `justify: 'end'`, `overflowMode: 'scroll'`, and two stored 100px panes advertises 100px of leftward seam travel. Drag left 20px. The scroll branch writes 80px for the first pane and leaves the second at 100px. End justification adds 20px before the first pane, so the seam stays at x=100 while the first pane shrinks. Moving to x=80 requires the second pane to absorb the 20px, or the handle must report that it cannot move left if that pane cannot grow.
- evidence: read
- severity: medium
- fix: src/layout/strip/layout.ts
- size: function
- cause: scroll fast path skips the redistribution required at an end-aligned seam
- confidence: sure

## An overflowing end-aligned seam advertises travel past its slack boundary
- where: src/layout/strip/drag/admission.ts:232 (reachableSeamBounds)
- scenario: Two stored 120px panes in a 200px scroll strip with `justify: 'end'` start with a seam at x=120. Its exposed minimum is 0. Drag to x=0 or press Home. The first pane becomes 0px but the 80px of end-aligned slack puts the seam at x=80. The advertised endpoint is 80px past the reachable seam position on that path, and the pane shrinks 80px after the seam stops moving.
- evidence: read
- severity: medium
- fix: src/layout/strip/drag/dispatch.ts
- size: function
- cause: extent bounds and drag inversion omit slack for a fully end-aligned row
- confidence: sure

## A large redistribute drag jumps across a range that withholds a pane
- where: src/layout/strip/drag/admission.ts:48 (admittedTarget)
- scenario: In a 400px `overflowMode: 'unplaced'` strip, place A at 100px, give B share 1 and preferred width 150px, and leave C automatic and resize-locked. The row renders at 100/150/150. A 20px drag after A would write A=120px, B to a share rendering at 130px, and C=150px to hold its width. Admission counts B at 150px while it has a share, so C would be withheld and the drag is blocked. A single 150px drag writes A=250px, B=0px and C=150px, which fits and is accepted. End advertises the same jump. A continuous resize should stop at the first admission boundary, as the neighbor path does for a share becoming zero.
- evidence: read
- severity: medium
- fix: src/layout/strip/drag/dispatch.ts, src/layout/strip/drag/stored.ts
- size: function
- cause: redistribute checks endpoint admission without probing the approach to an explicit zero
- confidence: sure

## A stepped end-aligned seam jumps on a one-pixel drag from its rounding remainder
- where: src/layout/strip/drag/dispatch.ts:94 (dispatchStrip)
- scenario: In a 300px end-aligned strip with `step: 20`, store widths of 100px and 106px. Stepped layout rounds the second pane to 100px and then restores its 6px remainder, so the seam starts at x=194. Moving the pointer right one pixel asks for a 105px second pane. The trailing branch rounds directly to 100px and jumps the seam to x=200, six pixels from its start and five from the pointer. Keeping x=194 is closer, as the neighbor and spreading paths already allow for an off-step seam.
- evidence: read
- severity: low
- fix: src/layout/strip/step.ts
- size: function
- cause: trailing target selection omits the current off-step position
- confidence: sure

## Files read

src/layout/strip/bounds.ts
src/layout/strip/config.ts
src/layout/strip/drag/admission.ts
src/layout/strip/drag/dispatch.ts
src/layout/strip/drag/stored.ts
src/layout/strip/drag/travel.ts
src/layout/strip/extent.ts

<!-- done: 4 findings, files read: 7 -->
