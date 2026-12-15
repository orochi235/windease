## Move announcements count collapsed siblings that reorder announcements exclude
- where: src/focus/announcer.ts:97 (bindAnnouncer)
- scenario: Bind a headless host with geometry that reports an empty group's rail as collapsed. Move the focused Editor behind that group and an open pane in a destination using a custom strategy without shownChildren. The move announces position 3 of 3 because all three nodes are lifecycle-visible. The collapsed group has no reachable rect, so the announced position among reachable siblings should be 2 of 2, as the reorder path would count it.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: move path ignores supplied geometry
- confidence: sure

## An override can navigate into a stale rect under an unpublished ancestor
- where: src/focus/navigable.ts:53 (canNavigateTo)
- scenario: With throttled publication, a child still has its published parent and a cached usable rect under that parent's closed or unplaced box. Reparent it into an open group and consult a navigation policy returning that child before the structural update publishes. The child passes the lifecycle checks and the geometry check walks only its new live ancestors, allowing a destination whose still-published box is unreachable. Cycle and geometric navigation skip the same child because the published tree walk rejects its changed parent link.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: published child geometry checked against live ancestry alone
- confidence: sure

## Closing a grid pane can hand focus to a collapsed rail
- where: src/focus/successor.ts:46 (isShownSuccessor)
- scenario: In a hosted three-column grid, give the focused Editor, a focusable empty Sidebar under collapse({ to: 24 }), and an open Preview explicit cells in distinct columns and that child order. Close Editor. The grid's shownChildren returns occupied cell IDs, including Sidebar's held column. Succession accepts Sidebar and focuses it before checking Preview, even though grid layout marks Sidebar collapsed and keyboard navigation excludes it.
- evidence: read
- severity: medium
- fix: src/layout/grid/strategy.ts
- size: function
- cause: projected grid occupancy used as focus eligibility
- confidence: sure

## Geometry-only grid navigation excludes open panes when a collapse request leaves both tracks open
- where: src/focus/navigable.ts:27 (isOpenPane)
- scenario: Use collapse() with the grid arrangement in src/layout/grid/collapse.test.ts where an empty container shares its row and column with open panes. The grid gives the container a full open rect because neither track can collapse. A headless GeometrySource that supplies those layout rects and omits optional isCollapsed excludes that focusable pane, while an otherwise identical source reporting isCollapsed false admits it. The fallback uses the requested zero extent even though the strategy did not apply it.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: collapse request treated as actual placement state
- confidence: sure

## Files read

src/focus/announcer.ts
src/focus/name.ts
src/focus/navigable.ts
src/focus/nullAdapter.ts
src/focus/resolve.ts
src/focus/successor.ts
src/focus/types.ts

<!-- done: 4 findings, files read: 7 -->
