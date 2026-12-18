## A geometry error during one batched reorder suppresses later announcements
- where: src/focus/announcer.ts:273 (bindAnnouncer)
- scenario: Focus a pane inside a nested strip, then in one store transaction reorder the pane in its strip and reorder that strip in its parent. Both parents have a pending announcement. If a geometry lookup throws while processing the first parent, the transaction-end listener exits after it has cleared the batch. The second parent never gets checked even when its geometry is available. Deferred move announcements already isolate failures per entry.
- evidence: read
- severity: low
- fix:
- size: function
- cause: one listener guard around the entire reorder batch
- confidence: sure

## Floating panes cannot be raised over one another when their tiled strategy is desktop
- where: src/focus/arrangement.ts:20 (desktopArrangement)
- scenario: Use floatingStrategy(desktopStrategy()) with two overlapping children marked floating, ordered A then B. Call store.raise(A). desktopArrangement follows the inner desktop and makes raiseIn take the desktop rank path. The outer floating layout assigns those panes' depths from their order within the floating layer and never sees the new rank, so B remains above A.
- evidence: read
- severity: medium
- fix: src/store/focus/focus.ts
- size: design
- cause: desktop classification ignores wrapper child filters
- confidence: sure

## Selecting a page-zero tab can leave headless focus projection on page one
- where: src/focus/arrangement.ts:165 (pageStateFor)
- scenario: Render an assigned pageStrategy(stackStrategy) through runStrategyForContainer with caller-owned state selecting page 1 and no stored state. With visible tabs assigned to pages 0 and 1, call store.setActiveChild for the page-0 tab. The selection code compares page 0 to the default of the absent stored state and writes only activeId. Focus projection continues using the recorded caller-owned page-1 state because the stored-state slot did not change, so it still withholds the selected tab.
- evidence: read
- severity: medium
- fix: src/store/container.ts
- size: function
- cause: page selection compares against stored state instead of effective state
- confidence: sure

## Stale open geometry admits a strip pane after its fixed extent becomes zero
- where: src/focus/strategy-visibility.ts:154 (hasCurrentFocusLayout)
- scenario: Use resolveNavigation with a rectangle-only geometry source and a built-in strip without an attached host or headless layout note. After a caller sets an ordinary pane's main-axis placement.size to zero, resolve navigation before the host refreshes the last positive rectangle. With no zoom or maxItems, the strip projection is marked non-authoritative even though strip's viewport-free shownChildren can exclude explicitly zero-sized panes. isOpenPane accepts the old rect and navigation can still select the pane.
- evidence: read
- severity: medium
- fix: src/focus/navigable.ts
- size: function
- cause: strip projection authority only checks zoom and count limits
- confidence: sure

## A move followed by a destination reorder announces the same final position twice
- where: src/focus/announcer.ts:273 (bindAnnouncer)
- scenario: Focus Editor in a source strip. In one store.transact, move it to the end of a destination strip containing Notes, then reorder Editor to index 0 there. The reorder listener speaks "Editor moved to position 1 of 2" at transaction end. The queued move then speaks "Editor moved to Destination, position 1 of 2." Both read the same committed final position, although one announcement with the destination and ordinal describes the whole relocation.
- evidence: read
- severity: low
- fix:
- size: function
- cause: independent move and reorder batches
- confidence: sure

## Files read

src/focus/announcer.ts
src/focus/arrangement.ts
src/focus/minimum-extent.ts
src/focus/name.ts
src/focus/navigable.ts
src/focus/nullAdapter.ts
src/focus/resolve.ts
src/focus/strategy-visibility.ts
src/focus/successor.ts
src/focus/types.ts

<!-- done: 5 findings, files read: 10 -->
