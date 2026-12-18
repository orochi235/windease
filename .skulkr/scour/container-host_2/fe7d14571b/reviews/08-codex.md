## The preview benchmark command selects the wrong Vitest collection
- where: src/container-host/preview.bench.ts:8 (file header)
- scenario: Run the documented command from the repository root → benchmark mode collects bench cases, while this file registers an ordinary test, so the two preview cases never run and the advertised JSON is never written.
- evidence: read
- severity: low
- size: line
- cause: benchmark invocation for a test-mode timing harness
- confidence: sure

## An owner exception leaves the other half of a neighbor resize committed
- where: src/container-host/placement.ts:204 (applyPlacements)
- scenario: Drag a strip seam between an uncontrolled pane and a controlled pane whose placement callback throws. The uncontrolled pane's new size commits and its events run before the controlled callback is invoked. The drag throws with a partial resize still in the store. The controlled callback's store effects and uncontrolled writes should share the operation's rollback boundary.
- evidence: read
- severity: medium
- size: function
- cause: controlled callbacks run after the placement transaction
- confidence: sure

## Deferred placement notices can target a replacement pane
- where: src/container-host/placement.ts:94 (writePlacement)
- scenario: During a deferred seam restoration, replace a controlled pane with a new node at the same ID and re-register the same stable callback. The queued notice only checks the callback function and parent ID, so it sends the old pane's placement to the new registration. It should be tied to the original registration and node lifetime.
- evidence: read
- severity: low
- size: function
- cause: deferred writes validate function equality instead of ownership identity
- confidence: sure

## A wrapped strip can reveal a pane into its full overflow pool
- where: src/container-host/strategy-calls.ts:192 (liveAffordance)
- scenario: Render a strip with `maxItems: 1`, neighbor resize, and hide overshoot, with one visible pane ahead of a hidden pane in child order. The bare strip refuses to reveal the second pane because it would remain unplaced. Wrap the same strip in `warp(stripStrategy, [bow()])` and the host skips the capacity check, so the reveal makes that pane visible in the store while leaving it unplaced and removing its reveal handle.
- evidence: read
- severity: medium
- size: function
- cause: reveal admission depends on the outer strategy name
- confidence: sure

## A strategy can commit a partial gesture before a later write fails
- where: src/container-host/strategy-calls.ts:324 (dispatchAffordance)
- scenario: A custom click affordance uses its typed store argument to switch its container config and hide a designated child. If the child gained a hide lock, the config write and its listeners run before the hide throws. The host should roll back the config with the failed gesture and deliver no events for the aborted operation.
- evidence: read
- severity: medium
- size: function
- cause: writable strategy dispatch runs outside the gesture transaction
- confidence: sure

## An unregister event clears the measurements and owner of a replacement pane
- where: src/container-host/wire.ts:229 (wire)
- scenario: A node.unregistered listener registers and shows a replacement under the same parent and ID, reports its natural size, and attaches a placement owner. The old event's settled handler runs after the listener and deletes both new bindings by ID. The replacement falls back to unmeasured layout and its next gesture writes directly to the store.
- evidence: read
- severity: medium
- size: function
- cause: teardown uses an ID after listeners can reuse it
- confidence: sure

## Inner activity filters leave an outer strip's resize bounds stale
- where: src/container-host/wire.ts:169 (wire)
- scenario: Nest a strip with an activity-based includeChild filter inside another strip. Filter out an inner resize-locked pane with patchActivity after caching the outer layout. The inner host now excludes the locked pane and live dispatch permits the outer seam, but the outer layout still presents the old locked bounds because the changed node is a grandchild. The outer cache should invalidate when that filter changes which descendant locks apply.
- evidence: read
- severity: medium
- size: function
- cause: resize dependency invalidation omits descendant filter changes
- confidence: sure

## Registering an inner child leaves the outer child filter stale until notification
- where: src/container-host/wire.ts:153 (wire)
- scenario: Filter an outer layout to show only groups with nonempty container.childOrder. Cache the layout while a group is empty, register its first child, and read layout immediately after registerNode returns. With an unthrottled store the new order is already published, but the host keeps returning the empty group selection until the subscriber tick. The registration change should invalidate the layout synchronously, as a move into the group does.
- evidence: read
- severity: low
- size: function
- cause: registration invalidation ignores the registered child's parent
- confidence: sure

## Truth-based strategy commands inherit stale descendant locks
- where: src/container-host/state.ts:152 (visibleItems)
- scenario: On a throttled store, place a nested strip inside a command-capable wrapper around a strip. Set a nested leaf's resize lock and immediately call a custom command that uses the projected pane lock to decide whether it can change sizing state. The command gets truth children but their inherited locks are projected through the published tree, so it misses the new lock. Live affordance dispatch walks truth and sees the lock for the same pane.
- evidence: read
- severity: medium
- fix: src/container-host/strategy-calls.ts
- size: function
- cause: live child projection hardcodes a published tree for descendants
- confidence: sure

## A deferred restoration sends a stale full placement bag
- where: src/container-host/placement.ts:93 (writePlacement)
- scenario: Bury a pane after a seam drag that involved two controlled peers. The first restoration callback updates an unrelated placement key on the second peer through the store. The second callback receives a whole bag assembled before the first callback ran, so a host that commits the supplied bag restores the previous value of that unrelated key too. Merge the restoration patch into the current bag when notifying the owner.
- evidence: read
- severity: low
- size: function
- cause: full placement is materialized before deferred callbacks run
- confidence: sure

## Files read

src/container-host/placement.ts
src/container-host/preview.bench.ts
src/container-host/state.ts
src/container-host/strategy-calls.ts
src/container-host/types.ts
src/container-host/wire.ts

<!-- done: 10 findings, files read: 6 -->
