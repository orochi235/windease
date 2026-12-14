## A full end-aligned row shrinks a pane when its seam cannot move
- where: src/layout/strip/drag/dispatch.ts:157 (dispatchStrip)
- scenario: In a 200px end-aligned row with two 100px fixed panes and a 100px max on the second, the seam reports that it is at its left limit. Drag left by 20px and the first pane still shrinks to 80px. The row shifts right by 20px and the seam stays in place. The first pane should keep its size when the second cannot absorb anything.
- evidence: read
- severity: medium
- fix: src/layout/strip/drag/travel.ts
- size: function
- cause: redistribution leaves the requested primary resize intact even when no recipient can absorb it
- confidence: sure

## Overlap makes an interior seam travel less than the requested distance
- where: src/layout/strip/drag/dispatch.ts:128 (dispatchStrip)
- scenario: In a 200px overlap row with three 100px fixed panes, give the middle pane a max of 200px and drag its seam right by 10px. The middle pane grows 10px but both gaps tighten from -50px to -55px, so the seam moves from x=150 to x=155. It can reach x=160 with a 20px size change and should follow the drag there.
- evidence: read
- severity: medium
- fix: src/layout/strip/row.ts, src/layout/strip/bounds.ts
- size: function
- cause: resize uses pane growth as seam travel even when overlap changes preceding gaps
- confidence: sure

## Extent admission and layout disagree about preferred sizes in mixed rows
- where: src/layout/strip/row.ts:42 (resolveRow)
- scenario: A 400px strip under `overflowMode: 'unplaced'` admits a pane with a preferred width of 100px and a pane with an explicit width of 80px at those widths. It renders them at 320px and 80px because the explicit pane switches the preferred one to fill sizing. The unplaced-mode contract and the admission pass size the 100px pane at its full requested extent.
- evidence: read
- severity: medium
- fix: src/layout/strip/placed.ts
- size: function
- cause: extent admission always reads preferred sizes while allocation drops them in mixed rows
- confidence: sure

## A stepped neighbor drag moves a third pane
- where: src/layout/strip/drag/dispatch.ts:77 (dispatchStrip)
- scenario: In a 305px neighbor row with step 10, give the first and third panes explicit widths of 100px and leave the middle pane automatic. The initial widths are 100/105/100. Move the first seam right 10px. Dispatch asks for 110/95/100, but pinning the middle pane to pixels changes where layout puts its rounding remainder. The row renders 110/100/95, moving the second seam even though only the first seam was dragged.
- evidence: read
- severity: medium
- fix: src/layout/strip/step.ts, src/layout/strip/drag/stored.ts
- size: design
- cause: storing the automatic neighbor changes which pane receives the quantization remainder
- confidence: sure

## Redistribution changes a resize-locked fill pane through reflow
- where: src/layout/strip/drag/dispatch.ts:138 (dispatchStrip)
- scenario: In a 300px strip with an explicit 100px first pane and two automatic panes, resize-lock the middle pane and drag the first seam right 20px. The simulation renders 120/90/90 and the seam lands at x=120, so dispatch proposes only the first pane's patch. The host accepts it and the locked pane shrinks from 100px to 90px, even though the strip could hold it at 100px and take 20px from the unlocked last pane.
- evidence: read
- severity: medium
- fix: src/layout/strip/layout.ts, src/layout/strip/drag/travel.ts
- size: design
- cause: the seam declares only its primary pane and accepts nominal reflow without checking locked siblings
- confidence: sure

## Stepping can undo the oversized first pane's viewport clamp
- where: src/layout/strip/step.ts:42 (snapAxis)
- scenario: In a 95px strip with `overflowMode: 'unplaced'` and step 10, give its first pane a 120px preferred width and a 110px minimum. Layout initially clamps the lone oversized pane to 95px. Stepping rounds that up to 100px because 100px is still below the minimum, then excludes it from remainder correction. The default oversize clamp should keep it inside the 95px viewport.
- evidence: read
- severity: medium
- fix: src/layout/strip/row.ts
- size: function
- cause: quantization runs after viewport clamping and excludes a clamped below-floor pane from remainder correction
- confidence: sure

## A resize lock hides the control for showing a hidden pane
- where: src/layout/strip/handles.ts:100 (revealHandles)
- scenario: Bury a sidebar with `overshoot: 'hide'`, then set its resize lock while it is hidden. The generated reveal handle declares that the sidebar is affected by resizing, so the host filters it out. The reveal gesture only calls `showNode` and preserves placement, so it should stay available under a resize lock.
- evidence: read
- severity: low
- fix: src/container-host/compute.ts
- size: line
- cause: the reveal handle declares a resize target for a lifecycle-only operation
- confidence: sure

## Neighbor resizing can turn proportional panes into fixed pixels
- where: src/layout/strip/drag/stored.ts:93 (toStored)
- scenario: Give three panes a share of 1 each in a 300px strip and drag the first neighbor seam right by 50px. The targets are 150/50/100. The initial weights for the edited panes are 0.5 and 1/6 while the untouched pane keeps weight 1. Repair recalculates both edited weights against the same old total, so neither lands on its target and both fall back to pixels. At 600px the panes render 150/50/400 instead of scaling to 300/100/200.
- evidence: read
- severity: medium
- size: function
- cause: simultaneous share repairs each assume the other edited weights stay unchanged
- confidence: sure

## A turn makes preferred size override an available content measurement
- where: src/layout/strip/extent.ts:57 (naturalAxis)
- scenario: A vertical scroll strip receives a child with `sizing: { h: 'content' }`, turn 90°, preferred size 60×40 and measured natural size 120×40. Rotating the measured content needs 120px along the strip, but `drawnBox` selects the preferred width and the pane reserves only 60px. The content-sizing request should use the available measurement for the rotated footprint.
- evidence: read
- severity: medium
- fix: src/layout/strip/shape.ts
- size: function
- cause: the measured-size path delegates to a box resolver that prefers hints over measurements
- confidence: sure

## A negative gap lets an oversized pane bypass the unplaced clamp
- where: src/layout/strip/placed.ts:48 (placedOf)
- scenario: In a 150px unplaced strip with the documented negative-gap overlap pattern, give the first pane a fixed width of 180px, the second 30px, and set the gap to -60px. Admission counts the pair as 150px, while the first pane still extends to x=180. The row reports 30px of overflow under the default oversize clamp, which should keep the oversized first pane inside the viewport.
- evidence: read
- severity: low
- fix: src/layout/strip/row.ts
- size: function
- cause: size admission tracks the trailing cursor and clamping only handles a lone placed pane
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
