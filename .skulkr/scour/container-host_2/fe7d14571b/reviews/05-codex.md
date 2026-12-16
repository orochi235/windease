## A controlled desktop window cannot be dragged when a locked neighbor needs a cascade hold
- where: src/container-host/placement.ts:189 (applyPlacements)
- scenario: Give the first of two implicitly positioned desktop windows a placement control and lock the second window's move axis. Drag the first window by its title band. Desktop proposes the new explicit position and a hold for the second window because its cascade slot would otherwise move. The host sees the controlled proposal and returns without even calling its owner, so a host that would immediately commit the new position never gets the request.
- evidence: read
- severity: medium
- fix: src/layout/desktop/dispatch.ts
- size: design
- cause: atomic order changes and atomic placement-only gestures share an unconditional refusal of controlled proposals
- confidence: sure

## An atomic desktop depth change can reorder windows and then skip the required position holds
- where: src/container-host/placement.ts:171 (applyPlacements)
- scenario: Click a desktop depth control that needs to hold a move-locked implicit window. A synchronous node.reordered observer changes the desktop config, for example to toggle a control without changing cascade geometry. The atomic callback has already changed childOrder before it calls write. The config identity check then aborts write, so the locked window jumps to its new cascade slot. The reorder and its required holds need to commit together.
- evidence: read
- severity: medium
- fix: src/layout/desktop/dispatch.ts, src/store/move/reorder.ts
- size: design
- cause: reorder observers run between committing order and committing the atomic placement holds
- confidence: sure

## A control installed by the depth reorder observer receives a placement after the store already changed it
- where: src/container-host/placement.ts:173 (applyPlacements)
- scenario: Click a desktop depth control that needs to hold an implicit move-locked window. Use the synchronous node.reordered event to enable a placement control for that window. Admission saw no control, but setChildOrder emits before write runs. The atomic path ignores the new control, writes the placement to the store, and later calls the owner with the already committed bag. The owner cannot accept or refuse the write as registerPlacementControl promises.
- evidence: read
- severity: medium
- fix: src/layout/desktop/dispatch.ts, src/store/move/reorder.ts
- size: design
- cause: atomic placement admission and commit are separated by synchronous reorder callbacks
- confidence: sure

## A resize lock can block an unrelated seam when Warp changes the locked pane's displayed extent
- where: src/container-host/placement.ts:104 (holdsRenderedSize)
- scenario: Compose a fill strip with swell and put a resize-locked pane elsewhere in the row. With the pointer close enough to swell that pane, drag a seam between unlocked panes that requires pinRest to hold the locked pane. Strip proposes its current unwarped pixel size. The host compares that size to the swelled width and rejects the entire drag even though the locked pane's underlying size would stay fixed.
- evidence: read
- severity: medium
- fix: src/layout/warp.ts, src/container-host/strategy-calls.ts
- size: design
- cause: placement admission compares strategy-local extents with transformed output geometry
- confidence: likely

## An auto-unsplit preview can retain a survivor's obsolete geometry
- where: src/container-host/wire.ts:137 (wire)
- scenario: Drag one child out of a two-child autoUnsplit group into its grandparent, so the preview gives the group's old slot the geometry of the surviving child. With the drag still hovering, change the survivor's preferredSize in a layout that uses it, such as a non-fill strip. The survivor is neither an immediate child of the host nor the drag source. Its hints event is ignored and changing hints leaves the ancestor records unchanged, so even the store subscriber leaves the cached preview stale until another input changes.
- evidence: read
- severity: medium
- size: line
- cause: promoted survivor is tracked for measurement changes only
- confidence: sure

## Multiple attached hosts apply a strategy's arrival hook more than once per move
- where: src/container-host/wire.ts:193 (wire)
- scenario: Attach two hosts to the same container, for example a presentation and a second view. Use a custom land hook that adds ids.length to a persisted arrival count. Moving one pane in calls land twice, the second time reading the state written by the first host. The count advances by two for one arrival.
- evidence: read
- severity: medium
- size: design
- cause: each observer independently runs a store-mutating hook for the same settled move
- confidence: sure

## Prospective cell lookup builds the incoming item with two different store views
- where: src/container-host/state.ts:173 (incomingLayoutItem)
- scenario: With lifecycle publication throttled, show the last hidden child of an incoming container while it is being dragged. Query cellAt in a receiving host whose grid is wrapped in a strategy that sizes or classifies its input using collapse. The incoming LayoutItem takes the source's hints and placements from truth, but its collapse flag still says the source is empty based on the published descendants. A live accept or dispatch projection sees the visible descendant and omits collapse.
- evidence: read
- severity: low
- fix: src/container-host/strategy-calls.ts
- size: function
- cause: truth source lookup uses the default published collapse resolver
- confidence: sure

## A neighbor resize writes the old pair after a transaction observer changes child order
- where: src/container-host/strategy-calls.ts:239 (dispatchAffordance)
- scenario: In a neighbor-resize strip with visible panes A, B and C, drag the A–B seam. From transaction.begin, reorder the panes to A, C, B. The proposals still target A and B, and both retain the same lifecycle and parent. The host commits those stale sizes even though the seam now borders C. It should abandon or recompute the gesture when the order underpinning the proposals changes.
- evidence: read
- severity: medium
- fix: src/container-host/placement.ts
- size: function
- cause: the dispatch validity check tracks strategy installation and config but omits the child-order snapshot
- confidence: sure

## Two views can reassign a newly landed pane to different pages
- where: src/container-host/strategy-calls.ts:337 (land)
- scenario: Attach both an unfiltered view and an includeChild-filtered view of an assigned pager. The only resident on page 3 is excluded by the filtered view, and the persisted page is 3. Move a pane both views include into the pager. One land call assigns page 3 and the other clamps to page 0. The last registered view determines the shared placement, and the pane disappears from the other view's currently shown page.
- evidence: read
- severity: medium
- fix: src/container-host/wire.ts
- size: design
- cause: per-host rendering filters make conflicting decisions about shared placement
- confidence: sure

## Files read

src/container-host/placement.ts
src/container-host/state.ts
src/container-host/strategy-calls.ts
src/container-host/types.ts
src/container-host/wire.ts

<!-- done: 9 findings, files read: 5 -->
