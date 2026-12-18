## Reorder announcements test collapse against an older tree than the announced layout
- where: src/focus/announcer.ts:56 (measuredPeer)
- scenario: In a throttled store, a focusable empty strip child is held at 0 by collapsePolicy. Show its first child and reorder the focusable pane in the same transaction while publication is held. A headless geometry source that reads current boxes and implements rectOf alone reports the pane's new usable size. visibleOrder admits the pane using truth, but measuredPeer checks collapse using the still-empty published tree and removes it from the ordinal calculation, potentially suppressing the focused pane's reorder announcement altogether.
- evidence: read
- severity: medium
- fix: src/focus/navigable.ts
- size: function
- cause: announcement reuses a navigation helper tied to the published view
- confidence: sure

## Raising a floating pane above another floating pane does not change their paint order
- where: src/focus/arrangement.ts:27 (desktopArrangement)
- scenario: Host floatingStrategy(desktopStrategy()) with two overlapping children marked floating, A before B. Calling store.raise(A) takes the desktop rank path because desktopArrangement finds the inner desktop and treats it as owning A. The outer floating strategy sends neither pane to the desktop and paints its floating panes by child order, so B stays above A after the raise.
- evidence: read
- severity: medium
- fix: src/store/focus/focus.ts
- size: design
- cause: desktop detection discards the wrapper's child filter
- confidence: sure

## A strategy hint from drag handling can override the resolver's registry
- where: src/focus/strategy-visibility.ts:142 (focusLayoutInputs)
- scenario: A headless integration draws a custom container directly and supplies its registry to resolveNavigation. DragEngine has previously noted a strategy with the same ID and no rendered inputs for that container. The remembered hint wins over the supplied registry, so directional navigation can run the drag strategy's navigate hook and visibility can use its shownChildren. For example, a remembered stack can exclude the second pane of a measured two-pane strip even though the supplied strip strategy and geometry agree that both panes are open.
- evidence: read
- severity: low
- size: line
- cause: strategy-only notes take precedence over the caller's registry
- confidence: sure

## A paged pane can be drawn and still be excluded from focus when its layout uses hidden items
- where: src/focus/strategy-visibility.ts:391 (shownChildren)
- scenario: Mount pageStrategy(customLayout) with an assigned page containing a visible summary pane and a hidden detail pane. The custom layout draws the summary when it sees the associated detail in its documented hidden input and has no shownChildren hook. The page's shownChildren runs that layout without hidden and excludes the summary. Focus projection then runs the full layout with hidden and gets the summary's usable placement, but discards it because the preceding eligibility query omitted it. Navigation and succession skip a pane the page actually draws.
- evidence: read
- severity: low
- fix: src/layout-types.ts, src/layout/page.ts
- size: design
- cause: the preliminary visibility query lacks inputs used by the full layout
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

<!-- done: 4 findings, files read: 10 -->
