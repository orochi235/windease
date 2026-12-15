## Hiding an incoming drag source leaves its cached preview visible
- where: src/container-host/wire.ts:116 (wire)
- scenario: Cache a destination preview for a visible pane from a different parent, then call hideNode for that pane while the preview input remains set. The lifecycle handler ignores the pane because it is external, so the destination keeps showing the insertion. compute would suppress the preview if called again.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: lifecycle listener omits incoming preview sources
- confidence: sure

## Ancestor scrolling leaves pointer-driven layout centered on stale coordinates
- where: src/container-host/dom.ts:149 (observePointer)
- scenario: Hover a pointer-driven layout inside an independently scrolling ancestor, then wheel-scroll that ancestor with the cursor stationary and still over the layout. Scroll events do not bubble to the layout element, and its class and style are unchanged. The strategy keeps the old content point even though the layout element moved under the pointer. observeScroll only helps for the one element explicitly tracked by this host.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: scroll subscription excludes ancestor geometry changes
- confidence: sure

## A headless pointer survives host teardown and reattachment
- where: src/container-host/host.ts:312 (destroy)
- scenario: Set a pointer on a headless host using a pointer-responsive Warp strategy, destroy the host, and attach the same host to a new binding. The first layout remains distorted around the previous binding's pointer even though the new binding has not reported one. Only the DOM pointer teardown currently clears this input.
- evidence: read
- severity: low
- fix:
- size: line
- cause: pointer cleanup is owned only by the DOM binding
- confidence: sure

## Fast preview drops a source measurement when the caller supplies an item without natural size
- where: src/container-host/compute.ts:141 (compute)
- scenario: Measure an incoming content-sized pane in its source host and pass a preview insertItem with its id and sizing hints, omitting the optional natural field. A destination with a getDropPreview hook receives the item without the available measurement. If the hook delegates by returning null, runStrategyForContainer fills in that same measurement from the source host. The same preview can therefore reserve different space depending on the path.
- evidence: read
- severity: medium
- fix: src/layout-node-adapter.ts
- size: function
- cause: natural size enrichment occurs only on the fallback path
- confidence: sure

## Installing a placement owner during an atomic desktop reorder lets half the operation commit
- where: src/container-host/placement.ts:158 (applyPlacements)
- scenario: Use a desktop z-order control to reorder implicit cascade windows and register placement control for one affected window from a synchronous node.reordered listener. The atomic operation checks for controls before setChildOrder, then write discovers the new control and queues a callback. If the new owner defers or declines the write, the order has already changed and that window loses its old cascade position.
- evidence: read
- severity: medium
- fix: src/layout/desktop/dispatch.ts
- size: design
- cause: atomic write can divert to an owner after the order mutation
- confidence: sure

## Grid's fast insertion preview displaces a pane from its pinned slot
- where: src/container-host/compute.ts:131 (compute)
- scenario: In a two-column grid with its only pane pinned at index 0, call setPreview for an unpinned arrival with insertIndex 0 and no insertOrder. The fast path passes index 0 directly and grid splices the arrival before the pinned pane. The canonical projection and the committed move route the arrival after the pin. The preview shows the occupied pane jumping to the second cell before it snaps back on drop.
- evidence: read
- severity: medium
- fix: src/layout-node-adapter.ts
- size: function
- cause: fast preview forwards the requested seam without settling the held slots
- confidence: sure

## A change to a child's activity can leave a filtered layout stale
- where: src/container-host/wire.ts:101 (wire)
- scenario: Create a headless host with includeChild checking a child's activity, for example filtering panes by an application activity flag, and read layout. Change that flag through store.patchActivity in an unthrottled store. This emits node.activityChanged and replaces only the child record. The host neither listens for the event nor compares child snapshots in its subscription, so the pane stays in its old inclusion state even after subscriber delivery.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: cache invalidation omits activity changes used by the child predicate
- confidence: sure

## Drag-dependent collapse changes can leave an incoming preview at the wrong extent
- where: src/container-host/inputs.ts:102 (collapseKey)
- scenario: Preview an incoming empty group in a strip with collapse({to: 0, dragTo: 40}) and no empty incumbent groups, then update setDrag so accepts changes for the incoming group while the preview request stays fixed. The key checks only current children of the destination, so it is unchanged and the incoming preview retains its old extent. A fresh compute would build the incoming item with the new collapse answer.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: collapse invalidation omits the incoming layout item
- confidence: sure

## An already detached host can still write desktop placement during a raise
- where: src/container-host/strategy-calls.ts:26 (holdRaisedPlacement)
- scenario: Register a node.reordered listener before attaching a desktop host, and have that listener destroy the host when a window is raised. The emitter already copied the listener list, so the host's callback still runs. With implicit cascade windows and a viewport, it writes explicit x/y or strategy state after destroy. Other structural hooks, such as depart, guard this same teardown sequence.
- evidence: read
- severity: medium
- fix: src/container-host/wire.ts
- size: line
- cause: raise hook has no detached-host guard
- confidence: sure

## A strategy change at transaction begin can commit a seam patch from the outgoing strategy
- where: src/container-host/placement.ts:147 (applyPlacements)
- scenario: Dispatch a neighbor resize on a strip, and have a synchronous transaction.begin listener switch the parent to grid, for example when a responsive workspace switches modes. Both strip patches were already calculated. The transaction checks membership and locks, so it writes the outgoing strip's sizes under the new grid configuration. Switching back to strip then shows the stale resize.
- evidence: read
- severity: medium
- fix: src/container-host/strategy-calls.ts
- size: function
- cause: transaction revalidates arrangement locks but not the strategy installation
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
