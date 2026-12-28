## An overflowing shadow child cannot extend its own host's hit area
- where: src/view-dom.ts:405 (pointOnDescendant)
- scenario: Call ContainerHost.observePointer(customElement, { over: 'panes' }) and let a pane in the element's open shadow root extend beyond its border box without clipping. A point on that pane outside the host box is retargeted to the host by document.elementFromPoint. The host's own shadow root is absent from the roots list, and the final hit !== el check rejects the hit. The layout should keep receiving the pointer over the painted pane.
- evidence: read
- severity: medium
- fix: src/view-dom.ts
- size: function
- cause: hit testing stops at the target's own shadow boundary
- confidence: sure

## Rotating a column-fragmented target 45 degrees makes empty corners hittable
- where: src/view-dom.ts:437 (pointInElementBox)
- scenario: Bind ContainerHost.observePointer to a block split across two CSS columns under a 45-degree rotation. The absolute-value matrix is singular, lineExtent declines the block, and the missing-size branch accepts its entire fragment bounding box. A point near the corner of that box, outside both drawn fragments, still feeds the layout a pointer.
- evidence: read
- severity: low
- fix: src/view-dom.ts
- size: design
- cause: ambiguous fragment bounds accepted as painted geometry
- confidence: sure

## Dragging a ceiling-adjusted sidebar moves the opposite sidebar too
- where: src/workspace.ts:693 (scaledSiblings)
- scenario: In an 800px row, give each sidebar a saved width of 100px and the flexible center a 400px maximum. The sidebars draw at 200px each. Dragging the left seam 20px toward the center writes 220px for the left and leaves the right saved at 100px. The next arrangement distributes 400px across those saved widths, drawing the left at 275px and the right at 125px. The seam should travel 20px and the right sidebar should stay at 200px.
- evidence: read
- severity: medium
- fix: src/workspace.ts
- size: function
- cause: sibling writeback handles shrunk sizes only
- confidence: sure

## A fixed-width stacked sidebar is mistaken for a stretched sidebar
- where: src/workspace.ts:444 (columnExtent)
- scenario: Stack two fixed-width sidebars to the left of one flexible center. Both measure 200px, the center measures 200px and has a 200px maximum. The upper sidebar has no saved size and keeps its CSS width of 200px. Set the lower sidebar's saved width to 100px. The upper sidebar already holds the column at 200px, but columnExtent drops its measured width because it matches the lower sidebar's old measurement. fitCeiling raises the lower sidebar back to 200px, overriding the new width even though 100px fits.
- evidence: read
- severity: medium
- fix: src/workspace.ts
- size: function
- cause: equal measured widths treated as evidence of CSS stretching
- confidence: sure

## A sibling write bypasses the resize lock of its other seam
- where: src/workspace.ts:701 (scaledSiblings)
- scenario: Put one right sidebar beside a lower center and an upper center, with a left sidebar beside the lower center only. Both sidebars are saved at 200px and compressed to 150px by the lower center's floor. Lock the upper center's resize axis. The two seams writing the right sidebar's width are now frozen, but dragging the left sidebar still writes 150px over the right sidebar's saved width through scaledSiblings. Growing the workspace later exposes the loss of the right sidebar's saved 200px width.
- evidence: read
- severity: medium
- fix: src/workspace.ts
- size: function
- cause: sibling writeback checks only the sized root's own lock
- confidence: sure

## Files read

src/view-dom.ts
src/view.ts
src/workspace.ts

<!-- done: 5 findings, files read: 3 -->
