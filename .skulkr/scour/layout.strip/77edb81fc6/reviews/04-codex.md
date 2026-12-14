## Overlap can report overflow that it has room to absorb
- where: src/layout/strip/row.ts:194 (overlapSpacing)
- scenario: Lay out fixed widths 100, 200 and 30 in a 230px strip with overlap and no gap. Both gaps become −50px, so the middle pane begins at 50px and ends at 250px even though the last pane ends at 230px. Starts at 0, 24 and 200 would preserve the default 24px peek and fit all three panes without overflow.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: overlap budget constrains the last edge only
- confidence: sure

## Stepping can undo the oversized-first-pane clamp
- where: src/layout/strip/row.ts:27 (mainSizes)
- scenario: In a 106px strip with `overflowMode: 'unplaced'`, default oversize behavior, and `step: 10`, give the first pane a preferred width of 200px and a minimum width of 115px. The first-pane exception clamps it to 106px, then stepping rounds it up to 110px because that is still below its floor. The pane reports 4px of overflow despite the clamp.
- evidence: read
- severity: medium
- fix: src/layout/strip/step.ts
- size: function
- cause: stepping runs after the viewport clamp
- confidence: sure

## A neighbor drag can change a third pane when stepping is enabled
- where: src/layout/strip/drag/dispatch.ts:77 (dispatchStrip)
- scenario: In a 154px strip with `step: 10` and neighbor resizing, place a 50px fixed pane, an automatic pane, and another 50px fixed pane. They render at 50/54/50. Move the first seam right 10px. Dispatch stores 60/44 for its pair and pins the last pane at 50, but the next layout rounds the middle pane to 40 and assigns the 4px remainder to the last pane. The result is 60/40/54, moving the second seam as well.
- evidence: read
- severity: medium
- fix: src/layout/strip/drag/stored.ts, src/layout/strip/step.ts
- size: design
- cause: writing the automatic pane changes which pane receives the rounding remainder
- confidence: sure

## A locked redistribution recipient leaves a seam visible but unable to move
- where: src/layout/strip/layout.ts:119 (layoutStrip)
- scenario: Use three 100px fixed panes in a 300px strip with default redistribution and lock the middle pane's resize. The first seam is visible and advertises room to grow because its affects list names only the first pane. Drag it 30px right and dispatch proposes 130/85/85. The host rejects the whole update because the middle pane is locked, even though the last pane can give up all 30px.
- evidence: read
- severity: medium
- fix: src/layout/strip/drag/travel.ts, src/layout/strip/drag/dispatch.ts, src/layout/strip/bounds.ts
- size: design
- cause: redistribution treats resize-locked siblings as available recipients
- confidence: sure

## An undersized sibling consumes resize room it does not need
- where: src/layout/strip/bounds.ts:15 (resizeCeiling)
- scenario: Use a 200px strip containing fixed panes of 100px and 20px, with a 100px minimum hint on the second pane. The second pane renders at its intentional 20px size. The first seam advertises a maximum of 100px and ignores a drag to the right, even though the first pane can grow to 180px without changing the second.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: resize ceiling reserves the sibling's hint floor instead of its effective floor
- confidence: sure

## A neighbor drag can turn proportional panes into fixed-pixel panes
- where: src/layout/strip/drag/stored.ts:96 (toStored)
- scenario: Start with three equal shares of 0.5 in a 300px strip and move the first neighbor seam 20px right. The strategy targets 120/80/100. It first computes 0.4 and about 0.267 for the changed panes, then adjusts each share assuming the other's initial value remains in place. Both adjustments miss their targets when applied together, so the two dragged panes store 120px and 80px. After widening to 600px, the third pane takes 400px instead of all three panes retaining their new proportions.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: simultaneous share repair uses stale normalization weights
- confidence: sure

## Unplaced mode can hide panes that fit at their declared shares
- where: src/layout/strip/placed.ts:48 (placedOf)
- scenario: Give two panes a preferred width of 200px and a share of 0.5 each in a 300px strip. With `overflowMode: 'unplaced'`, admission rejects the second pane using the 200px hints, then sizing ignores those hints and renders the first at 300px. Both panes fit at 150px using the same share rules as the sizing pass.
- evidence: read
- severity: medium
- fix: src/layout/strip/row.ts
- size: design
- cause: capacity selection uses preferred widths that shares override
- confidence: sure

## Reopening a deliberately undersized pane can jump past the pointer
- where: src/layout/strip/drag/dispatch.ts:107 (dispatchStrip)
- scenario: In a 250px strip with default redistribution, set the first pane to 20px with a 100px minimum hint and set the second to 100px. Drag the first seam 1px toward growth. Dispatch clamps the new width to 100px, moving the seam 80px despite 130px of free space. The first pane should grow from its current width by the drag amount, as it does under neighbor resizing.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: redistribution uses the hint floor as the lower bound when reopening a sliver
- confidence: sure

## The full end-aligned seam can resize panes before it past its advertised stop
- where: src/layout/strip/drag/dispatch.ts:156 (dispatchStrip)
- scenario: Use three fixed 100px panes in a 300px end-aligned strip and cap the last at 110px. The seam after the middle pane advertises a minimum offset of 190px. Drag it left by 40px. The last pane grows by 10px, but redistribution takes the extra 30px from the middle pane and gives it to the first, leaving widths of 130/60/110. The seam ends at 190px but the first seam moves 30px even though the dragged seam reached its stop after only 10px.
- evidence: read
- severity: medium
- fix: src/layout/strip/bounds.ts, src/layout/strip/drag/travel.ts
- size: function
- cause: full trailing dispatch ignores its after-seam capacity limit
- confidence: sure

## A stepped seam can disable overshoot at its reachable floor
- where: src/layout/strip/layout.ts:112 (layoutStrip)
- scenario: With 100px panes in a 200px strip, neighbor resizing, `step: 10`, `overshoot: 'hide'` and a 55px floor on the first pane, the seam stops at 60px and reports `atMin`. Further leftward travel never arms hiding because the bury check requires the snapped endpoint to reach the exact 55px hint, which the resize path cannot land on.
- evidence: read
- severity: low
- fix: src/layout/strip/bounds.ts
- size: function
- cause: bury eligibility tests the unsnapped floor against a snapped endpoint
- confidence: sure

## An automatic resize-locked pane can shrink during redistribution
- where: src/layout/strip/drag/dispatch.ts:150 (dispatchStrip)
- scenario: In a 300px strip, use a fixed 100px first pane and two automatic siblings, each initially 100px. Lock resize on the middle pane and drag the first seam right by 20px. The nominal layout lands the seam exactly where requested, so dispatch writes only the first pane and the host sees no locked proposal. The middle pane still shrinks to 90px even though the unlocked last pane could absorb the full 20px.
- evidence: read
- severity: medium
- fix: src/layout/strip/drag/stored.ts, src/layout/strip/drag/travel.ts
- size: design
- cause: dispatch checks whether the seam lands and overlooks indirect changes to locked extents
- confidence: sure

## Reveal handles in neighboring slots can occupy the same rectangle
- where: src/layout/strip/handles.ts:83 (revealHandles)
- scenario: In a 204px strip with neighbor resizing, hide overshoot and no gap, leave visible panes of 100px, 4px and 100px. Put two hidden children before the 4px pane and one before the last pane. The second handle for the narrow pane's slot and the first handle for the next slot both start at x=106 and have the same width and height, so one covers the other and cannot be selected by pointer.
- evidence: read
- severity: low
- fix:
- size: function
- cause: handle spacing resolves collisions only among handles assigned to the same slot
- confidence: sure

## A turned pane can lose its cross-axis alignment after it shrinks
- where: src/layout/strip/shape.ts:43 (crossOf)
- scenario: Give a pane a preferred box of 100×200, a quarter turn, and a fixed main width of 100px in a horizontal strip with `crossAlign: 'start'` and enough height. Cross sizing reserves 100px from the unscaled turn, then drawing scales the rotated footprint to 100×50 and centers it in that rect. The visible pane starts 25px down instead of aligning at the start of the row.
- evidence: read
- severity: low
- fix:
- size: function
- cause: cross alignment uses the intrinsic rotated size before the main-axis scale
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
