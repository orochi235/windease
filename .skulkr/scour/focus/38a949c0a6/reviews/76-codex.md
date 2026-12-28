## Two placement patches on one pane can erase the reorder announcement
- where: src/focus/announcer.ts:142 (bindAnnouncer)
- scenario: In a measured horizontal strip ordered Rail, Editor, Logs, give Rail a fixed width of zero and focus Editor. With an announcer bound without a geometry source, transact a Rail placement patch to an application-defined key, a second Rail patch setting its width to 80, and a reorder moving Editor to the front. Editor goes from position 1 of 2 to position 1 of 3. The first placement event reconstructs Rail from the committed width of 80 and reverts only the application key. The width event is ignored because Rail already has a prior entry. Both projected orders count Rail, so the announcement is suppressed.
- evidence: read
- severity: medium
- fix: src/store/patches.ts, src/store/events.ts
- size: function
- cause: partial event delta reversed against final placement
- confidence: sure

## A placement patch that reveals a destination group can leave its arrival silent
- where: src/focus/revealed.ts:65 (rearrangedIntoView)
- scenario: In an assigned pager on page 0, put a destination group on page 1. Bind an announcer to a geometry source reporting that the group is unplaced in the last drawn frame, and leave isCurrent unspecified. In one transaction, patch the group's placement to page 0 and move the focused Editor into it from another root. The pager's current layout shows the group, but the geometry wrapper sees no change to the pager strategy, config, or state, so it believes the old unplaced measurement and suppresses the move announcement.
- evidence: read
- severity: medium
- fix: src/focus/announcer.ts
- size: function
- cause: previous visibility projection omits placement changes
- confidence: sure

## A reorder counts a newly admitted peer that current geometry marks unplaced
- where: src/focus/announced-order.ts:100 (reorderedPeers)
- scenario: A headless strip caps its row at two panes. Reorder the row from Editor, Notes, Preview to Preview, Editor, Notes with Editor focused. Preview enters the strategy's visible order, but the geometry source reports isPlaced(Preview) as false and isCurrent(Preview, truth) as true. Preview still counts in the new ordinal because the newly admitted branch tests only collapse. The announcer reads Editor as position 2 of 2 even though the same geometry excludes Preview from navigation.
- evidence: read
- severity: medium
- size: function
- cause: newly admitted branch skips current placement evidence
- confidence: sure

## A close-and-replace transaction announces that nothing is left to focus
- where: src/focus/announcer.ts:157 (bindAnnouncer)
- scenario: Close the only focused pane and register, show, and focus its replacement inside one store.transact call. The successor event captured to: null at the close step. Its listener speaks “Nothing left to focus” after commit even though the replacement already holds focus and is the only state the user can observe.
- evidence: read
- severity: medium
- size: line
- cause: intermediate successor used to describe committed focus
- confidence: sure

## A stale zero-width ancestor blocks navigation into an open group
- where: src/focus/navigable.ts:77 (canNavigateWithin)
- scenario: A strip expands a group from zero width to a usable width. The geometry source has usable rectangles for its children but still has the old zero-width group rectangle and returns false from isCurrent for the group. The current strip layout shows the group as open. Cycling and arrow navigation still skip the entire group because the ancestor rectangle check returns false before the tree and geometry currency are consulted.
- evidence: read
- severity: medium
- size: function
- cause: ancestor size gate bypasses measurement currency
- confidence: sure

## A floating wrapper hides the desktop that ranks minimized windows
- where: src/focus/arrangement.ts:34 (ranksIcons)
- scenario: Use desktopStrategy(floatingStrategy(desktopStrategy())) with minimize set to icon and raise set to focus on the outer desktop. Minimize two overlapping windows that do not have placement.floating. The floating wrapper hands both projected icons to the inner desktop, which orders them by placement.rank. Focus the lower icon. The outer arrangement reports ranksIcons as false because it stops at the floating wrapper, so the store declines to raise that icon and it stays behind its peer.
- evidence: read
- severity: low
- size: function
- cause: icon ranking lookup skips only shared wrappers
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

<!-- done: 6 findings, files read: 12 -->
