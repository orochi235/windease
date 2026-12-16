## Natural-width measurement can stay stale when a descendant changes class or style
- where: src/container-host/dom.ts:158 (observeNatural)
- scenario: A content-width pane uses an inner measurement box constrained to its assigned width. A descendant toggles a class that increases letter spacing on text which still wraps into the same number of lines. The box's content rect stays the same, and the mutation observer ignores the descendant's attribute change. The host keeps reporting the old unwrapped width.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: intrinsic width invalidation omits attribute changes
- confidence: sure

## Measuring max-content width drops an inline width declaration's priority
- where: src/container-host/dom.ts:24 (maxContentWidth)
- scenario: A DOM host passes a measurement element with an inline `width: 100% !important` to `observeNatural` with `width: 'max-content'`. The probe saves and restores the CSS value alone, losing the important flag. A competing stylesheet rule can then change the element's width after the measurement.
- evidence: read
- severity: low
- fix:
- size: line
- cause: inline CSS priority discarded
- confidence: sure

## Destroying a source host leaves another host's incoming preview at the old measured size
- where: src/container-host/host.ts:324 (ContainerHost.destroy)
- scenario: A destination host caches a preview for a content-sized pane using the source host's measurement. Unmount just the source renderer while retaining its nodes in the store and keeping the destination preview set. Destroy clears the measurement and unregisters the source, but sends no measurement invalidation to the destination. A fresh computation would use the fallback size while the cached preview retains the old one.
- evidence: read
- severity: medium
- fix: src/container-host/inputs.ts
- size: function
- cause: teardown skips cross-host measurement invalidation
- confidence: sure

## A transaction-begin config change can commit a seam resize computed on the old axis
- where: src/container-host/strategy-calls.ts:248 (dispatchAffordance)
- scenario: Drag a two-pane horizontal strip seam in neighbor mode. A synchronous transaction.begin listener updates the same strip's config to axis y. The strategy ID and object still match, so the old width patches commit even though recomputing against the live configuration would find no matching horizontal seam.
- evidence: read
- severity: medium
- fix: src/container-host/placement.ts
- size: function
- cause: dispatch freshness check ignores config changes
- confidence: sure

## A resize proposal can write to a replacement pane with the same ID
- where: src/container-host/placement.ts:159 (applyPlacements)
- scenario: A two-pane seam prepares patches. A transaction.begin listener replaces the second pane with another pane of the same ID in the same container. The placement loop checks the ID and parent alone, so it writes the old pane's resize proposal onto the replacement even if the replacement has different sizing hints.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: proposed writes omit child instance identity
- confidence: sure

## A seam resize can bypass a lock installed by a placement observer
- where: src/container-host/placement.ts:165 (applyPlacements)
- scenario: Resize two uncontrolled panes in a strip. A node.placementChanged listener for the first pane locks the second pane's resize axis before its patch runs. The second write still forces through its new extent using the earlier lock decision, overriding the lock now in effect.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: placement observers run between preflight and forced writes
- confidence: sure

## Pointer tracking misses scrolling and transform changes across a shadow boundary
- where: src/container-host/dom.ts:206 (observePointer)
- scenario: Mount a pointer-driven container inside a shadow root with an inner scroll wrapper. Scroll that wrapper using a wheel while the pointer stays still. The wrapper's scroll event stays inside the root, so the document capture listener never sees it and the element's own listener misses it. A class change that transforms the shadow host also goes unnoticed because the observer walks parentElement only. The strategy keeps using the old local pointer.
- evidence: read
- severity: medium
- fix: src/view-dom.ts
- size: function
- cause: pointer subscriptions follow the light DOM only
- confidence: sure

## A layout filtered by child focus can keep the old placements after focus changes
- where: src/container-host/wire.ts:141 (wire)
- scenario: Create an unthrottled headless host with `includeChild: (node) => node.focus?.state === 'focused'`. Read its layout while pane A is focused, then focus pane B without a raise policy. The transition handler skips focus events, and the store subscription sees the same parent container and render mode. The cached layout can continue to place A after publication.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: child filter invalidation omits focus transitions
- confidence: sure

## Fast reorder previews expose the dragged pane's old pinned index
- where: src/container-host/compute.ts:138 (compute)
- scenario: A custom strategy renders a pin marker using the reserved `placement.pinned` index and supplies a fast preview hook. Drag the only pinned pane from index 0 to index 2 in its current parent. The fast branch excludes the dragged pane from its pin guard and supplies the old item with `pinned: 0` and no replacement item. The canonical branch projects `pinned: 2`, which also matches the committed reorder.
- evidence: read
- severity: low
- fix:
- size: function
- cause: fast incumbent splice skips landed pin projection
- confidence: sure

## Live affordance checks use published collapse state under throttling
- where: src/container-host/strategy-calls.ts:126 (liveAffordance)
- scenario: A strip contains a collapsible group. With transition throttling enabled, show the group's previously hidden last child, then release a seam gesture before that child publishes. The live check takes truth children of the strip but projects their collapse through the published tree, which still treats the group as empty. It can validate a seam against geometry that truth no longer produces. Dispatch uses the same mixed projection.
- evidence: read
- severity: medium
- fix: src/layout-node-adapter.ts
- size: function
- cause: truth layout projection calls the published collapse resolver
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
