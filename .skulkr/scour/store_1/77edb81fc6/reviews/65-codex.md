## The resize event documentation reverses ordinary Escape behavior
- where: src/store/events.ts:90 (StoreEvents)
- scenario: Drag a strip seam and press Escape. The event documentation says cancellation leaves the sizes at their last drag values. The ordinary path restores the original sizes and emits nothing. If a resize lock acquired during the drag prevents restoration, the store instead keeps the new sizes and emits `seam.resized`, another case the comment rules out. Both paths are pinned by `src/react/seam-cancel.test.tsx`.
- evidence: read
- severity: low
- fix:
- size: line
- cause: stale cancellation contract
- confidence: sure

## Recent fallback records the destination page's first tab as the previous tab
- where: src/store/container.ts:273 (setActiveChild)
- scenario: Wrap a stack with an assigned pager and enable `fallback: 'recent'`. Put A and B on page 0 and C, D and E on page 1 in that order. Select E, then B, then D using `setActiveChild`. Hide D while page 1 is showing. The stack falls back to C, which the caller never saw, instead of E. The page is written before `recentTabs` reads the previous selection. On the switch to D it looks on page 1 for B and records C as the fallback first child there.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: prior selection read after page change
- confidence: sure

## Recent fallback skips the tab shown just before zoom
- where: src/store/container.ts:158 (writeContainerConfig)
- scenario: Start a stack on A with `fallback: 'recent'`. Select C, then B, then set `zoom` to A. Hide A. Departure correctly identifies A as the displayed tab, but recent fallback picks C over B because changing only zoom never recorded that B stopped showing. B was the most recently shown eligible tab.
- evidence: read
- severity: medium
- fix: src/store/fallback.ts
- size: function
- cause: recency tracks activeId writes instead of displayed selection
- confidence: sure

## Files read

src/store/changes.ts
src/store/container.ts
src/store/core.ts
src/store/events.ts
src/store/fallback.ts
src/store/focus/focus.ts

<!-- done: 3 findings, files read: 6 -->
