## Reorder announcements apply the current child filter to the old placement

- where: src/focus/strategy-visibility.ts:261 (shownChildren)
- scenario: A ContainerHost includes grid children only when their placement has no explicit cell. Focus A in order [A, B, C], with B filtered out because it has an explicit cell. Reorder B to the end, which clears its cell. A stays first but now has two visible peers instead of one. The announcer's before projection supplies B's old placement, yet includeChild receives the current cell-free B and includes it on both sides. With room for all three cells and no measurements supplied to bindAnnouncer, the changed visible position count is suppressed.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: filter runs before historical placement is applied
- confidence: sure

## Sequential keyboard navigation can focus a withheld pane in a headless strip

- where: src/focus/navigable.ts:46 (isOpenPane)
- scenario: A headless host reports its last measured boxes for panes A, B and C, with no optional placement or collapse flags. Set strip zoom to C and resolve next from A before the host publishes new measurements. B still has its old rectangle and is returned even though strip.shownChildren would return only C. The same zoom under an attached host excludes B immediately.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: strategy visibility checked only for attached hosts and stacks
- confidence: sure

## Navigation reuses an attached host's drag after geometry reports that the drag ended

- where: src/focus/strategy-visibility.ts:223 (shownChildren)
- scenario: A strip has an empty focusable drawer whose collapse policy returns null during an accepted drag and { extent: 0 } otherwise. Its attached host still carries the previous drag when the geometry source's activeDrag() returns null. If geometry retains the open drawer rectangle without optional flags, resolveNavigation can still select the drawer. Its collapse query sees the explicit no-drag state, but the visibility projection silently runs with the old host drag and admits the drawer.
- evidence: read
- severity: low
- fix: src/focus/navigable.ts
- size: function
- cause: null drag override is lost at the projection boundary
- confidence: sure

## Headless succession forgets the page state supplied to layout

- where: src/focus/strategy-visibility.ts:323 (shownChildren)
- scenario: A headless host uses runStrategyForContainer with an assigned page strategy and supplies its own state showing page 1, as the helper allows. Focus and hide one of two panels on page 1 while page 0 also has a focusable panel. Succession knows which strategy the host used, but seeds from the empty store state, projecting page 0 and focusing that off-page panel instead of the remaining one on page 1.
- evidence: read
- severity: medium
- fix: src/layout-node-adapter.ts
- size: design
- cause: headless registration remembers strategy but drops caller-managed state
- confidence: sure

## Cycling relays out the same container once per candidate

- where: src/focus/navigable.ts:121 (navigableLeaves)
- scenario: Cycle focus in an attached overflowing grid with hundreds of visible cards. Every card calls canNavigateTo, which projects the same parent and lays out the whole grid again. One Cycle or arrow key rebuilds hundreds of identical grids synchronously despite only needing one visibility result per parent.
- evidence: read
- severity: medium
- fix: src/focus/strategy-visibility.ts
- size: design
- cause: per-candidate full visibility recomputation
- confidence: sure

## Closing a pane chooses its neighbor from the old order after pins shift the survivors

- where: src/focus/successor.ts:135 (chooseSuccessor)
- scenario: A strip has visible focusable children in order [A, Editor, Pinned, B, C], with Pinned held at index 2. Unregister focused Editor. Pin settlement leaves [A, B, Pinned, C], but successorAmong still scans old childOrder and prefers Pinned to B. B occupies the vacated position in the settled strip and is the next shown sibling there.
- evidence: read
- severity: medium
- fix: src/focus/strategy-visibility.ts
- size: function
- cause: projected membership paired with pre-removal ranking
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

<!-- done: 6 findings, files read: 9 -->
