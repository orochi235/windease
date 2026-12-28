## Pointer tracking drops overflowing panes drawn in the observed element's shadow root
- where: src/view-dom.ts:405 (pointOnDescendant)
- scenario: A custom element observed with `observePointer(el, { over: 'panes' })` draws an absolutely positioned pane beyond its border inside its open shadow root. The document hit over that pane names the observed element. The descent only includes roots containing the observed element, so it rejects that hit as a self hit and clears the layout pointer. Pointer tracking should continue over the pane.
- evidence: read
- severity: medium
- fix: src/view-dom.ts
- size: function
- cause: shadow hit-test descent stops before the pane's shadow root
- confidence: sure

## Rotated multicolumn fragments accept hits in their empty corners
- where: src/view-dom.ts:477 (fragmentBoxSizes), src/view-dom.ts:437 (pointInElementBox)
- scenario: A block with a registered hit box fragments across CSS columns inside a wrapper rotated 45 degrees. Its fragment bounds give equal absolute-axis equations and lineExtent declines blocks, so fragmentBoxSizes returns undefined for each fragment. A pointer inside a fragment's screen bounding rectangle but outside its rotated box is then accepted, including when it is over a neighboring pane.
- evidence: read
- severity: low
- fix: src/view-dom.ts
- size: design
- cause: singular fragment size recovery falls back to bounding-box hits
- confidence: sure

## Dragging one sidebar moves its resize-locked sibling under a shared floor
- where: src/workspace.ts:693 (scaledSiblings)
- scenario: A 400px row has two sidebars saved at 200px each around a center with a 100px floor. Both sidebars draw at 150px. Lock the right sidebar and drag the left seam 10px left. The write saves 140px on the left and leaves 200px saved on the right. The next arrange scales those requests to about 124px and 176px, so the locked sidebar grows and the active seam overshoots. The locked sidebar should stay at 150px while the left draws at 140px.
- evidence: read
- severity: medium
- fix: src/workspace.ts
- size: design
- cause: the shared floor recomputes from the locked sibling's saved size
- confidence: sure

## Dragging a sidebar jumps both widths when the center is at its ceiling
- where: src/workspace.ts:693 (scaledSiblings)
- scenario: In a row 800px wide, both sidebars have saved widths of 100px and the flexible center has a 450px ceiling. The sidebars draw at 175px each. A 10px outward drag saves 185px on the active side while its sibling stays saved at 100px. The next arrange apportions 350px in a 185:100 ratio, yielding about 227px and 123px. The seam should move 10px with its sibling holding at 175px.
- evidence: read
- severity: medium
- fix: src/workspace.ts
- size: function
- cause: dispatch preserves siblings adjusted down by floors and omits those adjusted up by ceilings
- confidence: sure

## An unsized fixed-width root can disappear from the shared width budget
- where: src/workspace.ts:444 (columnExtent)
- scenario: Two fixed-width left roots stack beside a flexible center, with a third fixed-width root on the right. A measurement shows left widths of 200px each, a 200px center at its floor, and a 100px right root. Set the upper left root's saved width to 100px while the lower left root keeps its 200px CSS width. The lower root is treated as stretched by its formerly equal-width sibling and excluded from the budget. The right seam now offers 100px of growth, even though the left column still occupies 200px and any rightward size increase takes the center below its floor.
- evidence: read
- severity: medium
- fix: src/workspace.ts
- size: design
- cause: equal measured widths are taken as evidence of stretching
- confidence: sure

## A shared sidebar's width is budgeted before its other seam clamps it
- where: src/workspace.ts:377 (workspaceSizing)
- scenario: A left root spans two rows. On the top 400px row it shares a flexible center capped at 100px with a right root, and both sidebars request 100px. On the bottom 300px row it shares a seam with a flexible root whose floor is 200px. The top calculation allocates 150px to each sidebar. The bottom seam ultimately clamps the left root to 100px, but the right root is still budgeted against 150px on the left and draws at 150px. The top center gets 150px despite its cap. Drawing the right root at 200px satisfies both rows.
- evidence: read
- severity: medium
- fix: src/workspace.ts
- size: design
- cause: group projections use provisional widths before intersecting the seam limits
- confidence: sure

## Files read

src/view-dom.ts
src/view.ts
src/workspace.ts

<!-- done: 6 findings, files read: 3 -->
