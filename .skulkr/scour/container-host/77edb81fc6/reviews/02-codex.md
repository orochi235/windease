## Destroying a detached host leaves its DOM bindings active
- where: src/container-host/host.ts:267 (ContainerHost.destroy)
- scenario: Construct a host with `{ detached: true }`, call `observeScroll(el)` or `observe(el)`, then call `destroy()` before attaching. The binding installs a listener or observer, but destruction returns immediately because the host was initialized as detached. The element continues to drive the discarded host instead of being released.
- evidence: read
- severity: medium
- size: function
- cause: one flag represents both subscription state and teardown state
- confidence: sure

## Preview caching ignores changed incoming item data
- where: src/container-host/inputs.ts:60 (setPreview)
- scenario: Set an insert preview with an explicit incoming item whose grid span is one column. At the same cursor and insertion index, update that item's supplied span to two columns. The host keeps the old preview object and never relays the two-column span to the strategy.
- evidence: read
- severity: medium
- size: function
- cause: preview equality omits insertItem
- confidence: sure

## The fast drop preview loses the explicit reorder flag
- where: src/container-host/compute.ts:139 (compute)
- scenario: Request a grid preview with `reorder: true` while the visible items omit the source, such as when its lifecycle is hidden during a reorder. In a capped grid where adding the source exceeds capacity, the fast path rejects the preview because it infers a new insertion from the visible list. Calling the grid's preview hook with the supplied flag accepts it.
- evidence: read
- severity: medium
- size: line
- cause: incomplete argument forwarding
- confidence: sure

## Successful split previews can report that they are inactive
- where: src/container-host/compute.ts:179 (compute)
- scenario: Preview splitting an ordinary window in a plain desktop container. The host successfully replaces its rect with both split panes, but desktop supplies no preview flag for the parent result. The host returns `isPreview: false`, so React omits preview styling and fails to identify the source as a preview child.
- evidence: read
- severity: medium
- size: line
- cause: split success still depends on the parent strategy's preview flag
- confidence: sure

## One forbidden pin proposal can leave earlier panes resized
- where: src/container-host/placement.ts:75 (applyPlacements)
- scenario: A custom seam strategy proposes a size for its first pane and includes a `pinned` key in the second pane's patch, for example by copying its existing placement bag along with a new size. Both pass host preflight. The first write succeeds and the second throws the store's reserved-key error, leaving half the seam update committed. If the second pane is controlled, the host instead forwards the forbidden pin patch as if it were valid.
- evidence: read
- severity: medium
- size: function
- cause: placement preflight omits the reserved-key guard
- confidence: sure

## The teardown for an older placement control removes a newer registration
- where: src/container-host/placement.ts:46 (registerPlacementControl)
- scenario: Bind a pane to a stable placement callback, replace the binding by registering the same callback again, and then clean up the old binding. Its teardown deletes the live registration because both registrations have the same callback. The next seam drag writes straight to the store instead of calling the active owner.
- evidence: read
- severity: medium
- size: function
- cause: callback identity used as registration identity
- confidence: sure

## A command can persist state from the strategy that was just replaced
- where: src/container-host/strategy-calls.ts:73 (command)
- scenario: In a throttled store, switch a container with a published two-page configuration to a strip, then issue `host.command({ type: 'next' })` before the new container record is published. Layout already resolves the truth strategy, but command resolves the old page strategy and writes page state into the new strip container, which has no such command.
- evidence: read
- severity: medium
- size: line
- cause: command chooses the hook from published state and writes to truth
- confidence: sure

## Cell hit testing can use the grid that layout already replaced
- where: src/container-host/strategy-calls.ts:18 (cellAt)
- scenario: In a throttled store, change a two-column grid to four columns and read the host before publication. Layout uses the new tracks immediately, but `cellAt` still resolves the published two-column config and can report a different cell for the exact same point.
- evidence: read
- severity: medium
- size: line
- cause: cellAt and compute resolve container configuration from different views
- confidence: sure

## First-time setup notifies layout subscribers before any snapshot was read
- where: src/container-host/state.ts:88 (invalidate)
- scenario: Subscribe to a newly attached host, then supply its first viewport before calling `layout()`. The callback fires even though the public subscription contract says it reports only a transition away from an already-read layout. The same happens when the first invalidation comes from a store event.
- evidence: read
- severity: low
- size: line
- cause: invalidation notifies with an empty cache
- confidence: sure

## A persisted null strategy state is replaced by the initial state
- where: src/container-host/state.ts:119 (currentState)
- scenario: A custom strategy uses an object as its initial state and returns `null` from a reset command to clear a selection. The store writes the JSON-safe null, but the next layout and command both receive the initial object again. Only an absent state should trigger initialization.
- evidence: read
- severity: medium
- size: function
- cause: nullish fallback treats a stored value as absence
- confidence: sure

## A stationary drop preview ignores changes to an external source
- where: src/container-host/wire.ts:74 (wire)
- scenario: Preview a pane from another container in a grid, then change the source's span through `store.patchPlacement` without moving the pointer. Computing the preview reads the source's placement, but the target host only invalidates for itself and its children, so it keeps drawing the old span until another input changes.
- evidence: read
- severity: medium
- size: function
- cause: the invalidation scope omits the preview source
- confidence: sure

## Collapse geometry can go stale during a drag whose acceptance changes
- where: src/container-host/inputs.ts:90 (setDrag)
- scenario: Use `collapse({ to: 0, dragTo: 120 })` and a drop target's `acceptPolicy` that initially rejects a drag. During that same drag, let the target start accepting via a UI toggle read by the policy. `drag.accepts` now answers true, but the host receives the same drag object and never checks whether its collapse answer changed. The drop target remains drawn at zero width until unrelated invalidation.
- evidence: read
- severity: medium
- size: function
- cause: stable drag object contains a live acceptance callback
- confidence: sure

## Flow containers still answer grid cell drop queries
- where: src/container-host/strategy-calls.ts:18 (cellAt)
- scenario: Render a store-driven container with grid strategy and `drop.cell` enabled, then switch its hints to `render: 'flow'` while keeping the same viewport and config. The host publishes no grid geometry and React positions the children in flow. The drop target still calls the host's grid hit test and can commit a cell at a position unrelated to the displayed children.
- evidence: read
- severity: medium
- size: line
- cause: cell queries skip the flow-mode check
- confidence: sure

## Empty layouts share publicly writable result collections
- where: src/container-host/compute.ts:27 (EMPTY)
- scenario: A headless binding adds a local placeholder to the mutable `placements` map returned by an unmeasured host. A separate unmeasured host then reports that placement despite never measuring or laying out the placeholder. The same cross-host contamination is possible through the mutable `affordances` and `unplaced` arrays.
- evidence: read
- severity: low
- size: function
- cause: a shallow copy shares the empty result collections
- confidence: sure

## A throttled arrival can bypass a wrapped strategy's landing hook
- where: src/container-host/strategy-calls.ts:99 (land)
- scenario: With store throttling enabled, move a visible icon into a desktop whose inner strategy is an assigned page view, from a parent where the icon had a different page. The move reaches the landing hook before the destination's published child order contains the icon. Desktop filters the arrival by the icons in the supplied items and drops the arrival entirely. When the move publishes, the icon retains its old page and may be missing from the current page.
- evidence: read
- severity: medium
- size: function
- cause: the synchronous landing hook projects its items from the lagged tree
- confidence: sure

## A refused resize proposal can still advance strategy state
- where: src/container-host/strategy-calls.ts:64 (dispatchAffordance)
- scenario: A custom seam leaves the optional `affects` field unset but proposes a size write for a locked child and adjusts its ratio in `reduce`. Placement preflight refuses the proposal, but dispatch still persists the new ratio. A single gesture can therefore change layout despite the resize refusal.
- evidence: read
- severity: medium
- fix: src/container-host/placement.ts
- size: function
- cause: placement refusal has no result for dispatch to check
- confidence: sure

## Direct controlled placement writes bypass the store's resize guard
- where: src/container-host/placement.ts:58 (writePlacement)
- scenario: A headless binding uses the documented `host.writePlacement` method to resize a pane with `lock.resize`. With no placement control the store rejects it. Register a control and the identical call delivers the forbidden resize to the owner, which can commit it through declarative reconciliation.
- evidence: read
- severity: medium
- size: function
- cause: validation runs only on the uncontrolled path
- confidence: sure

## Detached hosts return a stale snapshot after their input changes
- where: src/container-host/state.ts:89 (invalidate)
- scenario: Construct a detached host for an existing container and read its layout before measuring it. Report a viewport and read again before attaching. The host continues returning the cached empty snapshot and null viewport because detached hosts discard invalidations, even though `layout()` and `setViewport()` both work on that host.
- evidence: read
- severity: medium
- size: function
- cause: disabling notifications also disables cache invalidation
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

<!-- done: 18 findings, files read: 10 -->
