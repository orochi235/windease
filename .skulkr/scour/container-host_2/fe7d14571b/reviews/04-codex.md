## Raising an uncontrolled desktop window can move a controlled peer into its slot
- where: src/container-host/strategy-calls.ts:117 (holdRaisedPlacement)
- scenario: A desktop cascades A at (0,0) and B at (24,24). B owns its placement and defers or declines the proposed change. Raising A reorders to B,A and commits A's explicit hold at (0,0), while only requesting B's hold. B is now the sole implicit window, takes slot zero and overlaps A. Raising should preserve both positions while changing depth. The hold calculation models both proposals as committed.
- evidence: read
- severity: medium
- fix: src/store/focus/focus.ts
- size: design
- cause: raise assumes proposed controlled holds land
- confidence: sure

## An auto-unsplit preview keeps using a survivor after its geometry changes
- where: src/container-host/wire.ts:137 (wire)
- scenario: Drag one of two children from an auto-unsplit group into its outer strip. After the outer host has cached the preview, hide the other child or update its size hints. The projected replacement uses the survivor's visibility and hints, but its events match neither a direct child nor the preview source. The source ancestor records and destination container also stay the same, so the preview retains the old slot even after store notification.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: promoted survivor omitted from preview dependencies
- confidence: sure

## A neighbor resize commits one side after its other pane moves away
- where: src/container-host/placement.ts:161 (applyPlacements)
- scenario: Begin a neighbor-mode strip seam resize between A and B. A transaction.begin listener moves B to another container. The source strategy and config are still installed, and the missing membership passes validResize. The write loop skips B and commits the old two-pane calculation to A. With the original seam gone, the stale proposal should be discarded.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: missing proposal targets pass non-atomic preflight
- confidence: sure

## Multiple hosts apply one structural departure to the same strategy state repeatedly
- where: src/container-host/wire.ts:179 (wire)
- scenario: Open two ContainerHosts for the same container, for example a main view and a second view. A custom strategy's depart hook returns state with a departure counter incremented by one. Moving a single child out invokes depart on both hosts. The second reads the first host's new persisted state, so one departure counts twice.
- evidence: read
- severity: low
- fix: src/container-host/strategy-calls.ts
- size: design
- cause: store-level state transitions are wired per host
- confidence: sure

## A desktop drag can move a window after a transaction listener locks it
- where: src/container-host/placement.ts:161 (applyPlacements)
- scenario: Drag the first implicit desktop window while its cascading peer has lock.move. The proposal includes the dragged window's new coordinates plus a hold for the peer, so it starts an atomic transaction. If a transaction.begin listener sets lock.move on the dragged window, preflight still succeeds because it only checks arrange and resize. The coordinate patch commits even though a drag dispatched under that same lock would be refused.
- evidence: read
- severity: medium
- fix: src/layout/desktop/dispatch.ts, src/layout/placement-proposal.ts
- size: function
- cause: deferred commit drops the drag-specific lock prerequisite
- confidence: sure

## A child filter based on nested membership stays stale as a group fills
- where: src/container-host/wire.ts:56 (wire)
- scenario: Create a host with includeChild returning false for empty child containers. Read the outer layout, then register and show the first pane inside one of its groups. The child's group record changes, but registration and lifecycle events name the grandchild, and the outer container record is unchanged. With the default unthrottled store, the outer host keeps the empty-group filter result until an unrelated invalidation.
- evidence: read
- severity: low
- fix:
- size: function
- cause: publication fallback ignores direct-child record changes without matching events
- confidence: sure

## Files read

src/container-host/placement.ts
src/container-host/state.ts
src/container-host/strategy-calls.ts
src/container-host/types.ts
src/container-host/wire.ts

<!-- done: 6 findings, files read: 5 -->
