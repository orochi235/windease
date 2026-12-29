## A cached drop trial can retain a landing computed for an old pointer position
- where: src/container-host/strategy-calls.ts:546 (land)
- scenario: An attached custom layout uses the documented land context's pointer to choose a landing position and writes it to the arriving pane. Set a hand preview with an explicit insert index and read its layout. Then call setPointer and set the preview with the new cursor at the same index. The hand-preview trial is reused even though land would now write a different position, so the preview shows the old placement and the actual move uses the new one.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: Untracked pointer input to a cached trial
- confidence: sure

## A cached departure can preserve a stale floating-pane anchor position
- where: src/container-host/strategy-calls.ts:559 (departureLayout)
- scenario: Use floatingStrategy with snapToPanes over an inner strip. Snap a floating pane to an edge of a tiled pane, then set a hand preview in another host for moving the tiled pane away. The trial releases the retained pane at the tiled pane's edge. Resize the source host so that edge moves, and sample the same preview plan again. The cached trial still stores the release position from the old viewport, while the real move computes it from the resized source.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: Untracked source geometry in the departure trial
- confidence: likely

## A refused resize can still commit the strategy's config writes
- where: src/container-host/strategy-calls.ts:441 (dispatchAffordance)
- scenario: A custom gutter updates a config marker inside dispatchAffordance and returns a size patch for an indirectly affected pane. The pane has lock.resize and the requested extent differs from its rendered extent. The host refuses the placement batch, but commits the config marker and reports a change. The gesture's config and placement changes should succeed together or both be refused.
- evidence: read
- severity: medium
- fix: src/container-host/placement.ts
- size: function
- cause: A refused placement batch is indistinguishable from a completed batch at the transaction boundary
- confidence: sure

## An outer rollback leaves dispatch callbacks and write tracking reporting undone resizes
- where: src/container-host/strategy-calls.ts:454 (dispatchAffordance)
- scenario: A caller batches a strip seam resize with a second store operation in store.transact, supplies the written set to track panes, and passes an onDispatched callback to observe the dispatch. The resize succeeds, then the second operation throws. The store restores both pane sizes, but the callback already ran and the set still lists both panes as written.
- evidence: read
- severity: low
- fix:
- size: function
- cause: Dispatch results escape after a nested savepoint but before the enclosing transaction commits
- confidence: sure

## Files read

src/container-host/placement.ts
src/container-host/preview.bench.ts
src/container-host/state.ts
src/container-host/strategy-calls.ts
src/container-host/types.ts
src/container-host/wire.ts

<!-- done: 4 findings, files read: 6 -->
