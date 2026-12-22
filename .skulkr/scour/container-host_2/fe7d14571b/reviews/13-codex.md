## A child activity change leaves a filtered layout cached
- where: src/container-host/wire.ts:210 (changed)
- scenario: A host uses `includeChild: child => child.activity?.busy !== true`. After caching the layout, the caller sets a direct child's activity to `{ busy: true }`. The change handler checks whether the child's parent is itself a child, and the subscriber compares container references, which the activity write preserves. The pane keeps its slot until another invalidation even though the filter now excludes it.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: missing direct-child filter invalidation
- confidence: sure

## A measurement refreshed during a held move survives departure
- where: src/container-host/wire.ts:86 (removeBinding)
- scenario: Move a measured child out while throttled publication still draws it in the source. While it is still drawn, report a different content size through the source host's `setNaturalSize`. When the move publishes, cleanup compares the new size object with the one captured on the move and keeps it. The source retains the departed pane's size, which it can reuse if the pane returns before a fresh measurement.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: cleanup uses measurement identity as binding identity
- confidence: sure

## Cell hit testing mixes a published row with a truth source
- where: src/container-host/strategy-calls.ts:244 (cellAt)
- scenario: A throttled move into a grid has committed while the published grid still excludes the pane. Calling `cellAt(point, paneId)` builds the published row, but the incoming-item helper sees the truth membership in the grid and omits the insert item. A cell hook that uses the dragged span gets neither the source row item nor its incoming geometry, even though the pane still appears outside the grid in the published tree.
- evidence: read
- severity: medium
- fix: src/container-host/state.ts
- size: function
- cause: source classification uses a different store view
- confidence: sure

## A destroyed host still answers grid cell hit tests
- where: src/container-host/strategy-calls.ts:238 (cellAt)
- scenario: Set a grid host's viewport, retain the host, destroy it, and call `cellAt` for a point inside its old viewport. Destroy leaves the viewport and registry available, and `cellAt` runs the strategy against the still-existing store container. The retired host can report a drop cell even though it no longer lays out or measures that surface.
- evidence: read
- severity: low
- fix:
- size: line
- cause: missing destroyed guard
- confidence: sure

## Files read

src/container-host/placement.ts
src/container-host/preview.bench.ts
src/container-host/state.ts
src/container-host/strategy-calls.ts
src/container-host/types.ts
src/container-host/wire.ts

<!-- done: 4 findings, files read: 6 -->
