## Negative gaps can admit a pane that crosses the trailing edge in unplaced mode
- where: src/layout/strip/placed.ts:68 (placedOf)
- scenario: In a 120px horizontal strip with `overflowMode: 'unplaced'` and a -30px gap, put 80px, 80px and 10px panes in that order and pin the first and last. The pinned pair fits. Adding the middle pane passes the 110px aggregate budget and every start is nonnegative (0, 50, 100), but its right edge lands at 130px. The middle pane should be withheld, keeping the pinned pair inside the viewport.
- evidence: read
- severity: medium
- fix: —
- size: line
- cause: admission checks starts and net row length but skips individual ends
- confidence: sure

## An aspect-only pane reserves the wrong footprint for an oblique turn
- where: src/layout/strip/shape.ts:61 (crossOf)
- scenario: Give a 100px-wide pane `hints: { aspect: 2, turn: 45 }` without a preferred or measured box, in a horizontal strip with `crossAlign: 'center'` and 200px of cross space. The pane gets a 100×50 slot and the drawn card scales down again to fit it. A 45° turn of a 2:1 card has a square footprint, so the 100px main extent should reserve 100px across and let the rotated card use that footprint.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: the aspect fallback transforms only quarter turns
- confidence: sure

## A quarter-turned pane loses its declared aspect when cross space is tight
- where: src/layout/strip/shape.ts:82 (placedRect)
- scenario: Give a 100px-wide pane `hints: { aspect: 2, turn: 90 }` without preferred or measured dimensions, and use `crossAlign: 'center'` in a strip 100px tall. The desired cross extent of 200px clamps to 100px. The drawn box then becomes 100×100 because `fitSlotTurn` swaps the constrained slot dimensions. A 100×50 drawn box preserves the requested aspect and fits after rotation.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: the drawn box is inferred from the constrained slot alone
- confidence: sure

## The headless focus projection can select a pane whose width is always zero
- where: src/layout/strip/strategy.ts:68 (shownChildren)
- scenario: Use a headless strip with `maxItems: 2`, default fill and default item size, one pane with a 100px preferred width and one with no sizing hints or placement. The headless projection names both panes because the second has no stated size. Every measured layout of the same row assigns the second pane zero width via the default hint-sized fallback, so headless focus succession can select a pane that cannot be reached in the layout.
- evidence: read
- severity: low
- fix: —
- size: function
- cause: the viewport-free projection skips the default hinted extent
- confidence: sure

## An end-aligned seam cancels its own drag when the row becomes full
- where: src/layout/strip/layout.ts:163 (layoutStrip, seamData)
- scenario: In a 220px end-aligned strip with two unlocked 100px panes and the default resize mode, drag the seam left 20px, then keep dragging left in the same press. The first movement grows the following pane to 120px and fills the row. That changes the published participant list from the following pane alone to both panes. AffordanceHandle falls back to that list for gesture identity and cancels the press on the next event. The same press should continue by transferring width from the leading pane.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: the changing set of resize effects also identifies the gesture
- confidence: sure

## A trailing reveal can open forward inside an occupied scrolling row
- where: src/layout/strip/layout.ts:243 (layoutStrip)
- scenario: In a 100px-wide scrolling strip with a -40px gap, two visible panes of 120px and 10px, and a hidden trailing pane, the final visible pane ends at x=90 while the first ends at x=120. With neighbor resize and hide overshoot, the trailing reveal appears at x=90 and opens forward because the allocator is told the row ends at x=90. The scroll extent already reports the real trailing edge at x=120, where the handle should open back into the full row.
- evidence: read
- severity: low
- fix: —
- size: line
- cause: last pane edge substituted for maximum trailing edge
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

<!-- done: 6 findings, files read: 8 -->
