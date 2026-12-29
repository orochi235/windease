## Locking an unchanged pane can prevent cancellation of a seam drag
- where: src/container-host/placement.ts:221 (applyPlacements)
- scenario: In a strip, drag a seam that writes a size to keep a third, unlocked pane at its rendered extent. The strip marks the write HOLDS_RENDERED. Lock resize on that third pane before pressing Escape. The drag log classified it as a resize because it was unlocked when written, so undoDrag refuses to restore any pane. The third pane's write only preserved its extent and should be logged as a hold, which undoDrag can restore even under the new lock.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: hold classification uses the lock instead of the proposal and geometry
- confidence: sure

## A cached landing trial keeps using an old pointer position
- where: src/container-host/strategy-calls.ts:546 (land)
- scenario: A custom strategy uses the documented land pointer to choose where to put an arrival within the same drop slot. Move the pointer within that slot and update the host with setPointer. The drop plan and store version stay equal. The cached trial records the viewport, measured sizes and collapse inputs but never checks the pointer passed to land, so the preview can show the old landing position while the real move uses the current one.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: untracked landing pointer
- confidence: sure

## A cached departure trial keeps an obsolete floating anchor position
- where: src/container-host/strategy-calls.ts:553 (departureLayout)
- scenario: A floating pane is anchored to a tiled pane. Hover a drop that moves the tiled pane out, then resize its source container while keeping the same drop plan. Floating's depart hook resolves the anchored pane's detached position from the source viewport and row before departure. The trial keeps the old detached position because departureLayout records neither the source viewport nor the natural sizes it reads. A fresh trial and the actual move resolve the anchor from the new source geometry.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: untracked departure geometry
- confidence: sure

## A synchronous read can keep an obsolete collapse extent after a policy input changes
- where: src/container-host/wire.ts:229 (wire)
- scenario: A collapsePolicy reads another node's metadata via getNode to decide how wide to show an empty child, such as when an application changes layout mode on a settings node. The application changes the metadata and immediately reads host.layout(), or reads it in a placement observer. The settings node is outside the host's subtree, so the metadata change leaves the cached extent in place until store.subscribe later calls recollapse. The layout should already use the new policy answer when the store mutation has committed.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: collapse invalidation skips external metadata inputs on the synchronous change path
- confidence: sure

## A pane can land on the wrong page when the pager has an arrange lock
- where: src/container-host/strategy-calls.ts:536 (land)
- scenario: Show page 2 of an attached assigned pager, set its arrange lock, and move in a pane from page 0 of another container with store.moveNode. The move is allowed because the target's accept lock is open. The host skips page.land entirely, so the pane retains page 0 and is invisible on arrival. The pager should assign the incoming pane to the shown page. That write changes the child's placement and needs no change to the locked container state.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: arrange lock gates the entire landing hook
- confidence: sure

## A resize hook can commit config when the placement half of the resize is refused
- where: src/container-host/strategy-calls.ts:440 (dispatchAffordance)
- scenario: A custom gutter hook adjusts its track configuration with updateContainerConfig and returns a placement patch for an indirectly affected pane. That pane has a resize lock and the patch changes its rendered size. applyPlacements refuses the entire patch batch, but the outer mutate still returns normally and commits the new track config. The resize leaves the row changed by only one half of the operation. Refusing the proposal batch should also undo the hook's config write.
- evidence: read
- severity: medium
- fix: src/container-host/placement.ts
- size: function
- cause: placement refusal does not propagate to the enclosing mutation
- confidence: sure

## Files read

src/container-host/placement.ts
src/container-host/preview.bench.ts
src/container-host/state.ts
src/container-host/strategy-calls.ts
src/container-host/types.ts
src/container-host/wire.ts

<!-- done: 6 findings, files read: 6 -->
