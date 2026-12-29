## Reorder announcements count an arriving pane the only layout source reports as unplaced
- where: src/focus/announced-order.ts:113 (reorderedPeers)
- scenario: A headless container uses a custom strategy with no registered layout, and its geometry source reports isPlaced false for Preview, which has no rectangle. With Editor focused in [Editor, Notes], transact a reorder to [Notes, Editor] and then move Preview into the same parent. Preview is absent from the old order and gets an unknown answer in the new one. The admitted branch checks only its collapse flag and counts it, so Editor is announced at position 2 of 3 instead of 2 of 2. The same geometry excludes Preview from reachableArrivals.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: newly admitted peers bypass geometry even when layout has no answer
- confidence: sure

## A reorder of a hidden pane announces a visible sibling's departure as a move
- where: src/focus/announced-order.ts:29 (visibleOrder)
- scenario: In an unsized strip ordered [Preview, Editor, Logs, Hidden], hide Hidden and focus Editor. With the headless announcer bound, transact reordering Hidden just ahead of Logs and moving Preview to another parent. The reorder does not change Editor's ordinal among the still-visible peers. Preview remains lifecycle-visible and is counted under the old parent via the saved order, so Editor is announced as moving from position 2 of 3 to position 1 of 2. The ruled silence for a sibling's cross-parent departure works for the move alone, but the unrelated hidden-pane reorder makes that same departure speak.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: prior-order projection retains a sibling already reparented
- confidence: sure

## A floating wrapper disables raising icons that its inner desktop ranks
- where: src/focus/arrangement.ts:58 (iconRanking)
- scenario: Configure desktopStrategy(floatingStrategy(desktopStrategy())) with outer minimize set to icon. Minimize two overlapping windows with no floating placement flag. The outer desktop projects them as icons, the floating wrapper sends both to its tiled strategy, and the innermost desktop paints them by placement.rank. Raising the lower icon leaves it underneath because iconRanking stops at the floating wrapper and raisedRank refuses to change its rank. The wrapper can float other icons above the tiled layer, but these two are both ranked by the inner desktop.
- evidence: read
- severity: medium
- fix: src/store/focus/focus.ts
- size: design
- cause: icon rank detection discards wrapped desktop layers regardless of pane membership
- confidence: sure

## Selecting the laid-out tab can count pages that contain only hidden panes
- where: src/focus/arrangement.ts:300 (arrangementOf.members)
- scenario: Use an assigned pageStrategy(floatingStrategy(stackStrategy)) with stored page 3, a hidden pane assigned to page 3, and a floater plus two visible tabs assigned to page 1. Layout clamps to page 1 because it receives only visible panes. chosenChild sees the front tab and floater drawn, then asks members with all children to identify the front tab. The hidden pane makes members keep page 3, so chosenChild returns undefined. A throttled store can then miss the publication link between the container and a newly visible selected tab.
- evidence: read
- severity: medium
- fix: src/showing.ts
- size: line
- cause: page membership for chosenChild reads a different set of items from layout
- confidence: sure

## An earlier transaction-end listener can make the same reorder position speak twice
- where: src/focus/announcer.ts:271 (bindAnnouncer)
- scenario: Before binding the announcer, register a one-shot transaction.end listener that reorders the focused Editor from index 1 to index 2. Then transact a reorder of Editor from index 0 to index 1 in a three-pane strip. The earlier listener commits its move before the announcer receives transaction.end, so the first reorder is announced at position 3 of 3. The listener's queued reorder event arrives afterward, compares index 1 with the same final index 2, and repeats the identical announcement.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: event batches settle against overlapping committed truth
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

<!-- done: 5 findings, files read: 8 -->
