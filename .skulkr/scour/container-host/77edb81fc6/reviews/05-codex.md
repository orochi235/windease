## A throttled strategy swap can lay out the new strategy before publication
- where: src/container-host/compute.ts:111 (compute)
- scenario: Give the store a publish delay, render a grid, then call setStrategy to switch it to strip. The synchronous strategy-change event invalidates the host. A layout read before publication selects the strip and its state/config from truth while the render-facing store still publishes a grid. The host can likewise compute a new parent configuration against the old published child list during a throttled structural change.
- evidence: read
- severity: medium
- fix: src/container-host/state.ts, src/layout-node-adapter.ts
- size: design
- cause: parent and child inputs come from different store projections
- confidence: sure

## Split previews rewrite placement maps owned by earlier snapshots
- where: src/container-host/compute.ts:92 (applySplitPreview)
- scenario: A custom parent strategy memoizes its result for an unchanged item list and viewport. Read the ordinary layout, then preview a split using a source from another parent. The parent item list is unchanged, so the strategy can return the same map. The split overwrites the target rect and adds the incoming child to that map, mutating the earlier snapshot and leaving those entries in the memoized result after the preview clears.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: split overlay mutates a strategy-owned result
- confidence: sure

## Destroy skips observers installed on a detached host
- where: src/container-host/host.ts:269 (ContainerHost.destroy)
- scenario: Construct a detached host, call observeScroll or observe to bind the view, then cancel the mount by calling destroy before attach. The detached flag makes destroy return before removing the listener or disconnecting the observer. The same happens to bindings installed between destroy and attach during reuse.
- evidence: read
- severity: medium
- fix: src/container-host/dom.ts
- size: function
- cause: detached subscription state doubles as a teardown guard
- confidence: sure

## Destroy leaves a cached content-sized layout readable after clearing its measurements
- where: src/container-host/host.ts:273 (ContainerHost.destroy)
- scenario: Report a natural size for a content-sized strip pane, read layout, then destroy while scroll and pointer inputs are at their defaults. Destroy clears the measurement map without dirtying the snapshot, so a layout read on the detached host still returns the measured rect. A detached read after clearing measurements should use the pane's fallback size.
- evidence: read
- severity: low
- fix:
- size: line
- cause: measurement teardown bypasses layout invalidation
- confidence: sure

## Moving a controlled pane out and back silently disables its control
- where: src/container-host/wire.ts:107 (wire)
- scenario: Register a placement control for a strip pane, then move it to another container and back in the same synchronous task. Its measured element and React placement-control effect can both stay mounted. The first move deletes the control immediately, and the return does not restore it, so the next seam drag writes directly to the store and skips the owner's callback.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: control eviction happens before a round trip can settle
- confidence: sure

## Promoting a node to a container leaves an attached host stale until publication
- where: src/container-host/wire.ts:58 (wire)
- scenario: In an unthrottled store, construct a measured host for an existing pane and read its empty layout. Call ensureContainer to give it a registered strategy, then read the layout again in the same task. The host misses container.added and returns its cached result. The strategy should be available on the first read after promotion, as it is after a strategy swap.
- evidence: read
- severity: low
- fix:
- size: line
- cause: missing synchronous container.added subscription
- confidence: sure

## Flow mode still runs strategy commands and landing hooks
- where: src/container-host/strategy-calls.ts:76 (command), src/container-host/strategy-calls.ts:97 (land)
- scenario: Switch a measured assigned-page container to hints.render = 'flow' while retaining its strategy for a later switch back. A next command still runs the page strategy and changes its state. Moving a child into the flow container also lets the page landing hook overwrite the child's page, even though flow renders all children in order and needs no strategy.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: flow guard is missing from command and landing paths
- confidence: sure

## Placement writes can survive a reducer that rejects the gesture
- where: src/container-host/strategy-calls.ts:69 (dispatchAffordance)
- scenario: A custom resize strategy proposes widths through dispatchAffordance and validates the decoded event payload in reduce. If a renderer dispatches an unsupported payload through the public LayoutEvent API and reduce throws, the uncontrolled widths have already been written. The rejected event leaves resized panes and unchanged strategy state.
- evidence: read
- severity: medium
- fix: src/container-host/placement.ts
- size: function
- cause: reducer runs after committing placement proposals
- confidence: sure

## A synchronous store listener can leave a multi-pane resize half applied
- where: src/container-host/placement.ts:111 (applyPlacements)
- scenario: Drag the seam between two uncontrolled panes in neighbor mode. A node.placementChanged listener reacts to the first changed pane by locking its neighbor's resize axis, for example when the first pane crosses an application threshold. Both patches passed preflight, but the second patch now throws LockedError inside the transaction. The first resize remains committed.
- evidence: read
- severity: medium
- fix: src/store/patches.ts
- size: design
- cause: per-pane writes emit synchronous events between validation and commit
- confidence: sure

## Split previews allocate the outer slot using the old pane's size hints
- where: src/container-host/compute.ts:173 (compute)
- scenario: In a filled strip, give the target pane a maxSize on the main axis and drag a pane from another container onto its edge. The preview first lays out the target with its cap and divides that capped slot. On drop, splitInto creates a group with the target's placement but without its hints. The group can now grow beyond the previewed slot and shrink siblings. The original cap belongs to the inner pane.
- evidence: read
- severity: medium
- fix: src/layout-node-adapter.ts
- size: design
- cause: outer preview lays out the target pane in place of the prospective group
- confidence: sure

## A split preview separates the two halves of a scrolled sticky pane
- where: src/container-host/compute.ts:190 (compute)
- scenario: In a horizontally scrolling strip, scroll until a sticky pane is held at the leading edge, then preview a split onto that pane. The target half retains the old sticky inset while the incoming half has no sticky entry and scrolls away, so the shaded half and target are no longer adjacent. On commit, the group inherits sticky and carries both halves together.
- evidence: read
- severity: medium
- fix: src/react/dnd/useDropPreview.ts
- size: design
- cause: split overlay keeps the old single-pane sticky geometry
- confidence: sure

## Reusing a viewport measurement object can leave placement geometry stale
- where: src/container-host/inputs.ts:37 (setViewport)
- scenario: A headless binding submits a 400px-wide viewport and reads the layout, then updates the same measurement object's width to 600 and submits it again. The host compares the object against itself and skips invalidation. The old snapshot now reports a 600px viewport alongside placements computed at 400px.
- evidence: read
- severity: low
- fix:
- size: line
- cause: viewport snapshot aliases the caller's mutable measurement
- confidence: sure

## A stale placement writer can resize a pane in its new parent
- where: src/container-host/placement.ts:67 (writePlacement)
- scenario: A headless binding retains the original host's placement writer for a gesture. The pane moves to a different container before that writer submits its final size. The old host already dropped the control on departure, so its direct write patches the pane in the destination. Affordance proposals from that same old host are filtered by current membership.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: direct placement writes bypass the host's parent check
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

<!-- done: 13 findings, files read: 10 -->
