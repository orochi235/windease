## Reordering a destination into view can suppress its move announcement
- where: src/focus/revealed.ts:85 (rearrangedIntoView)
- scenario: A grid with maxItems set to 1 currently draws group A and leaves group B unplaced. In one transaction, move the focused panel from A into B and put B first in the grid's child order. The current layout shows B, but an undated geometry source still reports B unplaced from the preceding frame. The rearrangement check sees no strategy, config, state, or placement change, so the stale measurement vetoes B and the move goes unannounced. The announcement should use the grid's current order once the reorder has brought B into view.
- evidence: read
- severity: medium
- fix: src/focus/announcer.ts
- size: function
- cause: previous child order is missing from the visibility projection
- confidence: sure

## A synchronous redraw can erase the old headless layout before the announcer reads it
- where: src/focus/strategy-visibility.ts:367 (retiredLayout)
- scenario: Draw a one-tab stack under an app-specific strategy ID with runStrategyForContainer, then install a container.strategyChanged listener that redraws with strip before binding the announcer. In a transaction, move the focused tab out, switch to strip, and move the tab back to the same index. The earlier listener replaces the single headless note, so the announcer cannot recover the old stack or its viewport. The old arrangement then looks like it showed all three children and the return move is suppressed, although two peers just became visible.
- evidence: read
- severity: medium
- fix: src/focus/announcer.ts, src/store/container.ts
- size: function
- cause: historical layout looked up after another listener can replace it
- confidence: sure

## Mutating a measurement changes the remembered headless layout before a redraw
- where: src/focus/strategy-visibility.ts:262 (noteHeadlessStrategy)
- scenario: Draw a bounded 100px-wide headless shelf with a focused Editor and a content-sized Search pane measured at 40×40. The host reuses the Size object in its measurement map and writes a new width of 120 before the next draw. Hide Editor in the meantime. Succession treats Search as unplaced and skips it, even though the last headless layout placed it and the host has supplied no new layout. The remembered width should stay 40 until the next draw.
- evidence: read
- severity: medium
- fix: src/focus/strategy-visibility.ts
- size: line
- cause: the copied measurement map still aliases each mutable Size
- confidence: sure

## Files read

src/focus/revealed.ts
src/focus/strategy-visibility.ts
src/focus/successor.ts
src/focus/types.ts

<!-- done: 3 findings, files read: 4 -->
