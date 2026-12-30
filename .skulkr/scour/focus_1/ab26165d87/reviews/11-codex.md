## A reorder can announce a position change caused entirely by an arriving sibling
- where: src/focus/announced-order.ts:73 (reorderedPeers)
- scenario: In a visible strip ordered [A, Editor, B], focus Editor. In one transaction swap A and B, then move an unrelated pane X into the strip after all three. The reorder leaves Editor second among the original panes, and X's move does not contain focus. The announcer compares an old count of three with a new count of four and says “Editor moved to position 2 of 4” anyway. Adding X without the reorder is silent.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: reorder comparison excludes departed peers but includes arrivals only on the new side
- confidence: sure

## A stale descendant can prevent arrow navigation to its measured container
- where: src/focus/resolve.ts:53 (directional)
- scenario: Arrange a focusable panel with its own child container to the right of the focused pane. Its own rectangle is current, but its only child's rectangle is stale while a nested layout redraw is pending. When the nested layout still says the child is open, navigableLeaves takes that child and omits the otherwise reachable panel. The arrow search then discards the stale child, so there is no rightward target even though the panel itself has usable current geometry.
- evidence: read
- severity: medium
- fix: src/focus/navigable.ts
- size: function
- cause: directional freshness filtering occurs after choosing leaf versus container
- confidence: sure

## A move round trip can compare against a layout from before the move began
- where: src/focus/announcer.ts:224 (bindAnnouncer)
- scenario: Start with a settled strip [Editor, A], Editor focused, and maxItems set to 1. Update maxItems to 2 in its own operation. In the same tick, move Editor to another strip and back to index 0 in one transaction. The round trip starts and ends with Editor first of two, but the announcer uses the earlier config from the undrawn burst to reconstruct the origin as first of one. It announces “Editor moved to …, position 1 of 2” for a round trip that kept the same position.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: round-trip comparison uses the burst's first config instead of the move's origin config
- confidence: sure

## Stale exclusion blocks a strategy-selected pane until it gets a rectangle
- where: src/focus/navigable.ts:53 (hasReachableRect)
- scenario: A strip with a navigation hook starts at maxItems: 1 with A drawn and B excluded. Increase maxItems to 2 and let the hook choose B before the geometry source replaces its old exclusion record. The layout now says B is open, but the source still reports rectOf(B) as null, isPlaced(B) as false, and isCurrent(B, view) as false. Strategy navigation rejects B even though it supports layout-confirmed targets before measurement and already accepts B when its stale exclusion is represented by a zero-width rectangle.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: missing-rectangle branch checks placement without checking its currency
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

<!-- done: 4 findings, files read: 8 -->
