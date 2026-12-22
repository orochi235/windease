## Placement equality treats reordered object keys as a gesture change
- where: src/container-host/placement.ts:37 (placementEqual)
- scenario: A controlled pane starts with placement size declared as `{ h: 80, w: 120 }`. A custom strategy returns the same size as `{ w: 120, h: 80 }` when a seam is already at its limit. The comparison serializes the nested objects in insertion order, so the owner receives a redundant commit and the gesture can record a resize even though neither dimension changed.
- evidence: read
- severity: low
- fix: 
- size: function
- cause: order-sensitive comparison of nested records
- confidence: sure

## A departing pane can leave its final measurement in the old host
- where: src/container-host/wire.ts:95 (finishPublishedMoves)
- scenario: With publication throttled, move a content-sized pane away from a host while its old record is still published there. Its old measurement observer reports a new size while the pane is still drawn. When the move publishes, the old host disconnects the observer, but its size is now a different object from the one captured at move time, so it survives cleanup. If the pane returns later, layout can use that stale extent before a new measurement arrives.
- evidence: read
- severity: medium
- fix: src/container-host/dom.ts
- size: function
- cause: measurement identity used in place of observer ownership
- confidence: sure

## A focus-dependent host filter stays cached when focus changes outside the host
- where: src/container-host/wire.ts:221 (changed)
- scenario: Use a ContainerHost filter that selects a child according to `store.truth.focusedId`, as in the focus-hidden tests. Focus two panels in another container in succession, with the filter selecting a different child for each. Neither focus event names a direct child, and the subscriber compares the local child container references, which stayed the same. The cached layout still shows the previous selection.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: filter dependencies assumed to be local child records
- confidence: sure

## Cell probing drops the incoming span while an arrival is unpublished
- where: src/container-host/state.ts:208 (incomingLayoutItem)
- scenario: Move a two-column pane to a grid on a throttled store, then probe that grid with `host.cellAt(point, paneId)` before the move publishes. The published grid row still lacks the pane, but its truth parent already matches the grid so the incoming projection is also skipped. The grid probes as if the pane spans one column and bypasses the source-specific strict fit check, so the reported cell can be unusable for the pane.
- evidence: read
- severity: medium
- fix: src/container-host/strategy-calls.ts
- size: function
- cause: incoming decision uses a different view from the row
- confidence: sure

## Files read

src/container-host/placement.ts
src/container-host/preview.bench.ts
src/container-host/state.ts
src/container-host/strategy-calls.ts
src/container-host/types.ts
src/container-host/wire.ts

<!-- done: 4 findings, files read: 6 -->
