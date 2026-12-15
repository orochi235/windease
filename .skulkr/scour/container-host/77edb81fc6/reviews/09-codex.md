## A flow container still runs strategy hooks that alter placement and state
- where: src/container-host/strategy-calls.ts:104 (command), src/container-host/strategy-calls.ts:125 (land)
- scenario: Keep an attached host for an assigned page container and switch its hints to flow, as supported by the README. A move into it still calls the page strategy's landing hook and overwrites the arrival's `placement.page`. With a viewport, a `next` command also advances its stored page. The README promises that flow runs no strategy.
- evidence: read
- severity: medium
- size: function
- cause: strategy activation differs across host paths
- confidence: sure

## Unthrottled hosts skip intermediate frames of animated turns
- where: src/container-host/wire.ts:22 (wire)
- scenario: Lay out a strip containing a pane, call `store.turnTo(pane, 90, { ms: 200 })`, then drive `store.tick` and let store subscribers run. Intermediate turn frames replace only the child and emit no `node.hintsChanged`; an unthrottled store emits no `throttle.published` either. The host keeps its cached footprint and angle until the final turn event instead of laying out the intermediate frames.
- evidence: read
- severity: medium
- fix: src/store/turn.ts, src/store/events.ts
- size: function
- cause: invalidation ignores child-only turn frame notifications
- confidence: sure

## Fast grid previews keep a group that the drop will prune
- where: src/container-host/compute.ts:90 (compute)
- scenario: In a grid with two columns, place a one-child auto-pruning group first and another pane second. Drag the group's only tab out into the ancestor grid. The fast preview inserts the tab into the visible items while keeping its group as another grid occupant. The committed drop prunes the vacated group and uses different cells. The fallback projects the departure before inserting the tab.
- evidence: read
- severity: medium
- fix: src/layout-node-adapter.ts
- size: design
- cause: fast preview bypasses projection of structural departures
- confidence: sure

## Publishing a parent's flow hint can leave its layout permanently in the old mode
- where: src/container-host/wire.ts:57 (wire)
- scenario: Use an attached host and a store with a nonzero `notifyMs`. Set `hints.render` to `'flow'` on the parent and read the layout before publication. The synchronous hints event invalidates the cache, but the read caches the old published mode again. Publishing the parent changes its hints without changing its container reference, and the publication listener only tracks children. The layout stays in placed mode until an unrelated invalidation.
- evidence: read
- severity: medium
- size: line
- cause: missing self publication invalidation
- confidence: sure

## A placement listener can move or destroy the next pane before its resize patch commits
- where: src/container-host/placement.ts:138 (applyPlacements)
- scenario: Resize a two-pane strip with a synchronous `node.placementChanged` listener that moves the second pane to another container when the first pane changes, as when a host relocates panes in response to a size change. The second patch was validated before the first event and is forced onto the pane in its new parent. If the listener instead unregisters the second pane, the second write throws with the first write already committed. A resize should never write a pane after ownership changed.
- evidence: read
- severity: medium
- fix: src/store/patches.ts
- size: design
- cause: synchronous events interleave preflight and commit
- confidence: sure

## Reusing a scroll input object mutates previously published snapshots
- where: src/container-host/inputs.ts:43 (setScroll)
- scenario: A headless canvas binding keeps a mutable pan point and calls `setScroll(point)` after updating its fields on each frame. After the first report the host owns the same object. The next mutation changes the old layout snapshot in place, and the subsequent report compares the object to itself and sends no notification.
- evidence: read
- severity: medium
- size: line
- cause: caller-owned point retained by reference
- confidence: sure

## Destroyed hosts restore the previous drag preview when reattached
- where: src/container-host/host.ts:285 (destroy)
- scenario: A headless binding sets a preview and a drag before unloading, destroys its host, and later reattaches the same host for a new binding with no drag. Its first layout still projects the old insertion and can use the ended drag to open collapsed panes. Teardown leaves both transient inputs behind.
- evidence: read
- severity: medium
- size: line
- cause: transient gesture inputs survive teardown
- confidence: sure

## ResizeObserver and DOM event operations sit outside the adapter paths
- where: src/container-host/dom.ts:36 (observe)
- scenario: Import the host through the core entry point. Its `dom.ts` dependency implements viewport measurement, computed-style measurement, and pointer and scroll listener writes. This file is outside both adapter paths allowed by the audit boundary, and exposes DOM reads and writes there even though plain headless calls avoid executing them.
- evidence: read
- severity: low
- fix: src/container-host/host.ts
- size: design
- cause: DOM adapter outside the designated file pattern
- confidence: sure

## Scrolling a wrapper leaves pointer-driven geometry using the old content point
- where: src/container-host/dom.ts:143 (observePointer)
- scenario: Track the pointer on a layout box inside an `overflow: auto` wrapper, as in the host's scroll binding guidance. Move the pointer inside the box and use the wheel while the pointer stays over it. The wrapper moves the box relative to the stationary pointer, but its scroll event never reaches the listener on the box. The strategy keeps the old layout-space pointer until another pointer move, even when `observeScroll` on the wrapper republishes the offset.
- evidence: read
- severity: medium
- size: function
- cause: pointer resampling only listens to the measured element's scroll
- confidence: sure

## Resize dispatch can mix the visible geometry with a newer configuration
- where: src/container-host/strategy-calls.ts:58 (dispatchAffordance)
- scenario: In a throttled two-pane strip, update the row's gap and drag its visible gutter before the update publishes. The host finds the affordance using published geometry and then gives the strip's dispatch hook the new truth gap. The hook starts the resize from the extents implied by that new gap, making the pane jump by more than the pointer travel. The geometry used to interpret the gesture needs to agree with the options used to produce it.
- evidence: read
- severity: medium
- fix: src/container-host/state.ts, src/layout-node-adapter.ts
- size: design
- cause: published layout and truth dispatch context mixed
- confidence: sure

## Editing one layout's default scroll changes every host using the default
- where: src/container-host/state.ts:69 (createHostState)
- scenario: A typed headless caller takes a layout snapshot and changes `snapshot.scroll.x` while preparing a local draw offset. The field is mutable in `ContainerLayout`, and all fresh hosts share that exact default scroll object. Another host that never set scroll now reports the first caller's offset.
- evidence: read
- severity: low
- fix: src/container-host/types.ts, src/container-host/compute.ts, src/container-host/dom.ts
- size: design
- cause: mutable singleton exported through layout snapshots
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
