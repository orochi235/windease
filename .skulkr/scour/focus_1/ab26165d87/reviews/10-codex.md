## Geometry-free announcements count panes excluded by every drawing view
- where: src/focus/announced-order.ts:29 (visibleOrder)
- scenario: Two headless hosts draw the same container. One strategy can say it leaves Preview unplaced. The other host filters Preview out and uses a strategy that cannot answer visibility for the panes it does admit. The merged answer is unplaced for Preview and unknown for at least one other pane. With no GeometrySource passed to bindAnnouncer, shownChildren returns undefined for that mix, so visibleOrder counts Preview by its visible lifecycle. A focused arrival gets an inflated position total even though neither host shows Preview.
- evidence: read
- severity: low
- fix: src/focus/announced-order.ts
- size: function
- cause: an unknown answer for one sibling discards known exclusions for other siblings
- confidence: sure

## Backward cycling can alternate between two raised panes while geometry is stale
- where: src/focus/resolve.ts:112 (cycleOrder)
- scenario: A headless renderer has panes A, B and C in that order, C focused, and raise set to focus. While its geometry is awaiting a redraw and reports stale, repeatedly resolve cyclePrev and focus each result. The fallback selects the penultimate pane, and focusing it swaps the last two panes. The sequence is B, C, B, C and never reaches A even though it remains navigable.
- evidence: read
- severity: medium
- fix: src/focus/resolve.ts
- size: function
- cause: the stale-frame fallback uses the paint order that focus itself mutates
- confidence: sure

## A strategy can consume an arrow by choosing a pane outside the active focus scope
- where: src/focus/resolve.ts:186 (builtinResolve)
- scenario: A React host opens a native modal around some pane wrappers while their store siblings remain in the same layout. A navigation hook chooses a geometrically placed sibling outside the modal. FocusProvider's scoped geometry returns null for that sibling, but leaves its placement status intact. The strategy-target exception accepts the missing rectangle because the tree says open. FocusProvider then rejects the returned wrapper, so the arrow does nothing even when another measured pane in the modal lies in the requested direction. The out-of-scope choice should fall through to geometric search.
- evidence: read
- severity: medium
- fix: src/focus/navigable.ts, src/focus/types.ts, src/react/focus/FocusProvider.tsx
- size: design
- cause: geometry has no distinct answer for a target excluded from the focus scope
- confidence: sure

## A strip host can make its pane look like a tab in another host
- where: src/focus/arrangement.ts:249 (arrangementOf)
- scenario: Two ContainerHosts for one container register the same strategy ID. The older host draws Preview with a strip. The newer host draws a stack and filters Preview out. Calling stackNodes with Preview as the target picks the newer host's stack, then accepts Preview through reachesLayout because the strip host admits it. The source joins the existing parent, although no host draws Preview as a tab there. Stacking onto Preview should create a group at Preview's slot.
- evidence: read
- severity: medium
- fix: src/focus/strategy-visibility.ts
- size: design
- cause: a host's admission predicate is evaluated independently of the strategy it draws
- confidence: sure

## A stale exclusion can veto a strategy's choice after the layout opens it
- where: src/focus/navigable.ts:53 (hasReachableRect)
- scenario: A headless row has three visible panes and a capacity of two. Its last frame omitted Preview, so the geometry source returns null for Preview's rectangle and false for isPlaced. Increase the capacity before drawing again. The current layout says Preview is open, and a custom navigate hook chooses it, but hasReachableRect rejects the stale exclusion before checking the tree or its measurement date. Directional fallback also has no rectangle for Preview. The strategy's valid choice should win, as it does when Preview's stale measurement is a zero-width rectangle.
- evidence: read
- severity: medium
- fix: src/focus/navigable.ts
- size: line
- cause: the missing-rectangle branch consults placement without checking its date
- confidence: sure

## Move announcements treat an unknown destination as confirmed visible
- where: src/focus/announcer.ts:57 (shownBranch)
- scenario: A non-DOM host uses its own layout for a nested Dock, with no strategy registered for Dock's parent. Its last frame omitted Dock, and it marks that exclusion stale after the arrangement changes. Move the focused Editor into Dock before the redraw. The tree can only answer unknown about Dock. shownBranch first accepts unknown, then replaces it with open for the geometry check, causing withGeometry to disregard the exclusion and speak the move. With no layout evidence that Dock has opened, its geometry should still determine whether the branch warrants an announcement.
- evidence: read
- severity: low
- fix: src/focus/announcer.ts
- size: function
- cause: the geometry check substitutes open for every accepted tree answer
- confidence: sure

## Files read

src/focus/announced-order.ts
src/focus/announcer.ts
src/focus/arrangement.ts
src/focus/minimum-extent.ts
src/focus/name.ts
src/focus/navigable.ts
src/focus/nullAdapter.ts
src/focus/resolve.ts

<!-- done: 6 findings, files read: 8 -->
