## A negative gap lets an admitted strip pane extend beyond the viewport
- where: src/layout/strip/placed.ts:56 (placedOf)
- scenario: Lay out widths 280, 40, and 5 in that order in a 300px unplaced strip with gap -15 and the last pane pinned. Priority admits the pinned pane and then the first pane, with a running extent of 270px. Adding the middle pane gives a running extent of 295px and all starts are nonnegative, so it is admitted. Its rendered rect spans 265–305px and produces overflow. The middle pane should be withheld, leaving the first and pinned panes within the viewport.
- evidence: read
- severity: medium
- fix: none
- size: function
- cause: admission checks starts and final extent but skips intermediate trailing edges
- confidence: sure

## A turned aspect-only pane reserves the wrong cross extent at oblique angles
- where: src/layout/strip/shape.ts:62 (crossOf)
- scenario: Put a card with hints { aspect: 2, turn: 45 } and placement.size.w of 100 in a 300px-high horizontal strip with crossAlign 'center'. Its 2:1 drawn shape has a square rotated footprint at 45 degrees. The strategy reserves only 50px of height and fits the drawing to that smaller height, leaving half the allotted width unused. The reserved footprint should be 100px square, centered crosswise, with the drawn card retaining its 2:1 aspect.
- evidence: read
- severity: medium
- fix: none
- size: function
- cause: aspect-derived footprint is transformed only for quarter turns
- confidence: sure

## A negative gap can defeat the configured overlap peek
- where: src/layout/strip/row.ts:211 (overlapSpacing)
- scenario: Use a 120px overlap strip with panes 30px and 100px wide, gap -25, and peek 24. The widths fit its 145px budget after subtracting the negative gap, so overlapSpacing returns undefined and the second pane starts at x=5. Only 5px of the first pane remains visible. The peek floor should keep 24px visible and report the resulting 4px overflow.
- evidence: read
- severity: low
- fix: none
- size: function
- cause: early fit check skips the peek floor for authored overlap
- confidence: sure

## Headless focus treats a guaranteed zero-width strip pane as eligible
- where: src/layout/strip/strategy.ts:63 (shownChildren)
- scenario: With no attached viewport, use a default horizontal strip containing a pane with preferred width 100 and a hintless focusable pane. The focus projection includes both because only an explicitly configured zero default triggers the pixel-request check. With the same children and any viewport, layout uses the implicit zero fallback for the hintless pane, so this pane has no navigable area. It should be excluded from headless navigation and successor selection as well.
- evidence: read
- severity: medium
- fix: none
- size: function
- cause: headless projection checks explicit zero defaults only
- confidence: sure

## Sticky seams that coincide after scrolling cover each other
- where: src/layout/strip/handles.ts:184 (stickTo)
- scenario: In a 300px scrolling strip with zero gap, arrange a 100px sticky pane, a 100px ordinary pane, a sticky pane dragged shut to 0px, and a 400px ordinary pane. The first and third seams rest at different positions, so each retains a full 4px band. Both have a sticky inset of 98px, so after scrolling 100px they occupy the same band at the same depth. One seam takes the pointer across the entire band, making the other impossible to grab there. Both seams should retain independently hittable bands when stuck.
- evidence: read
- severity: low
- fix: src/layout/strip/layout.ts
- size: design
- cause: seam slicing groups resting positions only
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
