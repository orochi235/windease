## A rejected controlled seam resize leaves its uncontrolled neighbor resized
- where: src/container-host/placement.ts:203 (applyPlacements)
- scenario: In a two-pane strip with resizeMode 'neighbor', control one pane's placement and have its owner throw when it rejects a drag. The other pane's size has already committed and its placement event has already been delivered by the time the owner runs. The dispatch throws with half the resize still applied. The transaction contract puts controlled placement callbacks inside the operation so a throw rolls back its writes.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: placement owners run after the batch transaction commits
- confidence: sure

## An unregister event removes the new pane's placement control
- where: src/container-host/wire.ts:231 (wire)
- scenario: In one store transaction, unregister a pane, create its replacement under the same parent with the same NodeId, and register the replacement's placement control. When the old removal settles, it deletes the replacement's control. The next resize writes directly to the replacement's store placement instead of calling its owner. The cleanup should release the removed instance's bindings and preserve the live instance's bindings.
- evidence: read
- severity: medium
- fix: src/container-host/state.ts, src/container-host/placement.ts
- size: design
- cause: settled removal cleans up bindings by id alone
- confidence: sure

## An outer strip keeps showing a seam after an inner filter exposes a locked pane
- where: src/container-host/wire.ts:159 (wire)
- scenario: Mount a strip inside a strip and use the inner host's includeChild to exclude a resize-locked child by its metadata. Read the outer layout while the seam is movable, then patch that child's metadata so the inner filter includes it. The outer host ignores the grandchild's metadata change and retains the old seam. Dispatch recomputes the live resize constraint and clamps or refuses the resize, so the drawn handle and its reported range are stale.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: child-filter inputs invalidate the direct host only
- confidence: sure

## A Warp-wrapped strip can reveal a pane that still cannot fit
- where: src/container-host/strategy-calls.ts:192 (liveAffordance)
- scenario: Wrap a strip in warp with a bow pass, set resizeMode to 'neighbor', overshoot to 'hide', and maxItems to 1. Leave one pane visible and a second, later pane hidden. The reveal handle exists, but showing the second pane leaves it unplaced. The unwrapped strip refuses this reveal. The wrapped strip skips the fit check because Warp changes the strategy name, so activating the handle consumes it without making the pane appear.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: reveal validation identifies strips by the outer strategy name
- confidence: sure

## A deferred seam restoration sends a placement bag that omits intervening owner edits
- where: src/container-host/placement.ts:93 (writePlacement)
- scenario: Hide a pane with a neighbor seam that restores sizes on two controlled children. In the first child's placement callback, update the second child's placement metadata in the store. The second owner receives a whole placement bag computed before that update, so applying the callback value can erase the metadata even though the seam proposed only a size change. The whole bag should reflect the second child's placement when the restoration callback runs.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: deferred callback snapshots the full placement before earlier callbacks run
- confidence: sure

## The drop-preview benchmark skips the grid's live preview work
- where: src/container-host/preview.bench.ts:79 (drop preview benchmark)
- scenario: Run the documented 200-item benchmark. Both cases call previewLayout without the sample's preview input. That makes the grid take its ordinary layout branch. A real host supplies the dragged pane and cursor, so the grid takes its preview branch and projects the insertion as well. The reported p95 omits that work from both cases while claiming to measure the live preview budget.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: benchmark inputs omit the preview payload
- confidence: sure

## Files read

src/container-host/placement.ts
src/container-host/preview.bench.ts
src/container-host/state.ts
src/container-host/strategy-calls.ts
src/container-host/types.ts
src/container-host/wire.ts

<!-- done: 6 findings, files read: 6 -->
