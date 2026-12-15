## Focus succession can select a child its host filters out
- where: src/focus/strategy-visibility.ts:133 (shownChildren)
- scenario: Attach a strip ContainerHost with the activity-based includeChild filter used in container-host.test.ts. Put Editor, an excluded pane, and Preview in that order, then close Editor while it holds focus. The projection includes the excluded pane, so succession selects it even though the host never gives it a placement. Preview is the next rendered candidate.
- evidence: read
- severity: medium
- fix: src/container-host/wire.ts
- size: function
- cause: focus registration omits the host's child filter
- confidence: sure

## Projected auto-prune picks the wrong tab in a stack with a fallback
- where: src/focus/strategy-visibility.ts:149 (shownChildren)
- scenario: A stack has tabs A, B, and Group in that order, with Group active and fallback set to prev. Group is an auto-pruning strip with one focused panel. Unregister that panel. Succession projects Group's removal using the old activeId, so the stack query falls back to A and the store focuses it. When Group is actually pruned the stack's fallback activates B, leaving focus in the now-withheld A tab.
- evidence: read
- severity: medium
- fix: src/store/lifecycle.ts, src/store/move/settle.ts
- size: design
- cause: projected removal leaves the active tab config unchanged
- confidence: sure

## Attaching a warped stack disables activation of dropped tabs
- where: src/focus/strategy-visibility.ts:71 (usesStackStrategy)
- scenario: Register warp(stackStrategy, [swell()]) in a ContainerHost, configure the stack with show set to dropped, and move in a new tab. The wrapper still lays out a stack and passes through its config, but its name is warp(stack, swell). The attached-host check returns false and stageArrival skips activation, leaving the prior tab showing after the drop.
- evidence: read
- severity: medium
- fix: src/layout/warp.ts
- size: design
- cause: stack behavior is inferred from the outer strategy's display name
- confidence: sure

## Strip succession treats subpixel panes as focus targets
- where: src/focus/strategy-visibility.ts:153 (shownChildren)
- scenario: In a measured strip, place a pane that is kept at 0.5px wide immediately after the focused pane, with a regular pane after it. A fractional pane can result from proportional sizing or a resize. Hide the focused pane. The strip's shownChildren includes any positive main extent, so succession can focus the half-pixel pane that keyboard navigation rejects. The regular pane should take focus.
- evidence: read
- severity: medium
- fix: src/layout/strip/strategy.ts
- size: line
- cause: succession and navigation use different size thresholds
- confidence: sure

## Headless grid succession can focus a cell outside the grid
- where: src/focus/strategy-visibility.ts:92 (shownChildren)
- scenario: Use runStrategyForContainer with gridStrategy directly, with no attached ContainerHost. Set cols to 1 and put Editor, an explicitly celled pane at col 1, and Preview in that order. Close Editor. Grid still rejects the out-of-range cell, but the focus projection has no grid fallback and succession picks the rejected pane instead of Preview.
- evidence: read
- severity: medium
- size: line
- cause: standalone focus projection omits the built-in grid strategy
- confidence: sure

## A move into a withheld subtree is announced with a visible position
- where: src/focus/announcer.ts:109 (bindAnnouncer)
- scenario: Bind a non-DOM adapter without geometry. Move the focused Editor into Sidebar, a strip nested inside an inactive stack tab, alongside one visible-lifecycle sibling. The announcer says "Editor moved to Sidebar, position 2 of 2" even though neither child is shown. It should announce the destination without a visible ordinal, as it does when the moved pane is itself an inactive tab.
- evidence: read
- severity: low
- size: line
- cause: move announcements project only the immediate destination
- confidence: sure

## Rectangle-only navigation drops a published open grid cell before the layout changes
- where: src/focus/navigable.ts:48 (isOpenPane)
- scenario: Use a measured two-column grid, a rectangle-only GeometrySource, and a lifecycle dwell. An empty focusable pane at (0, 0) shares its row with a visible pane at (1, 0) and its column with another at (0, 1), keeping both of its tracks open under collapse(). Hide the pane at (0, 1). During the dwell the empty pane is still rendered at its existing size, but the fallback shownChildren query reads the hidden sibling from truth and excludes the empty pane from navigation early.
- evidence: read
- severity: medium
- fix: src/focus/strategy-visibility.ts
- size: function
- cause: collapse fallback combines published geometry with live layout items
- confidence: sure

## Files read
src/focus/announcer.ts
src/focus/minimum-extent.ts
src/focus/name.ts
src/focus/navigable.ts
src/focus/nullAdapter.ts
src/focus/resolve.ts
src/focus/strategy-visibility.ts
src/focus/successor.ts
src/focus/types.ts

<!-- done: 7 findings, files read: 9 -->
