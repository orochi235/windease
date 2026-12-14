## Destroying a detached host leaves its DOM bindings live
- where: src/container-host/host.ts:269 (destroy)
- scenario: Construct a detached host, call observeScroll or observeNatural to prepare its bindings, then dispose it without attaching → destroy returns before removing the listener or observer, so the element can continue updating and retaining the host after disposal. Destroy should release bindings acquired before attach too.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: detached and destroyed share the same flag
- confidence: sure

## Destroy clears measurements but can keep serving geometry computed from them
- where: src/container-host/host.ts:273 (destroy)
- scenario: Measure a content-sized strip pane, read its layout, and destroy the host with no active scroll or pointer binding → the natural extent is cleared but layout() on the detached host still returns the clean cached result with the old extent. A layout read should reflect the measurements remaining after cleanup.
- evidence: read
- severity: low
- fix:
- size: line
- cause: measurement cleanup bypasses cache invalidation
- confidence: sure

## Split preview mutates the parent strategy's placement map
- where: src/container-host/compute.ts:92 (applySplitPreview)
- scenario: A custom parent strategy memoizes the placements for its visible child IDs and viewport. Preview an external source splitting a placed child, then clear the preview → the host has overwritten the onto child's slot and added the source to the strategy's memoized map, so the normal layout can still show the two preview halves. The host should apply the projection to its own map.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: preview writes into strategy-owned output
- confidence: sure

## Undo can permanently detach measurements and placement controls from mounted panes
- where: src/container-host/wire.ts:68 (wire)
- scenario: Keep a content-sized, placement-controlled Panel mounted while history restores a snapshot containing the same panel ID and parent. In-place deserialize unregisters the old node before rebuilding it, so the host unobserves the live element and deletes the control. The React registrations depend on the same element, ID, host and enabled flags, and do not reinstall just because the store record was replaced. The pane falls back to an unmeasured size and subsequent gestures write directly to the store.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: synchronous unregister cleanup treats snapshot replacement as unmount
- confidence: sure

## A same-tick round trip drops a child's placement control
- where: src/container-host/wire.ts:107 (wire)
- scenario: Move a controlled child to another parent and back in one synchronous update before the binding can remount. The original host keeps the measurement on this path but immediately drops its placement control. The still-mounted owner's teardown remains registered at the binding, yet the next seam gesture writes directly to the store instead of calling the owner.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: move cleanup drops control before the move sequence settles
- confidence: sure

## A synchronous lock change can leave half a seam resize committed
- where: src/container-host/placement.ts:113 (applyPlacements)
- scenario: Drag a two-pane strip seam while an app's node.placementChanged listener locks the second pane when the first pane reaches its new size. Both proposals pass preflight, the first patch emits that event synchronously, then the second patch throws LockedError. The transaction leaves the first pane resized, so the seam update is only partly applied.
- evidence: read
- severity: medium
- fix: src/store/patches.ts
- size: design
- cause: per-child events expose a partially committed batch
- confidence: sure

## A rejected resize proposal can still be published to a controlled owner
- where: src/container-host/placement.ts:119 (applyPlacements)
- scenario: Resize one uncontrolled and one controlled pane. A node.placementChanged listener locks or moves the controlled pane when the uncontrolled patch is written. Its queued notice still calls the captured owner with the proposal, even when a direct placement write would now be refused or would fall outside this host.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: queued notices outlive the validation and registration they depend on
- confidence: sure

## A move batch is delivered to the landing hook as unrelated single arrivals
- where: src/container-host/wire.ts:131 (wire)
- scenario: Use store.moveNodes to send a group of panes into a strategy whose land hook arranges all arriving panes together, such as allocating one shared row for the incoming selection. The first invocation receives a one-element ids array and omits the other moving panes from items, then later invocations still have one-element ids and treat earlier arrivals as residents. The hook cannot observe the batch that actually arrived.
- evidence: read
- severity: medium
- fix: src/container-host/strategy-calls.ts
- size: design
- cause: transit completion is dispatched per child
- confidence: sure

## An affordance can store the old strategy's state after a strategy switch
- where: src/container-host/strategy-calls.ts:69 (dispatchAffordance)
- scenario: A custom strategy returns a placement patch and reduces its own state for the same affordance. The app switches the parent to another strategy in a synchronous node.placementChanged handler. setStrategy clears the old state, but the affordance then runs the captured reducer and stores its result on the newly configured container, seeding the new strategy with the outgoing strategy's state.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: reducer commit retains a stale strategy across synchronous placement writes
- confidence: sure

## Flow mode still runs strategy commands and structural hooks
- where: src/container-host/strategy-calls.ts:76 (command)
- scenario: Switch a measured assigned-page container to CSS flow while keeping its strategy ID. A keyboard shortcut can still call command to change its saved page, and moving a pane into that flow container can still call land to overwrite the pane's placement.page. Flow is documented to give CSS ownership and run no strategy, and this host already suppresses layout, cellAt and affordance dispatch in that mode.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: command and structural hooks bypass the flow-mode guard
- confidence: sure

## Split preview separates the halves of a scrolled sticky slot
- where: src/container-host/compute.ts:175 (compute)
- scenario: Scroll a strip with a leading sticky pane, then hover a split on that pane. The split inserts the source half into placements but returns the original sticky map, which only identifies the onto-child. The onto half follows the sticky offset while the source half remains at the unscrolled slot, so the preview no longer shows the halves together where the eventual sticky group will appear.
- evidence: read
- severity: medium
- fix: src/react/dnd/useDropPreview.ts
- size: function
- cause: split projection updates geometry without projecting the slot's sticky behavior
- confidence: sure

## A drop preview can reuse a stale resize lock for its incoming pane
- where: src/container-host/wire.ts:139 (wire)
- scenario: Preview an external pane with a strategy that uses LayoutItem.lock.resize to decide how to allocate room or which preview handles to return, then toggle that pane's resize lock while the pointer is still. The lock event only invalidates the source's own host, leaving the destination's cached preview with the old lock and affordances until another input changes.
- evidence: read
- severity: low
- fix:
- size: line
- cause: lock invalidation omits the preview source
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

<!-- done: 12 findings, files read: 10 -->
