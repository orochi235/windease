## A wrapped stack's ignored outer activeId ends its initial build window
- where: src/store/container.ts:110 (writeContainerConfig)
- scenario: Register a floating wrapper around a stack with `inner: { show: 'dropped', activeId: 'first' }` and attach its host. In the same synchronous build, merge-patch a flat `activeId` before registering the tabs. Nested options win in layout, but resolving the patch by itself treats the flat key as effective and clears the population flag. Registering the second tab then activates it even though the effective selection was never patched and both tabs are part of the initial build.
- evidence: read
- severity: medium
- size: function
- cause: patch inspected without the merged wrapper config
- confidence: sure

## A host attached during event delivery receives stale cleanup for the old child
- where: src/store/events.ts:267 (StoreEmitter.deliver)
- scenario: In a node.unregistered listener for a pane, register a replacement pane with the same ID under the surviving parent, attach a ContainerHost to the parent, and call setNaturalSize for the replacement. The new host never received the old change, but the emitter calls settled on the current watcher set after the listener returns. The cleanup in src/container-host/wire.ts drops the replacement's measurement.
- evidence: read
- severity: medium
- fix: src/store/changes.ts, src/container-host/wire.ts
- size: design
- cause: settlement dispatched to watchers added after the change
- confidence: sure

## A forced desktop raise can move windows instead of preserving their positions
- where: src/store/focus/focus.ts:123 (raise)
- scenario: Put two windows with implicit cascade positions in a hosted desktop and set arrange on the desktop's lock. Call store.raise on the back window with force: true. The force bypasses the initial guard and the order changes, but the raise participant's placement writes still hit the arrange guard in src/container-host/placement.ts. The windows now occupy each other's cascade slots instead of keeping their positions while the back window comes forward. The same raise inside withLocksSuspended preserves the positions.
- evidence: read
- severity: medium
- fix: src/store/participants.ts, src/container-host/wire.ts, src/container-host/strategy-calls.ts, src/container-host/placement.ts
- size: design
- cause: per-call lock override dropped at the raise participant boundary
- confidence: sure

## A focus raise can reorder an outer container after a placement callback locks it
- where: src/store/focus/focus.ts:43 (focusNode)
- scenario: Nest a hosted desktop configured to raise on focus inside another container configured to raise on focus, with siblings after the target in both orders. When the inner desktop preserves cascade locations, its registered placement control locks the outer container's arrange axis. The outer raise is already in the array computed before that callback and raiseIn writes its order without checking the live lock. The automatic outer raise should stop at the newly locked container.
- evidence: read
- severity: medium
- size: function
- cause: ancestor raise plan reused after a synchronous placement callback
- confidence: sure

## A hidden flow pane makes a raise rewrite the rank of the already topmost visible pane
- where: src/store/focus/focus.ts:107 (raisedRank)
- scenario: In a flow container with two visible unranked panes A and B in that order, hide B and call raise(A). A already paints on top because the flow renderer excludes hidden children. The store still sorts B above A, assigns A rank 1, and emits node.placementChanged for a documented no-op.
- evidence: read
- severity: low
- size: function
- cause: topmost check includes children absent from the paint order
- confidence: sure

## Files read
src/store/changes.ts
src/store/container.ts
src/store/core.ts
src/store/events.ts
src/store/fallback.ts
src/store/focus/focus.ts
src/store/focus/succession.ts
src/store/index.ts
<!-- done: 5 findings, files read: 8 -->
