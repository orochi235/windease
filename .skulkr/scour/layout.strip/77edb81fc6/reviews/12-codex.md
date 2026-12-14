## A redistribute drag can replace the visible neighbor with a withheld pane
- where: src/layout/strip/drag/dispatch.ts:242 (dispatchStrip)
- scenario: In a 300px unplaced strip with fixed widths A=100px, B=250px, and C=100px, A and C render. Drag the seam between them 60px left in the default resize mode. The strategy writes A=40px, so B now fits and displaces C during the drag. The neighbor path uses the same row selection but clamps before the same substitution can occur.
- evidence: read
- severity: medium
- size: function
- cause: admission preservation runs only for neighbor resize
- confidence: sure

## An overlapping neighbor seam can arm a bury before the pane reaches its floor
- where: src/layout/strip/layout.ts:84 (seamData)
- scenario: With three 160px panes in a 300px overlap strip, default peek, neighbor resize, overshoot hide, and a 40px minimum on the middle pane, its trailing seam starts at x=230 and reaches x=64 at the floor. The bounds instead advertise 120px of remaining travel, the width difference. A single 150px leftward drag moves the seam to x=80 with the middle pane still 56px wide, yet the host counts 30px of overshoot and arms hide at the default 24px threshold.
- evidence: read
- severity: medium
- fix: src/layout/strip/bounds.ts, src/layout/strip/drag/travel.ts
- size: function
- cause: bury bounds measure pane width instead of overlap seam travel
- confidence: sure

## A resize that would start overlap shrinks a sibling instead
- where: src/layout/strip/drag/dispatch.ts:217 (dispatchStrip)
- scenario: With two fixed 100px panes in a 250px overlap strip, drag the first seam 75px right. The first pane grows to 175px, but the second is rewritten to 75px and never overlaps. Both can retain their requested widths at 175px and 100px by reducing the second pane's start to x=150, as overlap mode promises.
- evidence: read
- severity: medium
- fix: src/layout/strip/drag/travel.ts
- size: function
- cause: resize chooses overlap arithmetic only from the starting row
- confidence: sure

## Center-justified resize overshoots when a scroll row goes from overflowing to fitting
- where: src/layout/strip/drag/travel.ts:102 (seamGrowth)
- scenario: In a 300px center-justified scroll strip with two 200px fixed panes, drag the first seam 120px left. The first 100px should remove overflow one for one, then the remaining 20px of seam travel should shrink the pane another 40px, to 60px, landing at x=80. The calculation doubles the entire drag, clamps the first pane to 0px, and lands at x=50.
- evidence: read
- severity: medium
- fix: src/layout/strip/drag/dispatch.ts
- size: function
- cause: negative free space is ignored when converting shrink travel
- confidence: sure

## Growing a deliberately small pane can shrink a resize-locked sibling
- where: src/layout/strip/bounds.ts:27 (resizeCeiling)
- scenario: In a 120px strip, A has an explicit 20px width and a 100px minimum, and B is resize-locked at an explicit 100px with no minimum. The seam advertises a 100px maximum for A despite zero spare room. Dragging right by 20px writes A at 40px and holds B's stored size at 100px. The allocator floors A at its 40px request and squeezes B to 80px. The gesture should clamp without changing B's rendered width.
- evidence: read
- severity: medium
- fix: src/layout/strip/drag/dispatch.ts
- size: function
- cause: ceiling raises available space to an undersized pane's nominal floor
- confidence: sure

## Step rounding can give a deliberately zero-width pane visible space
- where: src/layout/strip/step.ts:66 (stepped)
- scenario: In a 185px strip with step 10 and explicit widths 100px, 100px, and 0px, squeezing produces 92.5px, 92.5px, and 0px. Snapping gives 90px, 90px, and 0px, then the remainder loop puts 5px into the last pane. An intentionally zero-width pane can thus reopen when the viewport shrinks.
- evidence: read
- severity: medium
- size: line
- cause: explicit zero panes can absorb rounding drift from siblings
- confidence: sure

## A withheld pane can stop a neighbor seam short of its floor while overshoot still buries the dragged pane
- where: src/layout/strip/layout.ts:102 (seamData)
- scenario: In a 300px unplaced strip with fixed widths A=100px, B=250px, C=100px, configure neighbor resize and overshoot hide. A and C render. Drag their seam 150px left in one move. Admission preservation holds A just above 50px because B would enter at 50px, but the original bounds still name A's 0px floor as the bury endpoint. The host counts 50px of overshoot and arms hide even though the floor is unreachable.
- evidence: read
- severity: medium
- fix: src/layout/strip/drag/dispatch.ts, src/layout/strip/bounds.ts
- size: function
- cause: bury eligibility omits the admission constraint
- confidence: sure

## A measured pane can lose its entire main extent on the final frame of a turn
- where: src/layout/strip/shape.ts:10 (preferredAxis)
- scenario: A headless host supplies a natural size of 100×50 through setNaturalSize for a pane with no preferred size and animates its turn from 90° to 0° in a default horizontal strip. As the angle approaches zero, the pane reserves nearly 100px. At zero, turnOf stops supplying an angle, preferredAxis ignores the same measured box, and the pane snaps to the default 0px width. Ending the animation should retain the upright footprint.
- evidence: read
- severity: medium
- fix: src/layout/strip/extent.ts
- size: function
- cause: zero degrees discards the intrinsic extent along with drawing metadata
- confidence: sure

## Zoomed content jumps in size at an exact quarter turn
- where: src/layout/strip/shape.ts:85 (zoomedStripRect)
- scenario: Zoom a pane with a 100×50 preferred box in a 300×300 strip viewport and animate it from 45° to 90°. Just before 90°, the drawn box tends toward 300×150. At exactly 90° it becomes 300×300, distorting the pane's aspect at the end of the animation.
- evidence: read
- severity: low
- size: function
- cause: the quarter-turn shortcut bypasses intrinsic aspect fitting
- confidence: sure

## The documented defaultItemSize rule fails beside a pixel-sized pane
- where: src/layout/strip/config.ts:11 (StripConfig.defaultItemSize)
- scenario: Configure a 400px toolbar with fill false and defaultItemSize 80, then give its first pane a 100px placement width and leave the second hintless. The second pane fills 300px, despite the option promising 80px for hintless panes in this configuration. Adding one stored size switches the entire row away from defaults in the ordinary squeeze path.
- evidence: read
- severity: low
- fix: src/layout/strip/row.ts
- size: function
- cause: a row-wide sizing switch overrides the documented per-item default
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

<!-- done: 10 findings, files read: 14 -->
