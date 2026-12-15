## Hiding or showing an external drag source leaves the destination preview stale
- where: src/container-host/wire.ts:120 (wire)
- scenario: Cache a cross-container insertion preview, then call store.hideNode on the dragged child while the pointer stays put. The destination keeps displaying the inserted pane despite compute suppressing previews for hidden sources. Showing the source again likewise cannot restore a preview cached while it was hidden.
- evidence: read
- severity: medium
- size: line
- cause: lifecycle listener omits the preview source
- confidence: sure

## Pointer-driven layout uses stale coordinates after an ancestor scrolls or changes zoom
- where: src/container-host/dom.ts:169 (observePointer)
- scenario: Move the pointer over a nested pointer-driven layout, then scroll an outer container or change its CSS zoom transform while the pointer stays over the nested box. Only events on the nested layout element and its own style and class mutations are watched, so the strategy retains the previous local pointer until a new pointer event. The coordinate conversion includes ancestor transforms and offsets whenever it actually runs.
- evidence: read
- severity: medium
- size: function
- cause: coordinate invalidation watches only the immediate element
- confidence: sure

## Fast grid preview leaves a group expanded when the drop empties it
- where: src/container-host/compute.ts:92 (compute)
- scenario: Put a group with one visible pane inside a one-column grid with a collapse policy and without auto-pruning. Drag the pane from the group into a sibling slot in the grid. The group keeps its slot, so the fast preview leaves its row expanded. The committed layout collapses the empty group's row. The slow preview already projects the departure when it calculates collapse.
- evidence: read
- severity: medium
- size: function
- cause: fast-path eligibility checks direct child removal but misses changes to child contents
- confidence: sure

## Fast previews lose an incoming pane's measurement when the caller supplies its layout item
- where: src/container-host/compute.ts:109 (compute)
- scenario: A host previews an incoming content-sized pane using insertItem with its sizing hints and the source host already has a natural measurement. A custom strategy implementing getDropPreview receives the supplied item without natural and uses fallback sizing. Returning null from that hook takes the slow path, which fills in the same item's measurement.
- evidence: read
- severity: medium
- size: function
- cause: measurement enrichment only runs on the slow path for supplied items
- confidence: sure

## Destroying a headless host retains its last pointer position
- where: src/container-host/host.ts:312 (ContainerHost.destroy)
- scenario: Drive a canvas layout through setPointer, destroy its host, and reattach it for a new binding before the new pointer moves. The strategy immediately receives the previous binding's hover position. A DOM-driven pointer is cleared by the observer teardown, so the same sequence behaves differently between the two bindings.
- evidence: read
- severity: low
- size: line
- cause: input reset relies on DOM teardown
- confidence: sure

## Reordering a desktop can commit without the placement holds that make it safe
- where: src/container-host/placement.ts:149 (applyPlacements)
- scenario: Activate the desktop depth control with a move-locked window whose implicit cascade slot would shift. A node.reordered listener registers a placement control for that window. The preflight runs before the reorder, but the write sees the new registration and diverts the required hold to its callback. If the owner defers or declines the write, the reorder is already committed and the move-locked window jumps.
- evidence: read
- severity: medium
- fix: src/layout/desktop/dispatch.ts, src/store/move/reorder.ts
- size: design
- cause: atomic reorder emits observable events before committing its holding patches
- confidence: sure

## Raising a desktop window bypasses placement control for implicit positions
- where: src/container-host/strategy-calls.ts:101 (holdRaisedPlacement)
- scenario: Use a desktop with raise on focus and control the placement of an implicitly cascaded pane. Focus a pane whose raise changes the controlled pane's cascade slot. The host writes explicit x/y into the store directly and never calls the placement owner, so the owner cannot accept the change or keep its placement in sync.
- evidence: read
- severity: medium
- size: function
- cause: raise compensation writes placement directly
- confidence: sure

## Landing a pane can select a page the host never displayed
- where: src/container-host/strategy-calls.ts:295 (land)
- scenario: An assigned page host uses includeChild to omit an auxiliary pane on page 5. With stored page 5 and only page 0 represented among rendered children, the host displays page 0. Moving a pane into the container assigns it to page 5 because land counts the excluded pane, then the arriving pane causes the display to jump to page 5.
- evidence: read
- severity: medium
- size: function
- cause: landing ignores the host's child filter
- confidence: sure

## A combined affordance can commit its placement and discard its state update
- where: src/container-host/strategy-calls.ts:255 (dispatchAffordance)
- scenario: A custom strategy returns a placement patch and a matching reduce result for one drag. An application listener locks the container's arrangement when it receives the drag's first node.placementChanged event. The patch lands, then the deferred state write sees the lock and skips the companion update. The gesture leaves only half of the accepted change even though the host committed the patches under a transaction.
- evidence: read
- severity: medium
- fix: src/container-host/placement.ts
- size: design
- cause: placement and state are separated by synchronous placement notifications
- confidence: sure

## A source host's new measurement does not refresh the destination's active preview
- where: src/container-host/inputs.ts:8 (writeNatural)
- scenario: A content-sized pane is being previewed in another container when its text wraps or an image loads. The source host's ResizeObserver updates the natural size and invalidates the source. The destination has already cached its preview using the source measurement and keeps that geometry until another input invalidates it, such as cursor movement.
- evidence: read
- severity: medium
- fix: src/container-host/wire.ts, src/tear.ts
- size: design
- cause: measurement invalidation stops at the measuring host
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

<!-- done: 10 findings, files read: 10 -->
