## Coincident sticky seams merge again when the strip scrolls
- where: src/layout/strip/handles.ts:187 (stickTo)
- scenario: In a scrolling row with consecutive sticky panes sized 80px, 0px and 0px, followed by a wide pane, all three seams start at the 80px boundary. Layout splits the 4px handle into three adjacent slices, but all receive the same sticky inset of 78px. After scrolling, the slices lie directly on top of each other and the middle handle, which has no hit padding, is unreachable by pointer.
- evidence: read
- severity: medium
- size: line
- cause: sticky inset discards the seam slice's offset
- confidence: sure

## A full end-aligned scroll strip advertises leftward seam travel without moving the seam
- where: src/layout/strip/layout.ts:101 (layoutStrip)
- scenario: Two 100px fixed panes in a 200px strip with `overflowMode: 'scroll'` and `justify: 'end'` advertise a seam range down to 0px. ArrowLeft shrinks the first pane by 8px and leaves the next at 100px. End alignment adds 8px before the first pane, leaving the seam at 100px while the leading pane shrinks.
- evidence: read
- severity: medium
- fix: src/layout/strip/drag/admission.ts
- size: function
- cause: the scroll resize branch bypasses the size transfer assumed by full end-aligned bounds
- confidence: sure

## A quarter-turned pane with only an aspect hint draws at the reciprocal ratio
- where: src/layout/strip/shape.ts:60 (crossOf)
- scenario: A horizontal strip with `crossAlign: 'center'`, 300px available height, and a pane with `placement.size.w: 100` and `hints: { aspect: 2, turn: 90 }` reserves a 100×50px slot. With no preferred or measured box, the quarter-turn fallback draws a 50×100px pane. The declared 2:1 drawn aspect needs a 100×200px rotated footprint and a 200×100px drawn box.
- evidence: read
- severity: medium
- size: function
- cause: the aspect fallback derives the rotated footprint as though the pane were upright
- confidence: sure

## A reveal can consume its handle while the pane remains unplaced
- where: src/layout/strip/handles.ts:139 (revealHandles)
- scenario: A 300px extent-limited strip has two 150px panes. Bury the trailing pane, then open a different 150px pane before the hidden one. The old trailing pane still has a reveal handle. Activating it shows the node in the store, but admission leaves it unplaced behind the two panes that fill the strip. Its handle is gone because the node is no longer hidden. The reveal should remain available for a later attempt when the pane can actually open.
- evidence: read
- severity: medium
- fix: src/layout/strip/layout.ts, src/layout/strip/placed.ts
- size: function
- cause: reveal eligibility skips the capacity check for the restored row
- confidence: sure

## Headless focus includes panes whose configured width is always zero
- where: src/layout/strip/strategy.ts:60 (shownChildren)
- scenario: A headless horizontal strip uses `fill: false` and `defaultItemSize: 0`, with a 100px preferred pane and a hintless sibling. The sibling has zero width at every viewport size, yet the no-viewport visibility query lists it as eligible for focus. After a focus departure the headless successor can pick this sibling even though the strategy would always render it at zero width.
- evidence: read
- severity: low
- fix: src/layout/strip/row.ts
- size: function
- cause: the no-viewport query ignores fixed sizes supplied by the hint-sizing path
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
