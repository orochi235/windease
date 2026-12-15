## A hidden incoming child can remain in the cached drop preview
- where: src/container-host/wire.ts:116 (wire)
- scenario: A headless binding previews a visible child from another container, reads the preview, then hides the source without clearing the preview input. The target's lifecycle listener ignores the source because it belongs to another container. The target keeps returning a preview with the hidden child even though a fresh compute discards it.
- evidence: read
- severity: medium
- fix: src/container-host/wire.ts
- size: line
- cause: lifecycle invalidation omits the preview source
- confidence: sure

## An ancestor transform leaves a stationary pointer in stale layout coordinates
- where: src/container-host/dom.ts:166 (observePointer)
- scenario: Put a pointer-driven layout inside a container whose view can zoom. Park the pointer over the nested layout and change the ancestor's CSS transform without resizing the nested box. The nested host observes only its own style and class and keeps reporting coordinates from before the zoom until the pointer moves.
- evidence: read
- severity: medium
- fix: src/container-host/dom.ts
- size: design
- cause: pointer geometry invalidation is scoped to the measured element
- confidence: sure

## A headless pointer survives host destruction and reattachment
- where: src/container-host/host.ts:312 (destroy)
- scenario: A canvas binding sets a pointer, destroys the host while the pointer is over it, then reattaches it while the pointer is elsewhere. The first new layout still receives the old pointer and can render hover-dependent geometry. The DOM path clears the same input through its teardown.
- evidence: read
- severity: low
- fix: src/container-host/host.ts
- size: line
- cause: teardown clears pointer state only through the DOM observer
- confidence: sure

## A drop preview retains the source pane's old natural size
- where: src/container-host/inputs.ts:21 (writeNatural)
- scenario: Two attached hosts share a store. A headless binding previews a content-sized pane from the first host in the second and reads that preview. Text wraps or loads in the source pane and the first host reports a new natural size. A fresh destination layout would pick up the measurement through the source host, but the cached preview stays at the old size while the pointer is stationary.
- evidence: read
- severity: medium
- fix: src/container-host/inputs.ts, src/container-host/wire.ts, src/tear.ts
- size: design
- cause: cross-host measurement reads have no invalidation path
- confidence: sure

## A child filter based on activity keeps stale placements
- where: src/container-host/wire.ts:101 (wire)
- scenario: A headless host supplies `includeChild: node => node.activity?.muted !== true`. After the host caches its layout, the application calls `store.patchActivity(id, { muted: true })` on a visible child. The parent container reference stays the same, and the host ignores the activity event, so the pane remains placed in an unthrottled store. Affordance dispatch already projects the new set of children.
- evidence: read
- severity: medium
- fix: src/container-host/wire.ts
- size: function
- cause: cache watches a narrower set of child fields than the filter can read
- confidence: sure

## Landing can assign a pane to a page the host does not show
- where: src/container-host/strategy-calls.ts:304 (land)
- scenario: An assigned pager has a rendered child on page 0 and an excluded child on page 3. Its persisted page is 3, such as after restoring a saved state. Layout omits the excluded child and clamps the display to page 0. Move a new included child into the pager. Landing counts the excluded page and assigns the arrival to page 3, switching the display away from page 0.
- evidence: read
- severity: medium
- fix: src/container-host/strategy-calls.ts
- size: function
- cause: landing and layout use different resident sets
- confidence: sure

## A desktop focus raise writes placement behind the controlled owner's back
- where: src/container-host/strategy-calls.ts:101 (holdRaisedPlacement)
- scenario: Two desktop panes start at implicit cascade positions. A panel supplies `onPlacementChange` and the desktop uses `raise: 'focus'`. Focusing the back pane changes paint order and the host directly persists cascade coordinates for the controlled pane without consulting its owner. The controlled placement and store placement now disagree.
- evidence: read
- severity: medium
- fix: src/container-host/strategy-calls.ts, src/container-host/placement.ts
- size: design
- cause: raise preservation bypasses placement ownership
- confidence: sure

## A depth reorder can proceed after a required placement becomes controlled
- where: src/container-host/placement.ts:158 (applyPlacements)
- scenario: Click the desktop depth control on a front window whose implicit cascade coordinates need a holding write. The front window is move-locked. A synchronous `node.reordered` listener installs a placement control for that window. The depth operation has already committed the new order when the host notices the control and diverts the holding write. If the owner defers or declines the proposal, the window jumps to its new cascade slot while the move lock is still set.
- evidence: read
- severity: medium
- fix: src/layout/desktop/dispatch.ts, src/container-host/placement.ts
- size: design
- cause: reorder observers run between validation and the required holding writes
- confidence: sure

## The fast grid preview can place an arrival in a held pin slot
- where: src/container-host/compute.ts:130 (compute)
- scenario: A headless caller uses a two-column grid with one child pinned at index 0. It previews a visible child from another container with `insertIndex: 0` and no `insertOrder`. The fast path passes the requested seam straight to the grid, which draws the arrival first. Committing the same requested index through `moveNode` keeps the pinned child first and inserts the arrival second.
- evidence: read
- severity: medium
- fix: src/container-host/compute.ts, src/layout-node-adapter.ts
- size: function
- cause: fast preview forwards the requested seam without routing around incumbent pins
- confidence: sure

## A pending affordance can write placement after its strategy is replaced
- where: src/container-host/placement.ts:149 (applyPlacements)
- scenario: Drag a strip seam that proposes sizes for two uncontrolled panes. An application listener on `transaction.begin` switches the container to grid. The host checks locks and membership again but applies both strip sizes after the switch, even though the original strategy and affordance are gone. Switching back to strip later exposes the stale fixed sizes.
- evidence: read
- severity: medium
- fix: src/container-host/placement.ts, src/container-host/strategy-calls.ts
- size: function
- cause: the commit guard omits the strategy that produced the proposals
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
