## A reorder can compare against a placement that never existed
- where: src/focus/announcer.ts:142 (bindAnnouncer)
- scenario: Start with a zero-width Rail before focused Editor in a laid-out strip. In one transaction, set Rail's size to a positive width, set Rail's fill flag in a separate placement patch, and reorder Editor before Rail. The first placement event is reversed against final truth, so the saved prior Rail still has fill enabled. Since fill overrides size, the old projection counts Rail as visible and tells the user that Editor moved to first position even though Editor was already the first visible pane.
- evidence: read
- severity: medium
- fix: src/store/events.ts
- size: function
- cause: first placement delta reversed against final truth
- confidence: sure

## Explicitly stale geometry can remove a visible peer from a reorder announcement
- where: src/focus/announced-order.ts:69 (reorderedPeers)
- scenario: A renderer supplies an old zero-width rect and returns false from isCurrent for a peer that both the before and after layouts place at full width. Reorder the focused pane across that peer before the renderer updates its measurement. The peer is dropped from both orders, so the crossing can be completely silent. Its stale rect should not override the current layout's visible-peer answer.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: forced belief in measurement currency
- confidence: sure

## A stale ancestor rectangle can block navigation to a measured child
- where: src/focus/navigable.ts:77 (canNavigateWithin)
- scenario: A headless renderer opens a nested pane and measures its focusable child, but still has the enclosing pane's old zero-width rectangle and reports it as stale via isCurrent. The layout says the ancestor is open, yet arrow and cycle navigation reject the child at the ancestor's rectangle check. An explicitly stale ancestor measurement should not veto the current open layout.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: extent checked before measurement currency
- confidence: sure

## A destination expanded by a placement patch can suppress its move announcement
- where: src/focus/revealed.ts:65 (rearrangedIntoView)
- scenario: Draw a nested Dock at width zero in a strip. In one transaction, give Dock a positive placement.size.w and move focused Editor from another container into Dock. With a geometry source still reporting Dock's zero-width rectangle and no isCurrent hook, shownBranch suppresses the move announcement even though the current layout places Dock at full width. The placement change is recorded but never used to determine that Dock's old measurement was overtaken.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: previous visibility projection ignores placement changes
- confidence: sure

## Removing one of two child hosts can leave an empty pane expanded
- where: src/focus/strategy-visibility.ts:106 (registerFocusStrategies)
- scenario: A parent strip uses an empty-container collapse policy. Its Dock has two attached hosts, one displaying a visible child and the other filtering that child out. After the parent has cached the open layout, destroy the host that displays the child. The remaining host shows nothing, so reachesLayout now reports false, but the parent is never asked to recompute on detach and can keep its expanded layout indefinitely. Checking the parent when a host remains avoids the attach/detach loop described for removing the last host.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: detach skips parent collapse invalidation even with remaining hosts
- confidence: sure

## Paging an inner desktop stops its ranked windows from raising
- where: src/focus/arrangement.ts:34 (ranksIcons)
- scenario: Use desktopStrategy(pageStrategy(desktopStrategy())) with the outer desktop configured to minimize as icons and raise on focus. On page zero, minimize two overlapping windows. The pager forwards the inner desktop's ranks into the outer icon layer. Focus the lower window. The raise check calls ranksIcons, which stops at the pager and refuses to update the rank, leaving the focused icon under its peer. A pager forwards the inner desktop's depth just as a shared wrapper does.
- evidence: read
- severity: low
- fix: src/store/focus/focus.ts
- size: function
- cause: icon rank detection stops at pager wrappers
- confidence: sure

## A tab shown by one host cannot be selected if the newer host filters it out
- where: src/focus/arrangement.ts:251 (includesTab)
- scenario: Two hosts draw the same stack with the same strategy. The first admits tabs A and B, and the newer host admits only C. A is the active tab in the first host. Activate B there through setActiveChild. The stack's eligibility check uses only the newer host's filter, so setActiveChild returns without selecting B even though B is a selectable tab in the first host.
- evidence: read
- severity: medium
- fix: src/store/container.ts
- size: function
- cause: shared tab selection uses only the newest host's filter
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
src/focus/revealed.ts
src/focus/strategy-visibility.ts
src/focus/successor.ts
src/focus/types.ts

<!-- done: 7 findings, files read: 12 -->
