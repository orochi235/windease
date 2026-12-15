## An overflowing strip puts the trailing reveal handle outside the viewport
- where: src/layout/strip/handles.ts:73 (revealHandles)
- scenario: A 300px strip with neighbor resize and hide-on-overshoot has two visible panes with 200px floors and a hidden last pane. Under the default squeeze mode the visible row ends at x=400. The reveal handle occupies x=396–400, beyond the clipped viewport, so the user cannot grab the handle to reopen the last pane. It needs a reachable position in the viewport.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: reveal packing ends at the content edge even in clipped overflow modes
- confidence: sure

## A proportional pane can consume admission space it never uses
- where: src/layout/strip/placed.ts:50 (placedOf), src/layout/strip/row.ts:136 (intrinsicAxis)
- scenario: In a 300px unplaced strip, A has share 0.25 and preferred width 250px, B has fixed width 100px, and C has fixed width 100px. Admission charges A 250px and withholds B and C. The sizing pass ignores A's preferred width and normalizes its share to consume 300px. Both fixed panes should fit, with A sharing the remaining 100px.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: the admission calculation uses a preferred width that share allocation discards
- confidence: sure

## Focus succession can choose a zero-width pane
- where: src/layout/strip/strategy.ts:48 (shownChildren)
- scenario: In a filled strip ordered A, B, C, resize B to 0px with its seam while leaving A and C visible. Then hide focused A. The successor search can choose B ahead of C because the query only checks capacity and collapse-policy extents. B has no visible area, and geometry-based navigation already excludes it. The visibility query should exclude B when the viewport and sizing inputs are available.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: visibility checks policy collapse but ignores rendered extent
- confidence: sure

## Step rounding can leave three panes off the grid when one could absorb the remainder
- where: src/layout/strip/step.ts:87 (stepped)
- scenario: Three auto-sized panes fill an 81px row with a 10px step. The second and third have 26px floors, so all start at 27px and snap to 30px. The remainder loop subtracts 4px from the last, 4px from the middle and 1px from the first, rendering 29/26/26. The first can take the entire remainder at 21px, leaving both other panes on their 30px step while preserving the row total and floors.
- evidence: read
- severity: low
- fix:
- size: function
- cause: the remainder loop takes partial adjustments before looking for a single pane with sufficient room
- confidence: sure

## A strip pane sized by its slot ignores an explicit turn until zoomed
- where: src/layout/strip/shape.ts:75 (placedRect), src/layout/strip/shape.ts:87 (zoomedStripRect)
- scenario: A pane in a filled strip has a fixed placement width of 120px, a 200px cross extent and no preferred size or content measurement. Calling `store.turnTo(id, 90, ...)` leaves its rendered content upright because the normal path returns the plain rect when there is no intrinsic box. Zooming that same pane immediately applies its 90° turn using a box derived from the slot. The turn should also render in the ordinary strip.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: the normal placement path requires an intrinsic box while the zoom path can derive one from the slot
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
