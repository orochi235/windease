## A strict split admits a pane collapsed below its explicit minimum
- where: src/split.ts:442 (stripFloor)
- scenario: Wrap a visible empty container with an x split at 300×100 and strict.minSize 80×0. A collapse policy that returns extent 0 for the pane under the new wrapper allows the split, and the original pane draws at width 0. The same policy returning extent 24 causes NoSpaceError, and extent 0 should also fail the explicit 80px floor.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: zero-collapse branch discards the requested floor
- confidence: sure

## Wrapping a turned pane without an aspect changes its cross-axis slot
- where: src/split-fit.ts:40 (replacementSizingHints)
- scenario: In a horizontal strip with crossAlign 'center' and height 300, a 200×100 preferred pane turned 90 degrees occupies a centered 100×200 slot. Split it vertically. Its replacement carries preferredSize 100×200 but has neither an aspect nor a turn, so the strip stretches the replacement to 100×300 instead of keeping the original outer slot.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: the wrapper drops the cross-axis shape implied by the turned intrinsic box
- confidence: sure

## Strict admission gives collapse policies an incomplete view of the new wrapper
- where: src/split.ts:413 (proposedPane)
- scenario: A collapse policy keeps an empty container open when it is alone and holds it at 24px when getNode(parentId) reports multiple children. Wrap a visible empty container in a strict x split with one new panel, a 300px slot, and an 80px minimum. Admission gives the policy the future parent ID but getNode cannot see the wrapper or its children yet, so the split passes. Committed layout sees both children and draws the original pane at 24px, below the 80px floor.
- evidence: read
- severity: medium
- fix: src/collapse.ts
- size: function
- cause: prospective parent options are supplied without prospective node records
- confidence: sure

## Wrapping a turned pane can shrink the width its minimum reserved
- where: src/split-fit.ts:39 (replacementSizingHints)
- scenario: In a horizontal strip with room to spare, a pane with preferredSize 200×70, minSize 140×30 and turn 90 reserves width 140. The strip floors the 70px turned preference at the original 140px main-axis minimum. After a vertical wrap, the group carries a 70px preference and a 30px minimum on x, so the same outer strip gives it width 70 and moves the neighboring panes.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: wrapper rotates a minimum that the outer strip had applied in layout coordinates
- confidence: sure

## A measured replacement loses its width on the first layout beside a fixed pane
- where: src/split-fit.ts:38 (replacementSizingHints)
- scenario: In a 500px horizontal strip, put a 120px measured content-sized pane beside a sibling with placement.size.w 100 and another fill pane. Split the content-sized pane vertically and pass its measurement in strict.naturalSizes. The wrapper initially has no measurement under its new ID, so the outer strip sees only the 120px preferredSize.w fallback. The fixed sibling makes the strip ignore that fallback, giving the wrapper and the fill pane 200px each instead of preserving the original 120px slot.
- evidence: read
- severity: medium
- fix: src/split.ts, src/store/wrap.ts
- size: design
- cause: measured extent is replaced by a lower-priority preferred-size hint
- confidence: sure

## Files read

src/split-fit.ts
src/split-types.ts
src/split.ts
src/store-structure.ts
src/store.bench.ts

<!-- done: 5 findings, files read: 5 -->
