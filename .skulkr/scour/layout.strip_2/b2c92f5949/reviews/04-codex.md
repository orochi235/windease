## A share-sized pane can create scroll overflow from an unused default width
- where: src/layout/strip/row.ts:55 (resolveRow)
- scenario: In a 200px scroll strip with `fill: false` and `defaultItemSize: 80`, put a 180px fixed pane beside a pane with `share: 1` and no size hints. The intrinsic budget charges the share pane 80px even though its resolved request uses only the share. It receives 80px and triggers 60px of overflow instead of sharing the 20px the fixed pane leaves in the viewport.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: intrinsic budget counts a pixel fallback overridden by a share
- confidence: sure

## Strip marks a withheld drag source as an honored drop preview
- where: src/layout/strip/layout.ts:201 (layoutStrip)
- scenario: Move the second pane to the end of a 200px strip with three 100px panes and `overflowMode: 'unplaced'`. The projected order puts the dragged pane third, so the layout lists it in `unplaced` while reporting `isPreview: true`. That bypasses the host's placement check for inferred previews and tells the renderer to suppress the source in favor of a ghost at a placement the strip never produced. The same false success occurs when an incoming pane is withheld by the strip's zoom branch.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: preview success depends only on the presence of preview input
- confidence: sure

## A full end-aligned overlap strip advertises leftward seam travel that dispatch refuses
- where: src/layout/strip/layout.ts:98 (layoutStrip)
- scenario: Set `overflowMode: 'overlap'` and `justify: 'end'` on a 200px strip with two 100px fixed panes. The seam advertises 100px of travel to the left. Dragging left gives no writes because the overlap inversion tests shrinking the first pane while holding the second fixed, so end alignment keeps the seam at 100px throughout the tested range. The second pane should grow to absorb what the first gives up, as the published bounds imply.
- evidence: read
- severity: medium
- fix: src/layout/strip/drag/dispatch.ts
- size: function
- cause: overlap drag bypasses full-row end redistribution
- confidence: sure

## Unplaced mode advertises resize endpoints that would change which panes fit
- where: src/layout/strip/layout.ts:88 (layoutStrip)
- scenario: In a 250px strip in default resize mode with `overflowMode: 'unplaced'`, give three panes fixed widths of 100px. The first seam advertises a minimum of 0px. Pressing Home requests that minimum, but dispatch stops just above 50px, because at 50px the third pane would enter the row. The accessible minimum should reflect the endpoint dispatch can reach.
- evidence: read
- severity: medium
- fix: src/layout/strip/drag/dispatch.ts
- size: function
- cause: redistribute bounds skip admission constraints
- confidence: sure

## A zoomed pane jumps in size as an animated turn reaches upright
- where: src/layout/strip/shape.ts:87 (zoomedStripRect)
- scenario: Zoom a pane with `preferredSize: { w: 120, h: 60 }` inside a 300px square and use `store.turnTo` to animate it from 90° to 0°. Just before 0°, the pane draws in an approximately 300×150px box centered in its placement. At 0°, the early return drops the drawn box and the renderer stretches the pane to 300×300px in one frame. The end of the turn should keep the fitted box continuous.
- evidence: read
- severity: low
- fix:
- size: function
- cause: exact upright angle bypasses the zoomed fit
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
