## Stepped neighbor resize changes a third pane
- where: src/layout/strip/drag/stored.ts:146 (pinRest)
- scenario: A 305px strip has fixed 100px panes A and C and an automatic 105px pane B, with step 10 and neighbor resize. Drag A/B right by 10px. The proposals store 110px and 95px, but all panes are now explicit, so step rounding gives the remainder to C. The row renders [110, 100, 95] instead of [110, 95, 100]. Pinning C at its existing 100px cannot hold it.
- evidence: read
- severity: medium
- fix: src/layout/strip/step.ts, src/layout/strip/drag/dispatch.ts
- size: design
- cause: resize writes change which pane receives the step remainder
- confidence: sure

## Unplaced mode can reject a pane that would fit under the row's actual sizing rules
- where: src/layout/strip/placed.ts:48 (placedOf)
- scenario: In a 300px strip with overflowMode unplaced, A has a fixed 100px size and B has a preferred width of 260px and a minimum of 60px. Capacity selection withholds B based on 100 + 260, even though the same row with both panes uses explicit-size sizing, ignores preferredSize, and gives them 100px and 200px.
- evidence: read
- severity: medium
- fix: src/layout/strip/row.ts
- size: function
- cause: extent selection forces hint sizing in a pixel-sized row
- confidence: sure

## An uncapped scroll pane cannot be dragged wider than the viewport
- where: src/layout/strip/bounds.ts:21 (resizeCeiling)
- scenario: A 300px scrolling strip contains fixed panes 300px and 100px, the latter with a 100px minimum. With no maximum on the first pane, its seam ignores a rightward 50px drag. Adding a 500px maximum lets it grow to 350px, even though adding a maximum should constrain rather than unlock growth.
- evidence: read
- severity: medium
- fix: src/layout/strip/drag/dispatch.ts
- size: function
- cause: missing maximum falls back to the viewport's remaining extent in scroll mode
- confidence: sure

## A turned content-sized pane uses its preferred width in place of its measured width
- where: src/layout/strip/extent.ts:58 (naturalAxis)
- scenario: A pane asks for content sizing on x, has measured size 180 by 40 and preferred size 100 by 40, and turns 45 degrees. Its 180px width controls before the turn; with the turn it reserves the rotated 100-by-40 footprint of about 99px, although its measured 180-by-40 footprint needs about 156px.
- evidence: read
- severity: medium
- fix: src/layout/strip/shape.ts
- size: function
- cause: turned measurement uses the preferred-first drawing box
- confidence: sure

## Trailing reveal handles can be entirely outside an overflowing viewport
- where: src/layout/strip/handles.ts:87 (revealHandles)
- scenario: In a 300px wide strip with default squeeze and overshoot hide, a visible pane has a 400px minimum and a hidden sibling follows it. The reveal affordance occupies x=396–400, outside the clipped non-scrolling viewport, so it cannot be dragged open there.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: trailing reveal handles anchor to the overflowing content edge
- confidence: sure

## A small redistribute drag jumps a deliberately undersized pane to its floor
- where: src/layout/strip/drag/dispatch.ts:107 (dispatchStrip)
- scenario: A palette is intentionally stored at 20px with a 100px minimum, beside a fixed 100px pane in a 300px strip. On the default redistribute seam, dragging right by 1px writes 100px and moves the seam 80px. The 20px rendered extent is legal and the seam should allow gradual growth from it, as neighbor resize does.
- evidence: read
- severity: medium
- fix: —
- size: line
- cause: resize uses the declared minimum even when the rendered pane is already under it
- confidence: sure

## Redistribution lets a locked sibling veto a drag another pane can absorb
- where: src/layout/strip/drag/travel.ts:52 (shareOut)
- scenario: A 300px row has fixed 100px panes A, B and C, with only C resize-locked. The default seam after A is visible. Dragging it right by 30px proposes A=130, B=85 and C=85, so ContainerHost refuses the entire proposal. Unlocked B could give up all 30px while C holds its size.
- evidence: read
- severity: medium
- fix: src/layout/strip/drag/dispatch.ts, src/layout/strip/bounds.ts
- size: function
- cause: redistribution treats locked panes as eligible recipients and donors
- confidence: sure

## An overlapping row's second seam moves only half the pointer distance
- where: src/layout/strip/drag/dispatch.ts:152 (dispatchStrip)
- scenario: In a 300px overlap strip with three 160px fixed panes and default peek, the second seam starts at x=230. Drag it left by 20px in default resize mode. B shrinks to 140px, but the inter-pane spacing expands from -90px to -80px and the seam lands at x=220 instead of x=210.
- evidence: read
- severity: medium
- fix: src/layout/strip/drag/travel.ts, src/layout/strip/bounds.ts
- size: function
- cause: resize ignores the change in overlap spacing ahead of the seam
- confidence: sure

## A stepped oversized pane can shrink below the advertised clamp
- where: src/layout/strip/step.ts:60 (stepped)
- scenario: Use overflowMode unplaced and step 10, with the default oversize clamp and a 94px viewport. A single pane with a 100px minimum is first clamped to 94px, then snapped down to 90px and excluded from remainder adjustment because it is under its floor. The step removes four pixels from the clamped row.
- evidence: read
- severity: low
- fix: src/layout/strip/row.ts
- size: function
- cause: the oversize clamp runs before snapping and its result cannot receive the remainder
- confidence: sure

## A reveal-only handle is suppressed by the pane's resize lock
- where: src/layout/strip/handles.ts:100 (revealHandles)
- scenario: With neighbor resize and overshoot hide, a host hides a sidebar with hideNode while the sidebar has lock.resize. Its reveal handle is filtered by ContainerHost because it names the sidebar in affects. The handle only calls showNode, which preserves the pane's stored size and is allowed with that lock.
- evidence: read
- severity: medium
- fix: —
- size: line
- cause: a visibility-only affordance declares a resize target
- confidence: sure

## Dragging a capped proportional pane can silently make it pixel-sized
- where: src/layout/strip/drag/stored.ts:104 (toStored)
- scenario: A 400px row has two panes with shares of 0.5 and caps of 100px. Drag the first pane to 80px and then shrink the viewport to 120px. The drag falls back to a stored 80px size because positive weights fill both caps at the original width. On the smaller viewport the panes become 80px and 40px, losing their proportional sizing even though neither pane asked for pixels and the dragged pane never reached zero.
- evidence: read
- severity: medium
- fix: src/layout/strip/row.ts, src/layout/resize.ts
- size: design
- cause: normalized shares cannot represent deliberate slack when every pane has a cap
- confidence: sure

## A full end-aligned row writes sizes when the seam cannot move left
- where: src/layout/strip/drag/dispatch.ts:157 (dispatchStrip)
- scenario: In a 300px end-aligned row, three panes start at 100px each. C has a 100px maximum. The seam after B correctly reports atMin because C cannot grow. A leftward pointer drag of 20px still changes A to 120px and B to 80px by sending the remainder backward. The seam stays at x=200 while a different seam moves.
- evidence: read
- severity: medium
- fix: src/layout/strip/drag/travel.ts
- size: function
- cause: end-aligned leftward redistribution falls back to panes before the seam despite the advertised limit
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

<!-- done: 12 findings, files read: 14 -->
