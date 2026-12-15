## A move into an inactive tab announces a visible position inside that tab
- where: src/focus/announcer.ts:104 (bindAnnouncer)
- scenario: Focus Editor, then use store.moveNode to move it into a visible strip container nested in an inactive stack tab. Bind the documented non-DOM announcer without geometry → focus stays on Editor in the store, and the move says “position 1 of 1” even though the outer stack withholds the entire destination. The reorder handler checks the same ancestor visibility before describing a position.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: move projection ignores destination ancestors
- confidence: sure

## An arriving pane loses its announced position while its first measurement is pending
- where: src/focus/announcer.ts:110 (bindAnnouncer)
- scenario: Move a focused pane after an already measured pane in an open strip. The host measures the incoming pane in a later render, so at the deferred move callback the existing sibling has a rect and the arrival has none → the strategy projection includes both panes, but the presence of any measurement switches the whole announcement to geometry and drops the arrival's ordinal. It should report position 2 of 2, as it does when neither pane has been measured yet.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: any measured sibling makes missing arrival geometry conclusive
- confidence: sure

## A host child filter is ignored when projecting the next focus target
- where: src/focus/strategy-visibility.ts:133 (shownChildren)
- scenario: Create a ContainerHost with includeChild excluding one store-visible pane. Under a strip with ample space, close the focused pane immediately before that excluded sibling, with another rendered sibling after it → succession picks the excluded sibling because the visibility query receives every lifecycle-visible child. The attached host's layout skips that pane, so the next rendered sibling should receive focus.
- evidence: read
- severity: medium
- fix: src/container-host/wire.ts
- size: function
- cause: focus host registration drops the host's child filter
- confidence: sure

## Headless grid succession can focus a cell that the grid never places
- where: src/focus/strategy-visibility.ts:92 (fallbackStrategies)
- scenario: A headless host calls runStrategyForContainer with gridStrategy and configures two columns and one maximum row. Two panes request cell (0, 0) and the focused pane occupies (1, 0). Put the losing contender immediately after the focused pane in child order, then close the focused pane → the contender still collides with the surviving occupant, but succession selects it because the headless fallback never queries gridStrategy.shownChildren. It should select the surviving placed pane.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: headless visibility lookup omits the built-in grid
- confidence: sure

## An attached navigation override is ignored when the caller omits a strategy map
- where: src/focus/resolve.ts:109 (builtinResolve)
- scenario: Attach a ContainerHost whose strategy returns null from navigate for a right arrow, with a measured sibling to the right. Invoke the public resolver with store, from, intent and geometry, as the README's standalone resolveMove example does through resolveMove → the resolver never consults the attached strategy and returns the sibling. The equivalent React arrow supplies a registry and honors the veto.
- evidence: read
- severity: medium
- fix: src/focus/strategy-visibility.ts
- size: function
- cause: strategy lookup only reads the caller's optional registry
- confidence: sure

## A navigation override sees children filtered out of its attached layout
- where: src/focus/resolve.ts:112 (builtinResolve)
- scenario: Attach a host that excludes one pane with includeChild and a strategy that navigates to the next item in its given list. Put the excluded pane between the source and the next rendered sibling, with a closer pane in another container → the override sees the excluded pane, its answer is rejected for lack of geometry, and geometric fallback sends focus into the other container. With the host's real item list, the override would have chosen the rendered sibling.
- evidence: read
- severity: medium
- fix: src/focus/strategy-visibility.ts, src/container-host/wire.ts
- size: function
- cause: directional projection does not pass the host's filter
- confidence: sure

## A drag-opened strip pane changes navigability when the host reports collapse metadata
- where: src/focus/navigable.ts:35 (isOpenPane)
- scenario: Give an empty focusable strip pane a collapse policy of collapse({ dragTo: 32 }) and drag an acceptable item over it. The layout produces a 32px rect tagged collapsed. With a rect-only geometry source and the active drag, the pane enters the focus ring. Add isCollapsed derived from that same rect, as React does, and the pane is excluded before the drag-open logic runs.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: the drag-open exception applies only without a collapse report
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
