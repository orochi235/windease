## A pinned item can make unplaced mode admit a row that crosses the trailing edge
- where: src/layout/strip/placed.ts:54 (placedOf)
- scenario: In a horizontal 90px strip with `overflowMode: 'unplaced'` and a -40px gap, give A, B and C fixed widths of 80, 80 and 10px in that order and pin C. Admission examines C, A, B and accepts all three because the net extent is 90px and none starts before zero. The actual row starts at 0, 40 and 80px, so B reaches 120px. B should be withheld while A and C fit.
- evidence: read
- severity: medium
- fix: src/layout/strip.resize-regressions.test.ts
- size: function
- cause: admission checks the net extent and leading edges but omits intermediate trailing edges
- confidence: sure

## An over-capacity strip refuses explicit same-parent reorder drops
- where: src/layout/strip/strategy.ts:45 (stripStrategy.canAccept)
- scenario: Start with three visible children in a strip and set `maxItems: 2`, leaving two displayed. Drag the second displayed pane to the seam before the first. The drag engine checks the proposed order with `reorder: true`, but the strip rejects all three items by count. The same parent reorder would leave the child count and placement cap unchanged and should be accepted.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine.accept.test.ts
- size: line
- cause: the count gate ignores the same-parent reorder context
- confidence: sure

## A non-quarter turn with only an aspect gets an undersized footprint
- where: src/layout/strip/shape.ts:62 (crossOf)
- scenario: In a horizontal 300px-tall strip with `crossAlign: 'center'`, give a pane a stored width of 100px and hints `{ aspect: 2, turn: 45 }` without a preferred or measured box. The aspect fallback reserves a 100×50px slot, and the draw code scales the rotated footprint down to 50×50px. A rectangle turned 45° has a square footprint, so the pane should reserve 100×100px and fill that footprint while retaining its 2:1 drawn aspect.
- evidence: read
- severity: medium
- fix: src/layout/strip.turn.test.ts
- size: function
- cause: the aspect fallback ignores oblique rotation when calculating the reserved cross extent
- confidence: sure

## A negative gap can pin a sticky pane partly outside the viewport
- where: src/layout/strip/handles.ts:205 (stickTo)
- scenario: In a 200px-wide scrolling strip with a -30px gap, use widths 100, 20, 200, 60 and 300px in order. Mark the second and fourth panes sticky. The fourth starts at x=230, but its sticky inset is -10px because the first sticky pane contributes 20 - 30. At scroll x=300 its left edge sits at x=290 in layout coordinates, permanently clipping its first 10px while stuck. Both sticky panes should hold inside the leading edge.
- evidence: read
- severity: low
- fix: src/layout/strip.sticky.test.ts
- size: line
- cause: the sticky stack can advance by a negative distance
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

<!-- done: 4 findings, files read: 8 -->
