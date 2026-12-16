## Max-content measurement can strip an inline width's CSS priority
- where: src/container-host/dom.ts:24 (maxContentWidth)
- scenario: Observe an element styled with `width: 180px !important` using `{ width: 'max-content' }` → the measurement saves and restores only the value. The element loses its inline priority, so a stylesheet's important width can then change the visible width. Measuring should restore the original declaration and priority.
- evidence: read
- severity: medium
- fix: src/container-host/dom.ts
- size: function
- cause: CSS priority omitted from restoration
- confidence: sure

## Max-content width stays stale after size-neutral attribute changes
- where: src/container-host/dom.ts:151 (observeNatural)
- scenario: A content-width pane wraps to a fixed width and a class change increases descendant letter spacing without changing the wrap points or line height → neither the content-box ResizeObserver nor the text/child-list MutationObserver reports it, so layout keeps the old unwrapped width. The attribute change should refresh the intrinsic measurement.
- evidence: read
- severity: medium
- fix: src/container-host/dom.ts
- size: function
- cause: content attributes excluded from measurement invalidation
- confidence: sure

## Reattaching a headless host carries the previous surface's scroll offset
- where: src/container-host/host.ts:315 (destroy)
- scenario: A canvas binding calls `setScroll({ x: 120, y: 0 })`, destroys the host and later reattaches it to an unscrolled surface → `layout().scroll.x` remains 120 until the caller pushes a new offset. The equivalent DOM path resets scroll through its observer teardown. The two input paths should agree on the initial offset after teardown.
- evidence: read
- severity: low
- fix: src/container-host/host.ts
- size: line
- cause: scroll reset tied to DOM listener teardown
- confidence: sure

## Reusing a preview request can leave the previous insertion on screen
- where: src/container-host/inputs.ts:87 (setPreview)
- scenario: A headless pointer handler reuses its typed LayoutPreview, calls setPreview with insertIndex 0, reads layout, then updates insertIndex to 2 and calls setPreview again → the saved request already has index 2 because it aliases the caller's object. The equality check skips invalidation and layout still shows index 0. Each call should compare against the last submitted values.
- evidence: read
- severity: medium
- fix: src/container-host/inputs.ts
- size: function
- cause: preview snapshot aliases caller-owned inputs
- confidence: sure

## Adding a container capability can leave a filtered host's child set stale
- where: src/container-host/wire.ts:113 (wire)
- scenario: A host includes only children with a container capability via `includeChild: (node) => node.container !== undefined`. After its first layout, call `ensureContainer` on a visible, previously excluded child in an unthrottled store → the child remains absent even after store subscribers are notified. The container event only checks the parent ID, and the fallback watches the parent's container reference, which is unchanged.
- evidence: read
- severity: medium
- fix: src/container-host/wire.ts
- size: function
- cause: filter dependencies omitted from invalidation
- confidence: sure

## Focus-dependent child filters do not refresh on focus changes
- where: src/container-host/wire.ts:141 (wire)
- scenario: A headless host uses includeChild to render only the focused child, using the child's focus machine state. After reading its layout, focus a different child in an unthrottled store → the host retains the old placement. Focus transitions are skipped and the parent container record stays unchanged, so the store-subscribe fallback also skips it.
- evidence: read
- severity: medium
- fix: src/container-host/wire.ts
- size: function
- cause: child filter invalidation ignores focus transitions
- confidence: sure

## Destroying a source host leaves a destination preview using its discarded measurements
- where: src/container-host/host.ts:324 (destroy)
- scenario: A destination host previews a content-sized child from another container, whose host supplies a 240px natural width. Tear down the source rendering host while its store node stays registered → destroy clears the measurement and unregisters the provider without invalidating the destination. The destination retains 240px until another input invalidates it, whereas explicitly clearing the same measurement refreshes it immediately.
- evidence: read
- severity: medium
- fix: src/container-host/host.ts
- size: function
- cause: teardown bypasses peer measurement invalidation
- confidence: sure

## An old gesture can write state into a replacement strategy installation
- where: src/container-host/strategy-calls.ts:248 (dispatchAffordance)
- scenario: A gesture proposes placement changes and a reducer state change. A synchronous transaction.begin listener switches the container from that strategy to another and back, resetting its state → the host's guard accepts the original strategy ID and object and commits the gesture against the fresh installation. A gesture planned against the old strategy state should be discarded after that reset.
- evidence: read
- severity: medium
- fix: src/container-host/strategy-calls.ts
- size: function
- cause: strategy identity check misses installation changes
- confidence: sure

## A changed natural width for a promoted sibling leaves the drop preview stale
- where: src/container-host/wire.ts:30 (wire)
- scenario: Drag one of two panes out of an auto-unsplitting group into its containing zone. The zone previews the surviving content-sized pane in the group's old slot using the group's measurement host. The survivor's content then grows while the pointer stays still → peer invalidation checks only the dragged pane's ID, so the promoted pane stays at its old extent in the preview until an unrelated input changes.
- evidence: read
- severity: medium
- fix: src/container-host/wire.ts, src/container-host/compute.ts
- size: function
- cause: peer invalidation tracks the incoming pane only
- confidence: sure

## A landing hook can install its state on the strategy that replaced it
- where: src/container-host/strategy-calls.ts:325 (land)
- scenario: A custom landing hook writes arrival placement through the Store argument, as the built-in pager does, and returns updated strategy state. A synchronous placement listener switches the parent to another strategy → setStrategy clears the old state, then land writes the old strategy's result onto the new strategy. The follow-up state write should belong to the installation that ran the hook.
- evidence: read
- severity: medium
- fix: src/container-host/strategy-calls.ts
- size: function
- cause: no installation check after a side-effecting hook
- confidence: sure

## A CSS max-width can make max-content measurement report the wrapped width
- where: src/container-host/dom.ts:25 (maxContentWidth)
- scenario: A direct observeNatural caller asks for max-content width on a measurement element with max-width: 100% inside a 200px pane. Its text needs 350px unwrapped → temporarily assigning width: max-content leaves the cap in effect, so computed width is still 200px and the pane never receives the unwrapped width promised by the option.
- evidence: read
- severity: medium
- fix: src/container-host/dom.ts
- size: function
- cause: intrinsic width measurement retains the wrapping constraint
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
