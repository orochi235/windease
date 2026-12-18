## An end-aligned strip admits a pane that extends beyond its unplaced-mode viewport
- where: src/layout/strip/placed.ts:68 (placedOf)
- scenario: Lay out fixed widths 85 and 10 in a 100px strip with gap -30, justify 'end', and overflowMode 'unplaced'. Admission counts 65px and checks only the starting edges, so it admits both. The 35px justification offset puts the first pane's right edge at 120px. Withholding the second pane would let the first fit at full size.
- evidence: read
- severity: medium
- fix: src/layout/strip/placed.ts
- size: function
- cause: negative-gap admission treats the last pane's edge as the row extent
- confidence: sure

## A diagonal turn uses the upright aspect to size and draw the pane
- where: src/layout/strip/shape.ts:62 (crossOf)
- scenario: Give a horizontal pane placement.size.w = 100 and hints { aspect: 2, turn: 45 }, without a preferred or measured box, in a strip with crossAlign 'center' and 200px cross extent. The 2:1 rectangle's 45-degree footprint is square, so the reserved height should be 100px. The fallback reserves 50px and then fits the rotated drawing into that shorter box. An animated turn also jumps when the angle becomes exactly 90 degrees.
- evidence: read
- severity: medium
- fix: src/layout/strip/shape.ts
- size: function
- cause: the aspect fallback handles only quarter turns
- confidence: sure

## Headless focus succession includes panes whose implied default size is zero
- where: src/layout/strip/strategy.ts:63 (shownChildren)
- scenario: Use a headless strip with maxItems 10 and otherwise default options. Give three focusable siblings preferred widths 100px, absent, and 100px. With no viewport registered, shownChildren includes the hintless middle sibling when the first one closes, so succession can select it. The remaining row is still hint-sized and the middle pane receives a zero-width pixel request at any viewport size. The same projection excludes it when defaultItemSize is explicitly set to 0.
- evidence: read
- severity: medium
- fix: src/layout/strip/strategy.ts
- size: function
- cause: the no-viewport projection checks explicit zero defaults only
- confidence: sure

## Seams that coincide only after sticky panes freeze retain overlapping hit bands
- where: src/layout/strip/layout.ts:257 (layoutStrip), src/layout/strip/handles.ts:187 (stickTo)
- scenario: In a 300px scroll strip with zero gap, give panes A, B, C, and D widths 80, 200, 0, and 400, and mark A and C sticky. Zero-width C can result from dragging its seam down to its floor. A's and C's seam bands start at 78 and 278, so neither is sliced. Their sticky insets both become 78, and at scroll x = 300 both bands start at 378 at the same depth. One seam can cover the other for pointer input even though their unscrolled geometries were distinct.
- evidence: read
- severity: medium
- fix: src/layout/strip/layout.ts, src/layout/strip/handles.ts
- size: function
- cause: coincident seams are grouped by unscrolled coordinates only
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
