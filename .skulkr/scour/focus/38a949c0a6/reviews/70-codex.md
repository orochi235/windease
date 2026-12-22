## Reorder announcements count geometry from an arrangement the source marks stale
- where: src/focus/announced-order.ts:67 (reorderedPeers)
- scenario: A host reports an old zero-width box for a peer that both the pre-reorder and settled projections show, and its isCurrent callback returns false for the settled tree. Reorder the focused pane past that peer. The common-peer test forces belief in the old box, so the announcement omits the peer and can suppress the focused pane's ordinal change. Geometry marked stale should not overrule the showing projection.
- evidence: read
- severity: medium
- size: function
- cause: forced belief in stale measurements
- confidence: sure

## Navigation cycling prunes a branch that sibling navigation can enter
- where: src/focus/navigable.ts:130 (navigableLeaves)
- scenario: A tab or page change commits while the host still reports the newly selected branch unplaced, with isCurrent returning false and a retained usable box. canNavigateTo accepts the pane because the current tree opens it and withGeometry ignores that stale placement flag. The cycle and geometric search skip the branch before making the same check, so the same pane is reachable through a policy or sibling move and missing from cycling.
- evidence: read
- severity: medium
- size: function
- cause: unqualified geometry veto before shared eligibility check
- confidence: sure

## Wrapping a desktop icon layer in Warp disables rank-based raising in that layer
- where: src/focus/arrangement.ts:27 (ranksIcons)
- scenario: Configure a desktop with minimize set to icon and use a Warp-wrapped desktop as its icon layout. Minimize two overlapping windows and raise the one underneath. The inner desktop still paints by rank, but ranksIcons stops at the Warp wrapper, so raisedRank refuses to update the minimized window's rank and it stays underneath. The same desktop without Warp receives the rank update.
- evidence: read
- severity: medium
- size: function
- cause: icon rank detection stops at a transparent strategy wrapper
- confidence: sure

## Moving a focused pane can announce an ordinal that omits newly placed destination peers
- where: src/focus/revealed.ts:98 (undrawnGeometry)
- scenario: A headless strip with maxItems 2 last drew A and B and reported C as unplaced. In one transaction move A and B away, then move the focused Editor into the strip ahead of C. Keep the geometry source on the last drawn frame until the announcement runs, without an isCurrent callback. The settled layout shows Editor and C, but only the movers are marked stale and C's old unplaced flag still vetoes it. The announcement says position 1 of 1 instead of position 1 of 2.
- evidence: read
- severity: medium
- size: function
- cause: structural changes invalidate arrival geometry but leave displaced peers' placement verdicts intact
- confidence: sure

## A headless strategy switch loses the old visibility needed to announce a revealed destination
- where: src/focus/revealed.ts:62 (rearrangedIntoView)
- scenario: Draw a headless tab container with a custom strategy ID using runStrategyForContainer. Its current tab is Front and geometry reports Back unplaced. In one transaction switch the container to the built-in strip and move the focused Editor into Back. The settled strip shows Back. When the announcer tries to reconstruct the prior arrangement, the old headless strategy note has already been invalidated by setStrategy. The old projection falls back to lifecycle visibility and says Back was already visible, so the stale unplaced flag suppresses the move announcement.
- evidence: read
- severity: medium
- fix: src/focus/strategy-visibility.ts, src/focus/announcer.ts
- size: design
- cause: stored strategy ID lacks the old headless strategy and inputs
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

<!-- done: 5 findings, files read: 12 -->
