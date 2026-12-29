## Switching pages to select a tab records a tab that was never shown
- where: src/store/container.ts:274 (setActiveChild)
- scenario: In an assigned pager wrapping a stack with fallback 'recent', put A on page 0 and B, C, and D on page 1, in that order. Start with C selected on page 1, then select A and then D with setActiveChild. The first switch loses C from history because recentTabs reads page 0. The second switch records B as the previous tab because recentTabs reads page 1 before writing D's activeId. Close D and fallback selects B even though C was the last tab shown on that page.
- evidence: read
- severity: medium
- size: function
- cause: previous selection resolved after page state changed
- confidence: sure

## Recent fallback records the saved tab instead of the visible zoomed tab
- where: src/store/container.ts:103 (recentTabs)
- scenario: In a stack with fallback 'recent', configure activeId A and zoom B. B is shown. Clear zoom and select C in one updateContainerConfig call, then close C. The stored recent list points to A and fallback selects it. B was the last tab shown and is still eligible. The departure path in src/store/move/settle.ts already resolves a stack's effective active tab with zoom and collapse taken into account.
- evidence: read
- severity: medium
- size: function
- cause: zoom excluded from recent-tab selection
- confidence: sure

## The resize event documentation gives the wrong result for Escape
- where: src/store/events.ts:90 (StoreEvents['seam.resized'])
- scenario: Drag a strip seam and press Escape. The event's API comment says the sizes stay as the last move left them. The Escape handler restores the starting sizes, as src/react/seam-cancel.test.tsx verifies, so a caller following this comment would expect the canceled sizes to persist.
- evidence: read
- severity: low
- size: line
- cause: stale cancellation documentation
- confidence: sure

## Raise ignores overlapping shaded windows that overflow the desktop icon grid
- where: src/store/focus/focus.ts:154 (raisedRank)
- scenario: Use a desktop with minimize 'icon' and an inner grid with one available cell. Minimize three windows. When the grid places the first icon, the other two become shaded windows in the outer desktop. Give those two the same position, then raise the one behind the other. Layout stacks the two shaded windows by rank, but raisedRank refuses to write a rank because the inner grid does not rank icons. The raised shade stays behind the other shade.
- evidence: read
- severity: medium
- fix: src/focus/arrangement.ts, src/layout/desktop/layout.ts
- size: function
- cause: configured icon classification used in place of actual layout layer
- confidence: sure

## Files read

src/store/changes.ts
src/store/container.ts
src/store/core.ts
src/store/events.ts
src/store/fallback.ts
src/store/focus/focus.ts

<!-- done: 4 findings, files read: 6 -->
