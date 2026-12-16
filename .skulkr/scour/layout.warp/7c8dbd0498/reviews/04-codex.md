## Neighbor resize can partially commit before hitting a locked third pane
- where: src/layout/strip.ts:1384 (stripStrategy.dispatchAffordance)
- scenario: In a 300px neighbor strip, give three panes preferred widths of 60px and lock the third against resizing. Drag the first seam 10px right. The seam advertises only the first two panes in affects, so the host permits it. pinRest adds a 60px write for the third pane because otherwise it would fill 180px. The first two writes land before the third throws LockedError, leaving the third pane rendered at 180px. The gesture should be refused before any write when its required writes include a locked pane.
- evidence: read
- severity: high
- fix: src/layout/strip.ts, src/container-host.ts
- size: design
- cause: indirect writes omitted from lock validation
- confidence: sure

## An unplaced fixed pane can make preferred-size siblings squeeze in unplaced mode
- where: src/layout/strip.ts:1094 (placedOf)
- scenario: In a 300px strip with overflowMode unplaced, put two 200px preferred-width panes before a 400px fixed-width pane. Capacity testing ignores both preferred widths because the third pane states a fixed size. The third pane is then withheld, and resolveRow switches back to preferred sizing and squeezes the first two to 150px each. The row should show the first at 200px and withhold the other two.
- evidence: read
- severity: medium
- size: function
- cause: selection and sizing choose the sizing mode from different sets
- confidence: sure

## Scroll seam bounds exclude the current size and an allowed growth
- where: src/layout/strip.ts:357 (rawBoundsFor)
- scenario: Put two fixed 200px panes in a 300px scroll strip and give the first a max width of 400px. Its seam reports a maximum of 300px, but dispatch accepts a resize to 350px. With a 450px first pane and a 500px max, the same seam reports a current value of 450px outside its advertised range. The advertised bounds should match the reachable sizes and include the current value.
- evidence: read
- severity: medium
- size: function
- cause: viewport cap applied to scroll bounds only
- confidence: sure

## Growing a pane in a full end-aligned strip can leave its seam in place
- where: src/layout/strip.ts:1489 (stripStrategy.dispatchAffordance)
- scenario: In a 300px end-aligned strip, give three panes fixed widths of 100px and drag the second seam right. If the last pane is already at its 100px minimum, shareOut takes the growth from the first pane instead. The second pane grows while its start moves left by the same amount. Repeated rightward drags change the first two panes while the seam stays at x=200. The second seam should clamp when the trailing pane cannot give it room.
- evidence: read
- severity: medium
- size: function
- cause: resize borrows from before a seam that needs trailing space
- confidence: sure

## A stepped neighbor seam can move opposite the pointer at its maximum
- where: src/layout/strip.ts:1372 (stripStrategy.dispatchAffordance)
- scenario: In a 165px neighbor strip with step 10, make the first pane automatic with min 55px and max 65px and the second fixed at 100px. The rounding remainder leaves the first at 65px. Drag its seam right to 75px. The target rounds above the cap and is snapped down to 60px, so the first pane shrinks while the pointer moves right. A rightward drag at the maximum should leave the seam at 65px.
- evidence: read
- severity: medium
- size: line
- cause: snapped target crosses the current extent when clamped
- confidence: sure

## A stepped redistribute drag can store a width below the pane's minimum
- where: src/layout/strip.ts:1438 (stripStrategy.dispatchAffordance)
- scenario: Use step 10 in a 200px strip with a first pane at 55px, min 53px and max 57px, and let the second fill. Drag the first seam left toward 50px. The floor rounds up to 60px, then the max rounds down to 50px. Strip treats the resulting explicit 50px as intentionally below the minimum and displays it. There is no whole step in range, so the drag should preserve the legal current width.
- evidence: read
- severity: medium
- size: function
- cause: independently snapping the floor and ceiling creates an out-of-range target
- confidence: sure

## Tilt shrinks a turned pane's slot while its drawing keeps its old size
- where: src/layout/warp.ts:307 (tilt.apply)
- scenario: Put a card with preferred size 100×60 and turn 90 in a crossAlign start strip of height 200px, then wrap with tilt 1. Its 60×100 slot at the top shrinks to 40×67, but the copied turn metadata still tells React to draw the full 100×60 card rotated. Its footprint spills out of the reported slot and can paint across siblings. The drawn size should fit the warped slot.
- evidence: read
- severity: medium
- size: function
- cause: deformation leaves the turn drawing dimensions in the input space
- confidence: sure

## Tilted grid cell hit-testing disagrees with the drawn rectangles
- where: src/layout/warp.ts:770 (warp)
- scenario: Wrap a 200×200 grid with two 100px rows in tilt 1. At the center x, the first row's near edge projects to y≈83.3 and its rendered height is ≈66.7, so y=20 is inside the drawn first row. The point inverse instead maps y=20 to a negative row coordinate because the projected table y=0 is y=25. A cell drop probe at that visible point yields no cell when it should resolve the first row.
- evidence: read
- severity: medium
- fix: src/layout/warp.ts, src/layout/grid.ts
- size: design
- cause: point inverse uses perspective projection while cell rectangles use a near-edge affine approximation
- confidence: sure

## Tilt can leave a scrollbar after every pane fits in the warped viewport
- where: src/layout/warp.ts:628 (withDeformedOverflow)
- scenario: In a 300×200 horizontal scroll strip, use three 110px preferred-width panes with aspect 2.2 and crossAlign start. The flat row overflows 30px. Tilt 1 moves its right edge from x=330 to about x=253, with all three panes inside the viewport. The wrapper still reports 30px of right overflow and the host retains that empty scroll range. The overflow attributable to those panes should reflect the drawn edges.
- evidence: read
- severity: medium
- size: design
- cause: reported overflow retains the original extent of geometry that has moved
- confidence: sure

## A warped grid's sticky track seam keeps its unwarped inset
- where: src/layout/warp.ts:144 (mapResult)
- scenario: Wrap a scroll grid with a 100px first column marked sticky on x in swell with reach 100 and gain 2. Hold the layout pointer at x=100. The first cell grows to 150px wide and sticks at x=0, but its column seam lacks a childId, so it keeps its flat inset of 98px. Once stuck during horizontal scrolling, the seam runs roughly 50px inside the heading instead of following its right edge.
- evidence: read
- severity: medium
- fix: src/layout/warp.ts, src/layout/grid.ts
- size: design
- cause: sticky seam remapping requires a child id that track seams do not carry
- confidence: sure

## Nested warps invert drags with a hover pointer in the wrong coordinate space
- where: src/layout/warp.ts:596 (invertEvent)
- scenario: Wrap a swell strip in a second warp with tilt and feed it a hover point off the vanishing axis. Layout transforms the hover point through the outer tilt before positioning the inner swell field. During a seam drag the outer wrapper transforms the drag coordinates and leaves layoutPointer in screen coordinates. The inner swell then inverts against a differently centered field, so a drag writes a size inconsistent with the seam that was drawn.
- evidence: read
- severity: medium
- size: function
- cause: event forwarding translates the drag coordinates and retains the outer hover coordinates
- confidence: sure

## A stepped sticky seam jumps by the scroll offset on the first drag
- where: src/layout/strip.ts:1035 (steppedTarget)
- scenario: Use a 200px scroll strip with three 100px panes, neighbor resize, step 10, and the first pane sticky. Scroll 75px and drag the first seam 2px right from its center. React reconstructs the pointer using the stuck seam's layout x of 175px, and strip subtracts the original pane start of zero. It snaps the first pane to about 180px instead of keeping it at 100px until the pointer crosses the next step.
- evidence: read
- severity: medium
- fix: src/layout/strip.ts, src/react/affordances.tsx, src/react/AffordanceHandle.tsx
- size: function
- cause: absolute step targeting mixes stuck and unscrolled coordinates
- confidence: sure

## Content measurement reserves an unturned extent for a turned pane
- where: src/layout/strip.ts:190 (naturalAxis)
- scenario: In a horizontal strip with crossAlign start, turn a pane with content sizing on both axes and a measured box of 60×120 by 90 degrees. The main axis still reserves its measured width of 60px and placedRect halves the card to fit. It should reserve the rotated width of 120px, as it would for a 60×120 preferred-size card, and give the following pane room to flow around it.
- evidence: read
- severity: medium
- size: function
- cause: measured-size path bypasses rotation of the requested footprint
- confidence: sure

## Swell lifts a seam away from the pane edge it resizes
- where: src/layout/warp.ts:426 (swell.apply)
- scenario: Place two 200×100 panes side by side, then apply swell with reach 80 and lift 80 at x=200. Both pane centers are outside reach, so their shared edge stays at y=0 through 100. The seam is centered at full focus and moves to y=-80 through 20. A user can no longer grab the seam halfway down the visible edge, even though neither pane moved there.
- evidence: read
- severity: medium
- size: function
- cause: affordance cross-axis movement uses its own focus instead of its pane's
- confidence: sure

## Files read

src/layout/strip.ts
src/layout/turn.ts
src/layout/warp.ts
src/layout/zoom.ts

<!-- done: 14 findings, files read: 4 -->
