## Hiding the source in another container leaves its drop preview on screen
- where: src/container-host/wire.ts:116 (wire)
- scenario: Cache a target layout previewing a visible child from another parent, then call hideNode on that child while leaving the preview input set. The target's lifecycle listener ignores the external source, and the store notification sees no changed target container. The cached preview still renders the hidden source even though compute explicitly rejects it on a fresh run.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: lifecycle invalidation omits the preview source
- confidence: sure

## Arrival hooks count children the host excludes from layout
- where: src/container-host/strategy-calls.ts:303 (land)
- scenario: Attach a host with includeChild filtering a target's ordinary panels to a subset, and move a panel in. A custom land hook that uses items.length to assign an arrival slot sees even the excluded incumbents and writes the wrong slot. Layout, commands and gesture dispatch all apply the host's predicate to their item inputs.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: arrival builds an independent unfiltered projection
- confidence: sure

## Changing a view directly measures the DOM from the core host
- where: src/container-host/host.ts:173 (setView)
- scenario: Bind observePointer, move over the layout box, then call setView as a binding applies a zoom. The core setter immediately calls the adapter's readPointer callback, which calls getBoundingClientRect and transform measurement. This puts a synchronous DOM read on the core input path, including when it still measures the old transform before the binding has applied the new view.
- evidence: read
- severity: medium
- fix: src/container-host/inputs.ts, src/container-host/dom.ts
- size: function
- cause: view input invokes the DOM measurement callback
- confidence: sure

## A desktop depth change can commit before its required placement holds become controlled
- where: src/container-host/placement.ts:177 (applyPlacements)
- scenario: Use desktop depth controls with a move-locked window at an implicit cascade position. In a synchronous node.reordered listener, register a placement control for that window whose callback defers the update. The preflight passed before setChildOrder emitted the event. The subsequent write diverts the required hold to the new control, so the order commits and the move-locked window visibly shifts. The operation requires all holds to commit with the order.
- evidence: read
- severity: medium
- fix: src/layout/desktop/dispatch.ts
- size: design
- cause: reorder publishes between atomic preflight and holding writes
- confidence: sure

## Focus raises write controlled desktop placements directly to the store
- where: src/container-host/strategy-calls.ts:101 (holdRaisedPlacement)
- scenario: Put two implicit-position desktop windows in a container with raise set to focus, register placement controls, then focus the back window. The reorder preservation path writes x and y directly with patchPlacement and the controls receive nothing. An owner that reapplies its declared placement can clear those coordinates and make the windows jump despite the preservation step.
- evidence: read
- severity: medium
- fix: src/container-host/placement.ts
- size: design
- cause: raise preservation bypasses placement ownership
- confidence: sure

## A filter based on child activity leaves a cached layout stale
- where: src/container-host/wire.ts:104 (wire)
- scenario: Construct a host with includeChild excluding children whose activity.busy is true. Cache its layout and call store.patchActivity on a visible child to mark it busy. The parent container reference stays unchanged, and the unthrottled host has no child-activity invalidation. Layout keeps the excluded child until another input changes.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: child activity missing from filter invalidation
- confidence: sure

## Fast drop previews omit the known natural size for an explicit incoming item
- where: src/container-host/compute.ts:106 (compute)
- scenario: Measure an incoming content-sized child on its source host, then request a preview with insertItem containing its content sizing hint but no natural field. A destination fast preview hook gets the supplied item unchanged and may size it at the fallback. The ordinary path fills natural from the source measurement even for an explicit item, so disabling the fast hook changes the preview's extent.
- evidence: read
- severity: medium
- fix: src/layout-node-adapter.ts
- size: function
- cause: natural size enrichment lives only in the fallback path
- confidence: sure

## A stationary pointer keeps old layout coordinates when an ancestor scrolls or transforms
- where: src/container-host/dom.ts:155 (observePointer)
- scenario: Move over a nested pointer-driven container, then zoom a parent or scroll an outer wrapper while holding the pointer still over the child. The measured point depends on the composed transform and on the child's screen position, but the pointer observer listens for scroll and mutations only on the bound element, plus the host's own separately registered scroller. A parent-only change keeps the child's pointer-driven geometry at the old layout point.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: coordinate changes outside the observed element do not trigger a read
- confidence: sure

## Source measurements change without refreshing a destination's retained preview
- where: src/container-host/inputs.ts:8 (writeNatural)
- scenario: A destination strip previews a content-sized pane whose measurement comes from its source host. While hovering at a fixed cursor position, the pane loads content and its source measurement increases from 84 to 140 pixels. Only the source host is invalidated. The destination keeps the 84-pixel preview until its own inputs change, even though a new computation would read 140.
- evidence: read
- severity: medium
- fix: src/container-host/wire.ts, src/tear.ts
- size: design
- cause: cross-host measurement reads lack cross-host invalidation
- confidence: sure

## A headless host revives its old pointer after teardown
- where: src/container-host/host.ts:312 (destroy)
- scenario: A canvas binding reports a hover through setPointer, then destroys and later reattaches the same host while the pointer is outside the canvas. No DOM pointer teardown exists to clear the point. The first layout after attach still applies the old hover, and the strategy keeps seeing it until another setPointer call.
- evidence: read
- severity: low
- fix:
- size: line
- cause: pointer reset depends on DOM observer teardown
- confidence: sure

## A gesture can write the old strategy's placements after a strategy swap
- where: src/container-host/placement.ts:147 (applyPlacements)
- scenario: Dispatch a strip seam drag that proposes writes to two panes. During the gesture's transaction.begin event, switch the parent to desktop. The transaction preflight checks the arrange and resize locks but never rechecks the strategy. Strip's previously computed size proposals then become desktop window sizes. The state-write closure already checks for a strategy change, but that check does not cover placement writes.
- evidence: read
- severity: medium
- fix: src/container-host/strategy-calls.ts
- size: function
- cause: commit preflight omits the strategy identity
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

<!-- done: 11 findings, files read: 10 -->
