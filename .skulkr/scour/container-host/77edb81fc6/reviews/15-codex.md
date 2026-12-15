## Hiding a child in another container leaves its cached drop preview visible
- where: src/container-host/wire.ts:120 (wire)
- scenario: Preview a visible pane from another container, read the destination layout, then call hideNode on the source while the preview input stays set. The destination never invalidates for the source's lifecycle change, so it keeps drawing the pane even though recomputing would discard the preview.
- evidence: read
- severity: medium
- fix: src/container-host/wire.ts
- size: line
- cause: lifecycle listener omits the preview source
- confidence: sure

## Ancestor scrolling leaves pointer-driven layout at the old content point
- where: src/container-host/dom.ts:175 (observePointer)
- scenario: Leave the mouse stationary inside a pointer-enabled container, then scroll an ancestor while the mouse stays over the container. Unless that ancestor is the single element separately bound via observeScroll, the observed element receives no scroll event, so its strategy keeps using the old content point until the next pointer move.
- evidence: read
- severity: medium
- fix: src/container-host/dom.ts
- size: function
- cause: scroll listener only watches the observed element
- confidence: sure

## Supplied incoming items lose known content measurements on the fast preview path
- where: src/container-host/compute.ts:94 (compute)
- scenario: In the custom preview strategy used by src/container-host.natural.test.ts, preview an incoming content-sized pane using an explicit insertItem with hints.sizing but no natural field. Even with its source host already reporting a measurement, getDropPreview receives no natural size and must fall back. The same request on the normal strategy path fills in the existing measurement.
- evidence: read
- severity: medium
- fix: src/container-host/compute.ts, src/layout-node-adapter.ts
- size: function
- cause: measured-size enrichment runs only on the normal path for supplied items
- confidence: sure

## Changing the source group can leave obsolete auto-unsplit geometry in a preview
- where: src/container-host/wire.ts:144 (wire)
- scenario: In a root strip, preview moving one child of a two-pane autoUnsplit group onto the root. The preview lifts the group's surviving pane. Register and show a third pane inside the group while the preview input stays set. The preview keeps drawing the lifted survivor even though the group would now survive the drop, because the root's container reference and direct-child order never change.
- evidence: read
- severity: medium
- fix: src/container-host/wire.ts, src/container-host/compute.ts
- size: function
- cause: cache invalidation ignores dependencies of projected source departure
- confidence: sure

## A strategy switch at transaction start still lets the old resize write pane sizes
- where: src/container-host/placement.ts:147 (applyPlacements)
- scenario: Drag a strip seam that proposes sizes for two panes. In a transaction.begin listener for that gesture, switch the parent to grid. With membership and locks unchanged, the old strip proposals still write size into both panes after the switch, so the discarded strategy modifies placement that survives the switch.
- evidence: read
- severity: medium
- fix: src/container-host/placement.ts, src/container-host/strategy-calls.ts
- size: function
- cause: transaction revalidation checks locks but omits strategy identity
- confidence: sure

## Desktop depth can reorder a locked window without applying its required position hold
- where: src/container-host/placement.ts:157 (applyPlacements)
- scenario: Use the desktop depth control to send an implicit, move-locked window backward. In a synchronous node.reordered listener, register placement control for the window and defer the commit. The depth change has already reordered it when the host diverts its required x/y hold, so the locked window jumps to a different cascade position.
- evidence: read
- severity: medium
- fix: src/container-host/placement.ts, src/layout/desktop/dispatch.ts
- size: design
- cause: reorder notifications can change placement ownership before atomic writes
- confidence: sure

## Grid's fast host preview can put an arrival in an occupied pin slot
- where: src/container-host/compute.ts:132 (compute)
- scenario: A headless host previews inserting C at visible index 0 into a three-column grid whose first child A is pinned to slot 0 and whose second child is B. With no explicit insertOrder, the fast path gives the grid C, A, B. Committing moveNode at index 0 routes C around A and produces A, C, B. The canonical host layout path also routes around the pin.
- evidence: read
- severity: medium
- fix: src/container-host/compute.ts, src/layout-node-adapter.ts
- size: function
- cause: fast path adjusts incoming pin metadata without routing the insertion
- confidence: sure

## A click raise writes position directly into a controlled desktop pane
- where: src/container-host/strategy-calls.ts:101 (holdRaisedPlacement)
- scenario: Use a desktop with raise set to click and two cascaded panels, one supplying placement and onPlacementChange without explicit coordinates. Click the back panel. Holding the cascade positions writes x and y into controlled placement without notifying its owner. A later controlled placement render can remove those coordinates and make the raised pane jump.
- evidence: read
- severity: medium
- fix: src/container-host/strategy-calls.ts, src/container-host/placement.ts
- size: design
- cause: cascade holds bypass placement ownership
- confidence: sure

## Destroying and reattaching a headless host reuses its stale pointer
- where: src/container-host/host.ts:312 (ContainerHost.destroy)
- scenario: Feed a pointer-driven headless layout with setPointer, destroy the host, then reattach it before another pointer sample. The next strategy run receives the previous surface's pointer. A DOM-bound host clears the same transient input through its observer's teardown.
- evidence: read
- severity: low
- fix: src/container-host/host.ts
- size: line
- cause: pointer reset is tied to DOM teardown
- confidence: sure

## Landing a child seeds strategy state with panes this host excludes
- where: src/container-host/strategy-calls.ts:303 (land)
- scenario: A headless host uses includeChild to show one lane of children and a strategy whose initialState and land hook derive capacity from the visible items. Moving in a pane makes land seed state from all existing visible children, including other lanes, and persist that result. The same host's layout and command paths seed from the filtered lane.
- evidence: read
- severity: low
- fix: src/container-host/strategy-calls.ts
- size: function
- cause: arrival projection bypasses the host child filter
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
