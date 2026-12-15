## Move announcements count panes the geometry source excludes
- where: src/focus/announcer.ts:92 (bindAnnouncer)
- scenario: Bind with a geometry source that reports a destination sibling as unplaced or too small, then move the focused Editor after that sibling into a container whose strategy supplies no shownChildren hook → the move says "position 2 of 2"; the same visible-order calculation on the reorder path counts only Editor.
- evidence: read
- severity: medium
- fix: src/focus/announcer.ts
- size: function
- cause: move callback drops the supplied geometry
- confidence: sure

## Unbinding inside an announcement still lets later queued announcements through
- where: src/focus/announcer.ts:87 (bindAnnouncer)
- scenario: Move a focused pane into a group, then move that group to another root in the same turn. Both moved nodes still contain focus at delivery. The host's announce callback unsubscribes on the first message → the group still announces afterward because the microtask already copied both IDs into ready.
- evidence: read
- severity: low
- fix: src/focus/announcer.ts
- size: function
- cause: cleanup clears the pending set but cannot stop the copied batch
- confidence: sure

## Reorder announcements can undercount the panes in the new layout
- where: src/focus/announcer.ts:110 (bindAnnouncer)
- scenario: A strip with maxItems 2 shows A and B from [A, B, C], with focus on A. Move C between A and B → the strategy projects [A, C], but the synchronous reorder handler still sees geometry for [A, B]. Intersecting them leaves [A], so it announces "position 1 of 1" even though A stays first of two.
- evidence: read
- severity: medium
- fix: src/focus/announcer.ts
- size: function
- cause: current strategy projection is intersected with pre-reorder geometry
- confidence: sure

## Focus succession can land on a rail that keyboard navigation treats as closed
- where: src/focus/successor.ts:46 (isShownSuccessor)
- scenario: In a horizontal strip, put an empty focusable sidebar between Editor and Logs and use collapse({ to: 24 }). Hide Editor while it is focused → the strip's shownChildren accepts the 24-pixel sidebar and succession focuses it, but the strip places it with collapsed: true, so geometry-backed navigation rejects the same sidebar and would reach Logs.
- evidence: read
- severity: medium
- fix: src/layout/strip/strategy.ts, src/focus/strategy-visibility.ts
- size: function
- cause: strip succession uses extent as eligibility while navigation uses the placed collapse marker
- confidence: sure

## A decorative child can remove its focusable parent from the tab entry and F6 cycle
- where: src/focus/navigable.ts:53 (navigableLeaves)
- scenario: A focusable recursive pane hosts a visible decoration with no focus capability, as in the succession test for a fallback tray. With neither node focused and both measured, traversal descends into the decoration and returns no candidate for that branch → the pane loses keyboard entry even though succession can focus the same pane and keyboard traversal could reach it before the decoration was added.
- evidence: read
- severity: medium
- fix: src/focus/navigable.ts
- size: function
- cause: any visible child suppresses its parent's candidacy even if the subtree yields no navigable child
- confidence: sure

## A container's navigation override can return a pane outside that container
- where: src/focus/resolve.ts:138 (builtinResolve)
- scenario: A custom strategy remembers the ID of its last right-hand neighbor. That pane is moved into a different root while remaining visible and measured. The next Right press still accepts the remembered ID, even if the pane is now left of the source → the container's navigate hook was asked to return an item from its current container, so a stale foreign ID should fall through to geometry.
- evidence: read
- severity: medium
- fix: src/focus/resolve.ts
- size: line
- cause: strategy result validation checks reachability but omits membership in the supplied items
- confidence: sure

## Directional navigation charges more for cross-axis drift than for forward travel
- where: src/focus/resolve.ts:23 (directional)
- scenario: From a pane centered at (0, 0), press Right with candidate centers at (60, 30) and (110, 0). The resolver picks (110, 0) because the first costs 120; with the documented rule that a pixel of drift costs less than a pixel of forward travel, the first costs less than 90 and should win.
- evidence: read
- severity: low
- fix: src/focus/resolve.ts, src/guide/06-03-navigating.stories.mdx
- size: line
- cause: the cross-axis multiplier reverses the documented relative weights
- confidence: sure

## Files read

src/focus/announcer.ts
src/focus/name.ts
src/focus/navigable.ts
src/focus/nullAdapter.ts
src/focus/resolve.ts
src/focus/successor.ts
src/focus/types.ts

<!-- done: 7 findings, files read: 7 -->
