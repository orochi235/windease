## Split preview mutates the strategy's placement map
- where: src/container-host/compute.ts:92 (applySplitPreview)
- scenario: A custom strategy reuses its result for unchanged inputs. Hover a split onto one of its children and then cancel → the host overwrites the child's original rect and adds the incoming ID to the strategy's map, so the ordinary layout returned after cancellation still contains the split.
- evidence: read
- severity: medium
- fix: 
- size: line
- cause: preview writes to a borrowed map
- confidence: sure

## Destroy skips DOM bindings installed on a detached host
- where: src/container-host/host.ts:269 (destroy)
- scenario: Construct a host with `{ detached: true }`, call `observePointer(el)` or `observe(el)` before attaching, then abandon the host by calling `destroy()` → the observer or listeners remain installed and retain the host state because detachment and completed teardown share the same flag.
- evidence: read
- severity: medium
- fix: src/container-host/state.ts
- size: function
- cause: detached state doubles as the teardown guard
- confidence: sure

## A split preview discards the explicit incoming item
- where: src/container-host/compute.ts:80 (applySplitPreview)
- scenario: A headless host previews a split for an incoming ID with `insertItem.hints.minSize.h` set to 150 in a 200 px vertical slot. The source has no store record yet → the split strategy gets only the source ID, so it previews an even split instead of respecting the incoming pane's floor.
- evidence: read
- severity: low
- fix:
- size: function
- cause: split item projection reads only the store
- confidence: sure

## Destroy clears natural sizes without invalidating the layout that used them
- where: src/container-host/host.ts:273 (destroy)
- scenario: Measure a content-sized pane, read its layout, and destroy a headless host with zero scroll and no bound pointer. A later `layout()` read still returns the measured rect from the cache even though the natural input has been cleared. Attaching invalidates the cache, so the two reads across attach can disagree without a new measurement.
- evidence: read
- severity: low
- fix:
- size: line
- cause: measurement teardown bypasses invalidation
- confidence: sure

## A controlled pane becomes uncontrolled after an immediate move out and back
- where: src/container-host/wire.ts:107 (wire)
- scenario: A host registers a placement callback for a pane and the application moves it to another container and back in one synchronous operation. The mounted pane can keep the same layout context and control effect while the host deletes its registration on the first move. The next seam drag writes the store directly and never calls the owner. The same sequence already preserves the pane's measurement binding.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: eager deletion of a still-mounted registration
- confidence: sure

## Undo drops placement controls for panes that stay mounted
- where: src/container-host/wire.ts:69 (wire)
- scenario: Mount a `Panel` with `onPlacementChange` and undo through in-place `deserialize(store, snap)` to a snapshot containing the same pane under the same parent. Hydration unregisters and recreates the store node while React can keep the same pane and effect dependencies. The host loses the registration and the next seam drag bypasses the callback.
- evidence: read
- severity: medium
- fix: src/react/presets/layout-hooks.ts
- size: function
- cause: store record removal treated as binding teardown
- confidence: sure

## Cell hit-testing skips the strategy's initial state
- where: src/container-host/strategy-calls.ts:33 (cellAt)
- scenario: Register a strategy whose initial state selects a cell origin, and query `cellAt` before an interaction persists state. Layout and drop preview see that initial origin while hit-testing receives undefined and finds the wrong cell or no cell.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: raw persisted state bypasses the shared initialization path
- confidence: sure

## Uncontrolled patches can partially commit when a placement event locks another pane
- where: src/container-host/placement.ts:112 (applyPlacements)
- scenario: A strip seam proposes sizes for two panes. An application listener locks the second pane when the first pane's placement changes, for example when a resize reaches a host-defined threshold. Both preflight checks pass, the first write emits its event synchronously, and the second write throws. The transaction retains the first size and the seam no longer applies the paired change.
- evidence: read
- severity: medium
- fix: src/store/patches.ts
- size: design
- cause: synchronous events can invalidate preflight between writes
- confidence: sure

## A combined placement and state gesture can leave placement committed if reduction fails
- where: src/container-host/strategy-calls.ts:69 (dispatchAffordance)
- scenario: A custom strategy proposes an uncontrolled placement change and also uses its reducer to validate an affordance event. A headless caller sends a click to a drag affordance ID, which typechecks because the event kind and ID are independent. If that reducer rejects the event by throwing, the placement change has already committed and the state is left at its previous value.
- evidence: read
- severity: low
- fix: src/container-host/placement.ts
- size: function
- cause: state calculation runs after placement writes
- confidence: sure

## A single affordance dispatch can create two history steps
- where: src/container-host/placement.ts:116 (applyPlacements)
- scenario: A custom affordance returns placement proposals and also implements `reduce` to store related strategy state. History observing placement and strategy-state events records the placement transaction before reduction runs, or sees two standalone writes for a single proposal. A single undo can leave the new placement paired with the old strategy state.
- evidence: read
- severity: medium
- fix: src/container-host/strategy-calls.ts
- size: function
- cause: the transaction ends before the state commit
- confidence: sure

## An empty incoming container loses its collapsed extent in an insertion preview
- where: src/container-host/state.ts:125 (incomingLayoutItem)
- scenario: Use a strip with the documented `collapse({ to: 24 })` policy and drag an empty group across parents. Existing children are projected with their collapse answers, but the incoming group is projected without one. Its preview takes its ordinary extent and its committed rect contracts to 24 px.
- evidence: read
- severity: medium
- fix: src/container-host/compute.ts
- size: line
- cause: incoming item bypasses the collapse-aware projection
- confidence: sure

## Batch move calls the landing hook once per child with a changing baseline
- where: src/container-host/wire.ts:132 (wire)
- scenario: A custom strategy assigns one shared landing record for the selection delivered by `moveNodes([a, b], destination)`. Its `land` hook is handed `[a]` and then `[b]`, and the second call's item list includes the earlier arrival. The strategy cannot see the selection as the one arriving set described by the hook and can make different allocation decisions for the two children.
- evidence: read
- severity: medium
- fix: src/container-host/strategy-calls.ts, src/store/move/move-nodes.ts
- size: design
- cause: landing is tied to individual transit events
- confidence: sure

## An incoming preview keeps a stale lock after the dragged node is locked
- where: src/container-host/wire.ts:139 (wire)
- scenario: A custom preview strategy changes the incoming pane's geometry based on `insertItem.lock.resize`. With the pointer stationary over a destination, lock the dragged pane in its source container. The destination explicitly builds its preview from that node but listens for lock changes only on itself and its own children, so the preview stays stale until another input changes.
- evidence: read
- severity: low
- fix:
- size: line
- cause: the lock listener omits the preview source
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
