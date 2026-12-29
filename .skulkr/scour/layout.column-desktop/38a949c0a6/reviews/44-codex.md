## Adding a narrow item can make a rejected column prefix fit on a flowed page
- where: src/layout/column.ts:107 (columnStrategy.layout)
- scenario: In a flowed `pageStrategy(columnStrategy)` with a 300×100 body, zero gap, automatic column width and inner `overflowMode: 'unplaced'`, feed 101×60, 150×60, then 25×20. The first item fits. With two items the 101px tracks number only two and the second item spans both, putting its bottom at 120px. With three items the tracks shrink to 25px and the three consecutive spans of 5, 6 and 1 all fit at y=0. The pager stops at the rejected two-item prefix and spills the last two items to a second page, even though all three fit together. The flowed strategy contract requires feasibility to stay false after a fitting prefix followed by a rejection.
- evidence: read
- severity: medium
- fix: src/layout/column.ts, src/layout/page/paginate.ts
- size: design
- cause: automatic column width changes across prefix probes
- confidence: sure

## The config checker requires fields inside a flat bag the wrapper ignores
- where: src/layout/config-check.ts:483 (checkKeys)
- scenario: Check `desktopStrategy(columnStrategy)` with `{ pocket: { w: 100 }, inner: { pocket: { w: 100, h: 80 } } }`. The inner column strategy only reads the complete nested pocket. The checker warns that the flat pocket is ignored, but it also recurses into that same flat object and reports a missing required `pocket.h`. Required-field checks should apply to the bag the strategy actually reads.
- evidence: read
- severity: low
- fix: src/layout/config-check.ts
- size: function
- cause: flat forwarding check does not propagate into discarded nested fields
- confidence: sure

## Pinned desktop windows expose a Depth button that cannot change depth
- where: src/layout/desktop-controls.ts:101 (windowControls)
- scenario: Create two windows in the same desktop layer with `controls: ['depth']`, allow pinning, then pin the front window. Its title band still renders an enabled, keyboard-focusable “toggle depth” button. Activating it always returns without changing rank because desktop dispatch refuses Depth on pinned windows. The front window should have no enabled Depth action while its pin holds its rank.
- evidence: read
- severity: low
- fix: src/layout/desktop-controls.ts
- size: line
- cause: control eligibility omits the pin gate used by dispatch
- confidence: sure

## Files read

src/layout/capacity.ts
src/layout/cell-packer.ts
src/layout/channel-rects.ts
src/layout/column.ts
src/layout/config-check.ts
src/layout/desktop-controls.ts

<!-- done: 3 findings, files read: 6 -->
