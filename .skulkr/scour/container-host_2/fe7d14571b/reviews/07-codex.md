## The preview benchmark measures the grid's ordinary layout branch
- where: src/container-host/preview.bench.ts:79 (a drop preview on a 200-item grid)
- scenario: Run the documented benchmark for a cross-container insertion. Both timed cases omit the preview cursor and insert ID from the layout inputs, so grid takes its ordinary layout branch and skips preview projection and admission. The reported p95 omits work performed for each real pointer sample.
- evidence: read
- severity: medium
- fix: src/container-host/preview.bench.ts
- size: line
- cause: missing preview input
- confidence: sure

## Controlled desktop gestures are dropped when they require a cascade hold
- where: src/container-host/placement.ts:184 (applyPlacements)
- scenario: Render a controlled window at the first implicit cascade position, followed by an implicit window with lock.move. Drag the first window so desktop emits an atomic position patch with the second window's holding patch. The host exits without writing or calling the first window's placement owner, so even an owner that would accept the drag cannot move it. The same controlled drag can be proposed when the second window already has explicit coordinates.
- evidence: read
- severity: medium
- fix: src/layout/desktop/dispatch.ts, src/layout/placement-proposal.ts
- size: design
- cause: atomic proposals reject controlled participants
- confidence: sure

## A placement owner installed during an atomic gesture receives a retroactive proposal
- where: src/container-host/placement.ts:212 (applyPlacements)
- scenario: Drag an uncontrolled desktop window that needs a cascade hold for a move-locked peer. In the mover's node.placementChanged listener, register its placement owner. The host then calls this newly installed owner with the already-written placement even though it owned nothing during the gesture. An owner publishing controlled props can thereby overwrite its own intended initial placement.
- evidence: read
- severity: low
- fix: src/container-host/placement.ts
- size: function
- cause: owner lookup after synchronous store event delivery
- confidence: sure

## A wrapped strip can reveal a pane it has no capacity to draw
- where: src/container-host/strategy-calls.ts:192 (liveAffordance)
- scenario: Use Warp around a horizontal strip with resizeMode 'neighbor', overshoot 'hide' and maxItems 1. Keep a hidden pane after the visible one, then trigger its rendered reveal handle. Warp forwards the handle, but the host skips capacity validation because the outer strategy's name is different. The pane becomes visible in the store and stays unplaced, and its reveal handle disappears. The same strip without Warp refuses the reveal.
- evidence: read
- severity: medium
- fix: src/layout/strip/handles.ts, src/layout/warp.ts
- size: design
- cause: capacity check recognizes only the outer strategy name
- confidence: sure

## A removed pane's cleanup erases the replacement pane's placement owner
- where: src/container-host/wire.ts:229 (wire)
- scenario: In a node.unregistered listener, recreate the pane with its old ID under the same parent and register its new placement owner. The old event's settled handler then deletes the new registration by ID. The next gesture writes directly to the store. A natural measurement established by the replacement listener is likewise released by the old event.
- evidence: read
- severity: medium
- fix: src/container-host/wire.ts
- size: function
- cause: cleanup keyed by ID after listeners can replace the pane
- confidence: sure

## Moving a locked grandchild between assigned pages leaves the outer seam stale
- where: src/container-host/wire.ts:157 (wire)
- scenario: An outer strip contains a page(strip) pane, with its resize-locked child on assigned page 1 and other children on page 0. Cache the outer layout on page 0, then patch that child's placement.page to 0. The outer host ignores the grandchild's placement change, leaving the seam visible even though live dispatch sees the now-drawn locked descendant and refuses the resize. Moving a locked child off the shown page can leave the seam missing instead.
- evidence: read
- severity: medium
- fix: src/container-host/wire.ts
- size: function
- cause: placement invalidation ignores nested resize dependencies
- confidence: sure

## A live strategy hook can be handed published descendant locks
- where: src/container-host/state.ts:152 (visibleItems)
- scenario: On a throttled store, use a strip wrapper with a custom command that checks a nested pane's projected resize lock before changing the arrangement. Lock a visible grandchild, then invoke the command before publication. The hook receives truth children but its inherited lock is computed by walking published descendants, so the command proceeds. Affordance dispatch builds its items from a live tree and sees the resize lock immediately.
- evidence: read
- severity: medium
- fix: src/container-host/strategy-calls.ts
- size: function
- cause: truth children projected through a published tree
- confidence: sure

## Deferred seam restoration can overwrite a controlled pane's newer placement fields
- where: src/container-host/placement.ts:93 (writePlacement)
- scenario: Bury a pane in a strip with multiple controlled panes whose sizes need restoration. The host assembles all restoration bags before calling the placement owners. If the first owner's callback updates unrelated placement metadata for the second pane, the second owner receives a whole bag containing its older metadata. Publishing the bag as documented drops the update. Ordinary controlled affordance notices merge their patch into the live membership immediately before delivery.
- evidence: read
- severity: low
- fix: src/container-host/placement.ts
- size: function
- cause: deferred whole placement captured before earlier callbacks
- confidence: sure

## Files read

src/container-host/placement.ts
src/container-host/preview.bench.ts
src/container-host/state.ts
src/container-host/strategy-calls.ts
src/container-host/types.ts
src/container-host/wire.ts

<!-- done: 8 findings, files read: 6 -->
