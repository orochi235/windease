## Arrangement applies an assigned-page filter to a nested pager that lays out in flowed mode
- where: src/focus/arrangement.ts:52 (arrangementOf)
- scenario: Put a stack inside two pagers, with an outer flowed pager on page 0 and a visible tab carrying placement.page = 1 from an earlier assigned layout. The inner pager defaults to assigned in config, but the layout normalizes it to flowed and renders the tab. Arrangement still filters the inner items by placement.page, so useStack omits the rendered tab from its tab list.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: wrapper traversal bypasses nested pager option normalization
- confidence: sure

## Headless navigation reprojects a drag-open pane as closed
- where: src/focus/strategy-visibility.ts:261 (shownChildren)
- scenario: A headless host renders a strip with runStrategyForContainer and its documented drag argument. The collapse policy expands a previously collapsed group during the drag. The host supplies the resulting placements through rectOf, with no activeDrag callback. Navigation treats the saved viewport as authoritative but reruns the layout without the drag, excluding the now-reachable branch despite its visible geometry.
- evidence: read
- severity: medium
- fix: src/run-strategy.ts, src/focus/navigable.ts
- size: function
- cause: recorded headless layout inputs omit the drag
- confidence: sure

## A reorder followed by a hide can erase the spoken position change
- where: src/focus/announcer.ts:243 (announceReorder)
- scenario: Start with three visible peers in order A, Editor, B, with Editor focused. In one transaction reorder Editor to the front and hide A. Editor moves from position 2 of 3 to position 1 of 2. The announcer filters the old order using A's committed hidden state, compares Editor, B to Editor, B, and stays silent.
- evidence: read
- severity: medium
- fix: src/store/events.ts, src/store/move/reorder.ts, src/store/move/order.ts, src/store/move/move-nodes.ts
- size: design
- cause: historical order is combined with final peer visibility
- confidence: sure

## The public successor chooser misses the tab revealed by auto-pruning
- where: src/focus/successor.ts:132 (chooseSuccessor)
- scenario: The active child of a root stack is an auto-pruning group with one focused pane. Another focusable tab is withheld. Calling chooseSuccessor(store.truth, paneId, true) before unregistering the pane returns null, since it projects the pane's removal but leaves the empty group in the root stack. Unregistering the pane actually removes the group and the store's succession path chooses the other tab.
- evidence: read
- severity: medium
- fix: src/focus/strategy-visibility.ts, src/store/lifecycle.ts
- size: function
- cause: removal scope excludes auto-pruned ancestors
- confidence: sure

## Navigation drops drag-open panes when its strategy has no recorded viewport
- where: src/focus/strategy-visibility.ts:385 (shownChildren)
- scenario: A renderer calls stripStrategy.layout directly and passes its registry and measured boxes to resolveNavigation, plus activeDrag for a drag that expands a collapsed branch to a usable extent. The strip's viewport-free shownChildren query omits items with a collapse record. The projection computes that the branch opened during the drag, but only uses that result on the full-layout path. The supplied registry makes the exclusion authoritative, so navigation rejects the measured open branch.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: drag-open exceptions are discarded on the viewport-free path
- confidence: sure

## Explicit undefined headless state is replaced with the strategy seed
- where: src/focus/strategy-visibility.ts:356 (shownChildren)
- scenario: A custom LayoutStrategy<Selection | undefined> uses undefined for automatic selection and supplies an initialState that selects a specific pane when mounted. A headless renderer calls runStrategyForContainer with undefined to show its automatic selection. The projection seeds a different selection, thereby rejecting the rendered pane during navigation.
- evidence: read
- severity: low
- fix:
- size: line
- cause: absence of a headless note is conflated with its recorded undefined state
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

<!-- done: 6 findings, files read: 10 -->
