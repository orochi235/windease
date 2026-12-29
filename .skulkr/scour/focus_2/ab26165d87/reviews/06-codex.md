## Removing the last nested layout host leaves its parent's cached collapse decision stale
- where: src/focus/strategy-visibility.ts:165 (registerFocusStrategies)
- scenario: A measured parent ContainerHost lays out a group that has a visible child. The group's only ContainerHost filters that child out, so a collapse policy holds the group at the edge. Destroy just the group's host and leave the parent host and store records in place. With no host or headless filter for the group, the child now reaches layout and the group is no longer empty. The last-host branch skips notifying ancestor hosts, so the parent keeps returning its cached collapsed placement until another input invalidates it.
- evidence: read
- severity: medium
- size: function
- cause: last-host removal omits ancestor invalidation
- confidence: sure

## Showing a hidden child can reopen a group without retiring its collapsed geometry
- where: src/focus/revealed.ts:129 (undrawnGeometry)
- scenario: A group is drawn collapsed because its only direct child, a destination container, is hidden. Show that destination and move the focused editor into it before the geometry source measures again. The current layout opens the group. The geometry still describes it as collapsed, and the tracker treats that measurement as current because the arrival is into the destination and the show is recorded on the destination, both one level below the group. The announcer rejects the destination's ancestor and suppresses the focused editor's move announcement.
- evidence: read
- severity: medium
- size: function
- cause: reopening detection only tracks direct moves into the collapsed container
- confidence: sure

## A nested headless redraw can leave an ancestor host using obsolete size limits
- where: src/focus/strategy-visibility.ts:268 (noteHeadlessStrategy)
- scenario: A measured strip ContainerHost lays out a group whose own strip layout is run with runStrategyForContainer. The nested strip initially admits a child with a 300px minimum width. Draw it again with an includeChild filter that leaves that child out. With no collapse policy and no store write, the note changes but the ancestor host receives no invalidation. Its next layout() returns the cached arrangement using the 300px floor even though a fresh layout derives the group's limits from the remaining children.
- evidence: read
- severity: medium
- size: function
- cause: headless input changes only notify collapse-policy consumers
- confidence: sure

## An early redraw can erase the outgoing headless layout before a reorder is announced
- where: src/focus/strategy-visibility.ts:362 (retiredLayout)
- scenario: A headless renderer subscribes to container.strategyChanged before the announcer and draws the new strategy immediately in that listener. Both the old and new custom strategies draw only Editor out of [Logs, Editor], and the old strategy was supplied only through runStrategyForContainer. In one transaction reorder Editor to the first slot and switch strategies. The renderer overwrites the single headless note before the announcer reads it. The announcer cannot recover the old strategy and counts Logs in the old order, so it speaks a move even though Editor was the only reachable pane in both arrangements.
- evidence: read
- severity: medium
- fix: src/store/container.ts, src/store/events.ts, src/focus/announcer.ts
- size: design
- cause: historical projection reads a replaceable live layout note
- confidence: sure

## Files read

src/focus/revealed.ts
src/focus/strategy-visibility.ts
src/focus/successor.ts
src/focus/types.ts

<!-- done: 4 findings, files read: 4 -->
