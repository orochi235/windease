## Collapse policies read the old parent of an incoming container
- where: src/collapse.ts:141 (resolveCollapseFor)
- scenario: Move an empty tray from a sidebar into a main strip. A collapse policy uses getNode(id)?.membership?.parentId to choose a sidebar or main-strip extent. The drop projection passes the main strip as parentId but getNode(id) still points to the sidebar, so the policy can choose one extent for admission or preview and another immediately after the move.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/accept/prospective.ts, src/layout-node-adapter.ts
- size: function
- cause: prospective parent is applied to the query but absent from the policy's record view
- confidence: sure

## The collapse projection keeps pruned and dissolved records readable
- where: src/collapse.ts:109 (resolveCollapseFor)
- scenario: A strip has an empty tool tray whose policy reads a named sidebar by ID to decide whether the tray should become a rail. Drag the sidebar's last pane into the strip with autoPrune enabled on the sidebar. The projected strip order omits the sidebar, but getNode(sidebarId) still returns a visible node. The policy sees a sidebar during the drop and no sidebar after commit. A dissolved autoUnsplit group similarly remains readable after its slot has been replaced.
- evidence: read
- severity: medium
- size: function
- cause: the projected reader changes child orders without removing dead records
- confidence: sure

## Collapse projection rescans the same parent order for each empty sibling
- where: src/collapse.ts:114 (resolveCollapseFor)
- scenario: Drag a tab out of an autoUnsplit group into the strip containing that group and a row of empty tool trays. Each tray has a collapse policy that reads the strip's config through getNode(parentId). Each lookup searches and rebuilds the same strip order for the promoted survivor, then scans it for departures. Building the items for canAccept on each pointer sample takes quadratic work in the number of trays, even though the policy does constant work per tray.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/accept/prospective.ts, src/layout-node-adapter.ts
- size: design
- cause: reconstructed parent records are scoped to individual collapse queries
- confidence: sure

## A strict fit rule can be declared with cell selection disabled
- where: src/container-config.ts:43 (DropConfig)
- scenario: A grid declares drop: { fit: 'refuse' } to require a valid cell for an incoming two-column pane, or keeps fit while toggling cell to false. Both configurations satisfy DropConfig. Both React targets omit cellAt and requireCell in that configuration, so a normal insertion can admit the pane and the grid can clip its span. The type should require cell selection when fit is declared, or fit should enable it.
- evidence: read
- severity: medium
- size: design
- cause: the strict fit option is independent of the cell option that activates it
- confidence: sure

## Files read

src/child-sort.ts
src/close.ts
src/collapse.ts
src/constructors.ts
src/container-config.ts
src/drop-departure.ts

<!-- done: 4 findings, files read: 6 -->
