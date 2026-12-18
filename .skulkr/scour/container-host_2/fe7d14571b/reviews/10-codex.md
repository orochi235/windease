## The documented preview benchmark command cannot select the benchmark
- where: src/container-host/preview.bench.ts:8 (benchmark entry point)
- scenario: Run the command in the file header → the configured projects are named `node` and `react`, and the file registers a Vitest `test` instead of a `bench`. The command should execute the sampling loop and write the promised JSON.
- evidence: read
- severity: low
- fix: vitest.config.ts if a dedicated benchmark project is desired
- size: line
- cause: benchmark instructions use a different Vitest project and runner mode
- confidence: sure

## A desktop drag or zoom can silently drop the controlled pane's placement proposal
- where: src/container-host/placement.ts:184 (applyPlacements)
- scenario: Register an owner for an implicit desktop window and move or zoom it while a move-locked cascaded peer needs its old slot preserved. Desktop marks the proposal batch atomic, so the controlled branch returns before queuing any callback. The owner never receives the placement it should be asked to commit, even though the same gesture not needing a cascade hold reaches the owner.
- evidence: read
- severity: medium
- fix: src/layout/desktop/dispatch.ts if the batch needs to distinguish the initiating proposal from its dependent holds
- size: design
- cause: atomic proposal handling rejects controlled participants without delivering their proposed placement
- confidence: sure

## A placement owner's synchronous store writes can only partially complete
- where: src/container-host/placement.ts:204 (applyPlacements)
- scenario: A two-pane seam calls a controlled pane's owner, which applies the proposed placement to the store and then throws while computing a second update. The uncontrolled batch has already been published, and the owner's placement independently committed before its callback failed. Even with the post-commit callback ordering, the owner's synchronous writes should roll back together on failure as described in the transaction contract.
- evidence: read
- severity: medium
- fix: src/container-host/strategy-calls.ts if the gesture owns the transaction
- size: function
- cause: controlled callbacks run after the placement transaction returns
- confidence: sure

## Deferred unregistration cleanup deletes a replacement pane's bindings
- where: src/container-host/wire.ts:229 (wire)
- scenario: A headless host responds to `node.unregistered` by registering a replacement under the same ID and parent, registering its placement owner, and supplying its measurement. Event listeners run before the change settles. The settled handler then forgets the replacement's measurement and removes its control, so the next seam writes directly to the store.
- evidence: read
- severity: medium
- size: function
- cause: cleanup identifies the removed pane only by ID after listeners may have reused it
- confidence: sure

## A failed transaction can suppress the next host layout notification
- where: src/container-host/wire.ts:237 (wire)
- scenario: Read and subscribe to a host layout, then catch an exception from a store transaction that patched one of its children. The synchronous change handler dirties the cache and owes a notice, but the rolled-back event never settles. If the next update is `setViewport`, `invalidate` sees the already-dirty cache and skips notifying again. The subscriber can remain at the old viewport indefinitely.
- evidence: read
- severity: medium
- fix: src/container-host/state.ts
- size: function
- cause: rollback leaves the cache dirty with a notice that only a settled store event can pay
- confidence: sure

## Wrapping a strip bypasses the capacity check for reopening a hidden pane
- where: src/container-host/strategy-calls.ts:192 (liveAffordance)
- scenario: Use a strip with `maxItems: 1`, `resizeMode: 'neighbor'` and `overshoot: 'hide'`, with one visible pane followed by a hidden pane. Wrap it in Warp. The wrapped strategy still emits the hidden pane's reveal handle, but its name is no longer `strip`. Pressing Enter on the handle unhides the pane even though it cannot enter the row, and the reveal handle disappears. The same capacity check should refuse the reveal through the wrapper.
- evidence: read
- severity: medium
- fix: src/layout/strip/strategy.ts, src/layout-types.ts, src/layout/warp.ts if reveal admission is exposed as a strategy hook
- size: design
- cause: reveal admission is gated on the outer strategy name
- confidence: sure

## A strategy's config write discards the same gesture's placement and reducer results
- where: src/container-host/strategy-calls.ts:336 (dispatchAffordance)
- scenario: A custom resize hook uses the supplied store to set container config, as grid track resizing does, and returns a child size patch as part of the same gesture. The config write commits, then `applyPlacements` sees that the old config reference is gone and discards the proposal and any reducer update. The compatible writes from the same strategy should apply together.
- evidence: read
- severity: medium
- fix: src/container-host/placement.ts
- size: design
- cause: the stale-strategy guard treats the hook's own config update as a conflicting edit
- confidence: sure

## The permission callback can replace the strategy before the old handle writes
- where: src/container-host/strategy-calls.ts:317 (dispatchAffordance)
- scenario: A headless host supplies `permits` to a grid track dispatch. The callback switches the container to strip and returns true. The strategy check ran before the callback, so the old grid track hook still writes its track config into the newly installed strip. A handle that became stale during the permission check should make no writes.
- evidence: read
- severity: low
- size: line
- cause: capture validation runs before a caller-supplied callback
- confidence: sure

## A throttled source loses its measurement while it still draws the moved pane
- where: src/container-host/wire.ts:193 (wire)
- scenario: With `notifyMs: 100`, report a content-sized pane's natural width to a headless strip host, flush, then move it to another container. After the move cleanup microtask and before publication, the source still draws the pane from the published tree. Cleanup has already removed its natural size based on truth, so the pane changes size in its old container while waiting to move on screen.
- evidence: read
- severity: medium
- size: function
- cause: measurement cleanup follows truth membership ahead of the drawing's publication
- confidence: sure

## A deferred seam restore sends a placement bag that omits earlier owner writes
- where: src/container-host/placement.ts:93 (writePlacement)
- scenario: A hide-on-overshoot seam restores two controlled panes. The first placement owner adds a placement key to the second pane before the second owner is called. The second owner receives a full bag built before either callback, so saving it as the authoritative placement loses that key. The restore should merge its size patch into the placement current when it delivers the bag.
- evidence: read
- severity: low
- size: function
- cause: deferred delivery snapshots the entire placement at queue time
- confidence: sure

## Files read

src/container-host/placement.ts
src/container-host/preview.bench.ts
src/container-host/state.ts
src/container-host/strategy-calls.ts
src/container-host/types.ts
src/container-host/wire.ts

<!-- done: 10 findings, files read: 6 -->
