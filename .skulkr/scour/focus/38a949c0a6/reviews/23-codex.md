## Move announcements count siblings the geometry marks as withheld
- where: src/focus/announcer.ts:97 (bindAnnouncer)
- scenario: A host binds an announcer with geometry and uses a custom destination strategy that omits a visible sibling from layout without implementing optional shownChildren. Move the focused Editor into that destination after the withheld sibling. The announcement gives Editor position 2 of 2 even though it is the only placed child. The reorder path already honors this host's placement and geometry reports when determining the visible ordinal.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: deferred moves ignore the geometry source
- confidence: sure

## Batch moves lose the previous grid placements needed to announce a reorder
- where: src/focus/announcer.ts:124 (bindAnnouncer)
- scenario: Lay out [A, B, Editor] in a two-column one-row grid with Editor explicitly in column 1, then focus Editor. Calling moveNodes([editor], gridId, 1) clears the cell and leaves A and Editor in the same visible slots. The reorder event from moveNodes supplies the old order without the old placement, so the projected before-layout places A and B and the announcer falsely says Editor moved to position 2 of 2. The equivalent reorderInParent call supplies the prior cell and stays silent.
- evidence: read
- severity: low
- fix: src/store/move/move-nodes.ts, src/store/events.ts
- size: function
- cause: reorder projection depends on incomplete placement history
- confidence: sure

## A close announcement can claim there are no remaining panes when the policy choice was invalidated
- where: src/focus/announcer.ts:79 (bindAnnouncer)
- scenario: Editor, Preview and Search are focusable siblings, with a successor policy selecting Preview. A blur listener hides Preview when Editor closes. Succession honors the explicit policy result by leaving focus clear once Preview becomes unusable. Its event reports to: null without refused, so the live region says "Nothing left to focus" even though Search remains available.
- evidence: read
- severity: medium
- fix: src/store/focus/succession.ts, src/store/events.ts
- size: design
- cause: missing focus is treated as proof of an empty focus set
- confidence: sure

## Navigation admits a collapsed strip pane when the host supplies only rectangles
- where: src/focus/navigable.ts:28 (isOpenPane)
- scenario: Use a strip with collapse({ to: 24 }) and a focusable empty sidebar. Using the strip's positive-size placement as rectOf, a host with rectangle-only geometry can navigate into the held sidebar, because the policy's 24px extent passes the fallback check. The same placement with stock isCollapsed metadata excludes it, because the strip explicitly marks it collapsed.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: collapse fallback tests extent while metadata tests whether the pane is held
- confidence: sure

## Policy navigation can select a pane from a still-withheld published subtree
- where: src/focus/navigable.ts:53 (canNavigateTo)
- scenario: With publication throttled, reparent a visible child from an inactive stack tab to an open group. In a node.moved listener, resolve navigation with a policy naming that child and a geometry source that still has the cached child rectangle and marks the inactive tab itself unplaced. Publication still puts the child under the inactive tab, but canNavigateTo checks geometry only along its new live ancestry and accepts it. The child should be ineligible while its published layout is withheld, as it is in the leaf walk.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: published ancestor eligibility omits geometry
- confidence: sure

## Focus succession can select a collapsed grid pane with no rendered area
- where: src/focus/successor.ts:43 (isShownSuccessor)
- scenario: Attach a grid host with three columns containing Editor, an empty focusable Sidebar, and Search, and use collapse() to give Sidebar zero extent. Hide focused Editor. Grid's shownChildren reports Sidebar because it still owns a cell, even though its now-exclusive column has zero width. Succession selects Sidebar ahead of Search, whereas keyboard navigation skips Sidebar's zero-width placement.
- evidence: read
- severity: medium
- fix: src/layout/grid/strategy.ts
- size: function
- cause: grid cell occupancy is used as proof of a usable successor
- confidence: sure

## Files read

src/focus/announcer.ts
src/focus/name.ts
src/focus/navigable.ts
src/focus/nullAdapter.ts
src/focus/resolve.ts
src/focus/successor.ts
src/focus/types.ts

<!-- done: 6 findings, files read: 7 -->
