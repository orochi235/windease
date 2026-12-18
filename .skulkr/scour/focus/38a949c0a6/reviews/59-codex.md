## Reorder announcements can miss a position change when capacity changes in the same transaction
- where: src/focus/announcer.ts:255 (bindAnnouncer)
- scenario: In one transaction move C to index 0 and then A to index 1 with reorderInParent and change the strip's maxItems from unlimited to two, keeping the focused pane within the first two. The previous-order projection uses the final config, so a pane that was actually visible before the transaction can be excluded from both projections. With A focused, start at [B,A,C] and end at [C,A,B]. The code compares position 2 of 2 to position 2 of 2 and says nothing, even though the focused pane was previously position 2 of 3.
- evidence: read
- severity: low
- fix: src/store/events.ts, src/store/move/order.ts, src/store/move/reorder.ts, src/store/move/move-nodes.ts
- size: design
- cause: previous order replayed with final config
- confidence: sure

## An assigned pager can project the wrong active tab when its last tab on the current page leaves
- where: src/focus/strategy-visibility.ts:351 (shownChildren)
- scenario: Use pageStrategy(stackStrategy) with fallback prev and child order [A,C,B], A and C on page 0 and focused active B alone on page 1 with the inner stack zoomed to B. Unregister B. The projection removes B before stack.items runs, so the page filter clamps to page 0 and the simulated fallback sets activeId to C. The actual departure selection scopes fallback to the pre-removal page 1, finds no eligible tab, and clears the activeId. The projection still sees B as zoomed in the old order, while the rendered stack on page 0 has no B and falls back to A. Succession can select C though A is what the committed layout displays.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: fallback uses post-removal page membership
- confidence: likely

## A replacement node can receive navigation through geometry belonging to the old node
- where: src/focus/navigable.ts:107 (isNavigationFocusable)
- scenario: With publication throttled, remove a visible pane and register and show another pane with its ID under the same parent before the published tree catches up. While the old visible record and rectangle are still published, the live replacement is focusable and its ancestor IDs match. Navigation can therefore focus the replacement based on the old pane's rectangle and position.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: ancestry compared by ID without lifecycle identity
- confidence: likely

## A group move can be announced for a pane that joined the group after the move
- where: src/focus/announcer.ts:211 (bindAnnouncer)
- scenario: In one transaction move group G between two strips while focus is in a pane F outside G, then move F into G while preserving focus. Both move events are delivered after commit. For the G event, the earlier focused ID is F, but isFocusInside walks the committed tree where F is already inside G. The announcer queues a move announcement for G as well as the one for F, even though only the F move relocated the focused subtree.
- evidence: read
- severity: low
- fix: src/store/events.ts, src/store/move/move-node.ts, src/store/move/move-nodes.ts
- size: design
- cause: historical focus checked against committed ancestry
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
