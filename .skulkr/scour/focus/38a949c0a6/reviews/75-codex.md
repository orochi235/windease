## Reorder announcements reconstruct the old placement with later fields
- where: src/focus/announcer.ts:137 (bindAnnouncer)
- scenario: A three-column assigned-page grid shows Notes, Editor and Logs in that order on page 0, with Editor focused. In one transaction, set Notes' cell to column 0, reorder Editor to index 0, then move Notes to page 1 by patching its placement. The first placement event copies Notes' committed placement and undoes only the cell, so the old projection already excludes Notes. Both projections report Editor as 1 of 2, suppressing the announcement of the change from 2 of 3 to 1 of 2.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: only the first placement event is reversed against the committed placement
- confidence: sure

## Move announcements omit peers expanded by a placement change
- where: src/focus/revealed.ts:59 (rearrangedIntoView)
- scenario: A focused Editor moves into a hosted strip in the same transaction that a peer Rail changes from fixed width 0 to 80. A host's GeometrySource still reports Rail's last drawn zero-width rect and provides no isCurrent method. The current strip projection includes both panes, but the announcement reports Editor as 1 of 1 because the stale rect still vetoes Rail. The old arrangement check ignores the placement changes the announcer already collected.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: the stale-measurement check only projects prior container fields
- confidence: sure

## Store-registered pagers lose their visibility veto in keyboard navigation
- where: src/focus/strategy-visibility.ts:331 (hasCurrentFocusLayout)
- scenario: A headless host registers pageStrategy(stripStrategy) in StoreOptions.strategies, renders it directly, then switches from page 0 to page 1 before updating its geometry. A next or cycle request can select a pane with a usable old rect on page 0. The pager's shownChildren query knows which assigned page is showing, but treeShowing downgrades its unplaced answer to unknown. Passing the same registry again as ResolveInput.strategies makes the off-page pane ineligible.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: the current-layout check recognizes caller registries but misses store registries
- confidence: sure

## Raising a minimized window misses the desktop inside its icon pager
- where: src/focus/arrangement.ts:34 (ranksIcons)
- scenario: Use desktopStrategy(pageStrategy(desktopStrategy())) with outer minimize set to icon. Put two overlapping minimized windows on the same assigned page and focus or explicitly raise the rear one. The inner desktop draws them by rank, but raise skips the rank update because ranksIcons stops at the page wrapper. The rear window remains behind its peer.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: icon ranking only unwraps wrappers that share options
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

<!-- done: 4 findings, files read: 12 -->
