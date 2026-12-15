## A seam can write into a pane that moved to another container before the commit
- where: src/container-host/placement.ts:136 (applyPlacements)
- scenario: Drag a strip seam that writes sizes to two uncontrolled panes. A synchronous transaction.begin listener moves one pane to a different container, or a node.placementChanged listener on the first pane moves the second. The write loop still forces the old strip's size onto the moved pane in its new parent. If the listener unregisters it instead, patchPlacement throws, potentially after the first pane was changed. The host should revalidate the batch against live membership before writing and keep synchronous observers from invalidating remaining writes.
- evidence: read
- severity: medium
- fix: src/store/patches.ts
- size: design
- cause: preflight runs before synchronous event listeners
- confidence: sure

## Scrolling the page leaves pointer-driven layouts using stale coordinates
- where: src/container-host/dom.ts:149 (observePointer)
- scenario: Move the pointer over a pointer-driven container in a page or nested scroller, then wheel-scroll its ancestor a short distance while keeping the pointer over the container. The adapter listens on the layout box itself and on the optional separately registered scroll wrapper, so an unregistered ancestor scroll can move the box without updating the layout-local pointer. The layout should follow the stationary pointer in the box's new position.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: scroll listeners cover only explicitly bound elements
- confidence: likely

## Changing the view leaves pointer-driven layouts using the previous transform
- where: src/container-host/host.ts:159 (ContainerHost.setView)
- scenario: Keep the pointer over a pointer-driven container while its view changes from scale 1 to scale 2 around the same origin, for example after a fit frame resize. A screen offset of 80px should now reach the strategy as 40 layout pixels. setView republishes only the transform, and the DOM pointer adapter waits for a pointer or scroll event, so the strategy continues using 80 until that event.
- evidence: read
- severity: medium
- fix: src/container-host/dom.ts, src/react/useContainerLayout.ts
- size: function
- cause: pointer projection is not refreshed after a view change
- confidence: sure

## Fast grid previews hold a slot for a group the drop will remove
- where: src/container-host/compute.ts:101 (compute)
- scenario: In a grid with room for several items, place an auto-pruning group G containing only pane P alongside another grid child. Preview inserting P into the grid with an ordinary insertion index and no full order override. The fast hook receives G as an incumbent and adds P, leaving a phantom slot for G. The canonical projection removes G because the actual move of P prunes it.
- evidence: read
- severity: medium
- fix: src/layout-node-adapter.ts
- size: function
- cause: fast preview bypasses the structural departure projection
- confidence: sure

## A cell preview can retain an obsolete displacement priority
- where: src/container-host/inputs.ts:60 (setPreview)
- scenario: Preview a grid drop in a compact-up, displacing grid, then raise a competing child's cell priority while the pointer stays in the same cell. Grid cell hit-testing now returns a higher priority for the incoming drop. Passing that refreshed preview with the same cursor and cell coordinates is deduplicated, leaving the preview able to lose its target cell to the competitor even though the drop displaces it.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: preview equality omits cell priority
- confidence: sure

## ContainerHost hides displacement priority from typed cell hit-test callers
- where: src/container-host/host.ts:267 (ContainerHost.cellAt)
- scenario: A headless grid binding uses cellAt for a compact-up, displacing drop and wants to retain the cell's priority in its own drag state or encode it explicitly on commit. The strategy returns a LayoutCell with priority and the host forwards it at runtime, but reading cell.priority fails to typecheck against the host's declared return type. The public return type should expose the same LayoutCell that the strategy produces.
- evidence: read
- severity: low
- fix: src/container-host/strategy-calls.ts, src/react/useContainerLayout.ts, src/react/dnd/useDropIntentTarget.ts
- size: line
- cause: narrowed cell result type discards a declared result field
- confidence: sure

## Switching which empty group opens can collide in the collapse cache
- where: src/container-host/inputs.ts:100 (collapseKey)
- scenario: A strip contains empty groups whose caller-assigned IDs are `a`, `b` and `a:0;b`. With a collapse policy that returns extent 0 for empty groups a drag cannot enter, change the drag so that the first layout holds only a and b closed and the next holds only a:0;b closed. Both results encode as `a:0;b:0;`. The second drag leaves the old closed groups on screen because setDrag sees the same key.
- evidence: read
- severity: low
- fix:
- size: function
- cause: delimiter-based cache key includes unescaped node IDs
- confidence: sure

## Desktop drags lose movement between throttled publications
- where: src/container-host/strategy-calls.ts:103 (dispatchAffordance)
- scenario: Use a desktop with draggable windows and a store with a 100ms notify window. After the initial position x=40 is published, dispatch two title-bar moves of dx=5 before the next publication. The second dispatch rebuilds the affordance from published placement x=40, so it writes x=45 again. Each event carries an incremental delta, so the position should reach x=50.
- evidence: read
- severity: medium
- fix: src/container-host/state.ts, src/layout-node-adapter.ts
- size: function
- cause: gesture geometry is built from published placement while writes target truth
- confidence: sure

## Content sizing misses inherited changes to pane chrome
- where: src/container-host/dom.ts:112 (observeNatural)
- scenario: A content-height Panel reports its inner content height plus shell padding. Switch a theme class on an ancestor so a descendant CSS rule increases the shell's top and bottom padding while its assigned border-box height and the measuring div's natural height stay fixed. The content observer and shell border-box observer have no changed size to report and the mutation observer watches only the shell itself. The pane keeps its old measured height even though it now needs more space for the padding.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: chrome observation misses content-box changes inside a fixed border box
- confidence: sure

## Files read

src/container-host/compute.ts
src/container-host/dom.ts
src/container-host/host.ts
src/container-host/index.ts
src/container-host/inputs.ts
src/container-host/placement.ts
src/container-host/state.ts
src/container-host/strategy-calls.ts
src/container-host/types.ts
src/container-host/wire.ts

<!-- done: 9 findings, files read: 10 -->
