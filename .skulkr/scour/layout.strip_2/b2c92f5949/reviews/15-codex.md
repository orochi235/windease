## Coincident sticky seams cover each other when the row scrolls
- where: src/layout/strip/handles.ts:187 (stickTo)
- scenario: In a 300px horizontal scroll strip, set pane widths to 200px, 0px and 400px, with the first two panes sticky and no gap. Layout gives the two seams separate 2px slices at x=198 and x=200. Both get a sticky inset of 198px. After scrolling 10px, stuckRect puts both at x=208, so one handle covers the other instead of retaining its slice.
- evidence: read
- severity: low
- size: line
- cause: sticky inset drops the seam slice offset
- confidence: sure

## Turning an aspect-only pane inverts its drawn aspect
- where: src/layout/strip/shape.ts:60 (crossOf)
- scenario: In a horizontal strip with crossAlign center, fix a pane at 100px wide and give it aspect 2 and turn 90, with 300px of room across and no preferred size or natural measurement. The reserved box is 100×50 and fitSlotTurn draws a 50×100 box. A 2:1 pane should draw at 200×100 and reserve 100×200 after the quarter turn.
- evidence: read
- severity: medium
- size: function
- cause: aspect-derived cross extent ignores the turn and slot fitting ignores the aspect
- confidence: sure

## Headless focus succession can choose a pane whose configured width is zero
- where: src/layout/strip/strategy.ts:67 (shownChildren)
- scenario: In a horizontal strip with fill false and defaultItemSize 0, place an editor with placement.size.w 200, a hintless focusable child, and another editor with placement.size.w 200, in that order. Without a measured viewport, hiding the first editor leaves the hintless child eligible for focus succession even though its default width is zero at every viewport size. Succession should skip it and choose the other editor.
- evidence: read
- severity: medium
- size: function
- cause: the viewport-free visibility query omits the configured default extent
- confidence: sure

## Unplaced overflow admits panes that start outside the viewport
- where: src/layout/strip/placed.ts:53 (placedOf)
- scenario: In a 150px horizontal strip using overflowMode unplaced and gap -80, give three panes widths of 100px, 30px and 100px. Admission checks successive trailing extents of 100px, 50px and 70px and keeps all three. The last pane starts at x=-30 and produces left overflow instead of being withheld. The negative-gap case is supported by the strip resize regression suite.
- evidence: read
- severity: low
- size: function
- cause: capacity admission checks only the trailing extent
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
