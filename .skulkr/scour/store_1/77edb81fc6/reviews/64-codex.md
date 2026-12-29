## The seam.resized event documentation says canceled drags retain their sizes
- where: src/store/events.ts:90 (StoreEvents)
- scenario: Resize an unlocked strip pane and press Escape. The gesture restores the original placements and emits no seam.resized event, as exercised by src/react/seam-cancel.test.tsx. The event type instead tells consumers the last dragged sizes remain.
- evidence: read
- severity: low
- size: line
- cause: stale cancellation documentation
- confidence: sure

## Switching pages to select a tab records the wrong previous tab
- where: src/store/container.ts:272 (setActiveChild)
- scenario: In an assigned pager wrapping a stack with fallback 'recent', show A on page 0 and put C before B on page 1. From page 0 call setActiveChild for B. The call writes page 1 first, so recentTabs resolves C as the old tab and records C although the screen went directly from A to B in one commit. The prior tab in the history should be A, which was actually shown.
- evidence: read
- severity: medium
- size: function
- cause: previous tab resolved after changing the page
- confidence: sure

## Zooming a stack tab omits the previous tab from recent fallback
- where: src/store/container.ts:158 (writeContainerConfig)
- scenario: In a stack with fallback 'recent', start with A displayed, select C, then set zoom to B. Move B out. Departure selection recognizes B as the displayed tab, but the zoom change never recorded C in recentIds, so fallback selects A even though C was the last tab shown before B.
- evidence: read
- severity: low
- size: function
- cause: history tracks configured activeId changes only
- confidence: sure

## Raising a shaded fallback window does nothing when the desktop has an icon layer
- where: src/store/focus/focus.ts:154 (raisedRank)
- scenario: Use a desktop with minimize 'icon' and a strip icon layer capped at one item. Minimize three windows with ordinary preferred sizes so one gets the icon slot and two fall back to overlapping shaded title bars. Call raise on the lower shaded bar. Layout draws both fallback bars in the desktop's ranked window layer, where a rank increase would put that bar above the other, but raisedRank treats it as an icon and returns without changing anything.
- evidence: read
- severity: medium
- size: design
- cause: requested icon mode used in place of the layer that actually placed the window
- confidence: sure

## Files read

src/store/changes.ts
src/store/container.ts
src/store/core.ts
src/store/events.ts
src/store/fallback.ts
src/store/focus/focus.ts

<!-- done: 4 findings, files read: 6 -->
