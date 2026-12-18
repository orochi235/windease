## Affordance hooks can leave their store writes committed when the gesture fails
- where: src/container-host/strategy-calls.ts:324 (dispatchAffordance)
- scenario: A custom strategy updates container config through the supplied store and then throws while handling a drag. The config update has already committed and its event has already run. The gesture should roll the update back with the failure; the dispatch hook runs before the transaction used for placement and state.
- evidence: read
- severity: medium
- fix: src/container-host/placement.ts
- size: design
- cause: strategy hook runs outside the gesture transaction
- confidence: sure

## A replacement child loses its new placement control when the old removal event settles
- where: src/container-host/wire.ts:231 (wire)
- scenario: A node.unregistered listener replaces a pane under the same ID and registers a placement owner for the replacement. The old event's settled callback deletes the new owner's registration by ID, so the next gesture writes directly to the replacement's store placement. The same cleanup can release a natural size observation installed for the replacement.
- evidence: read
- severity: medium
- size: function
- cause: teardown keyed by reusable ID
- confidence: sure

## A throwing placement owner leaves the uncontrolled half of a mixed gesture committed
- where: src/container-host/placement.ts:204 (applyPlacements)
- scenario: Drag a strip seam between an uncontrolled pane and a controlled pane. If the controlled pane's callback writes to the store and throws to abort the update, the uncontrolled pane's size and its events have already committed. The placement callback's store writes also run outside the gesture transaction, although the transaction contract says they join it.
- evidence: read
- severity: medium
- fix: src/container-host/strategy-calls.ts
- size: design
- cause: placement owners run outside the write transaction
- confidence: sure

## An outer strip keeps stale resize limits after the locked nested pane is removed
- where: src/container-host/wire.ts:147 (wire)
- scenario: Cache an outer strip layout with a resize-locked grandchild inside an inner strip. Unregister that leaf while leaving the inner strip mounted and its other panes visible. The leaf has already been detached when the lifecycle and removal changes arrive, so the outer host misses both. The cache keeps the frozen seam even though a fresh dispatch sees that the lock is gone.
- evidence: read
- severity: medium
- fix: src/store/lifecycle.ts, src/store/events.ts
- size: function
- cause: removal notification loses the former ancestor chain
- confidence: sure

## Switching a nested pane's filter membership can leave the outer resize affordance stale
- where: src/container-host/wire.ts:160 (wire)
- scenario: An inner strip's includeChild filter excludes panes whose meta marks them withheld. Set that flag on its sole resize-locked pane. The inner layout updates, but the outer strip ignores the grandchild's metadata change and keeps the limits computed when the locked pane was still drawn. Fresh dispatch takes the filter into account and allows resizing.
- evidence: read
- severity: medium
- size: function
- cause: resize dependency checks omit filter inputs
- confidence: sure

## Wrapping strip in Warp bypasses the reveal capacity check
- where: src/container-host/strategy-calls.ts:192 (liveAffordance)
- scenario: Use a strip with neighbor resize, overshoot hide, and maxItems 2. A hidden final pane has a reveal handle while two visible siblings fill the capacity. The bare strip refuses to reveal that pane because it would remain unplaced. With the same strip wrapped in Warp using bow, the strategy name changes and the guard skips capacity, so the reveal makes the pane visible in the store while it stays off screen and loses its reveal handle.
- evidence: read
- severity: medium
- fix: src/layout/strip/strategy.ts, src/layout/warp.ts
- size: design
- cause: reveal admission depends on an unwrapped strategy name
- confidence: sure

## A cached drop trial keeps landing decisions made under an older drag context
- where: src/container-host/strategy-calls.ts:416 (land)
- scenario: An empty resident container uses a collapse policy with different extents depending on the current drag. A custom landing hook uses the resident's collapse extent to choose where to put an arrival. With a hand-set insert preview, call setDrag with a context that changes that extent while keeping the same insert plan and viewport. The host recalculates layout, but the cached trial reuses the old landing writes. An actual move calls the hook with the new extent.
- evidence: read
- severity: low
- fix: src/container-host/state.ts, src/store/trial.ts
- size: function
- cause: trial tracks measured sizes but omits collapse inputs for landing
- confidence: likely

## Files read

src/container-host/placement.ts
src/container-host/preview.bench.ts
src/container-host/state.ts
src/container-host/strategy-calls.ts
src/container-host/types.ts
src/container-host/wire.ts

<!-- done: 7 findings, files read: 6 -->
