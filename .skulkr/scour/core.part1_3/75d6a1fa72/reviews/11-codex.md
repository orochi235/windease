## History drops transactions that change the errors inside an AggregateError
- where: src/history.ts:91 (sameSnapshotData)
- scenario: A generic HistoryController stores an AggregateError from a batch operation. A transaction replaces it with one created at the same call site with the same message and cause, but a different member error. The comparison skips the new snapshot, so undo cannot restore the previous batch result. AggregateError.errors should participate in the comparison.
- evidence: read
- severity: medium
- fix: src/history.snapshot.test.ts
- size: function
- cause: Error comparison omits AggregateError.errors
- confidence: sure

## A strip gutter can still look movable after a direct pane is resize-locked
- where: src/layout-node-adapter.ts:352 (itemIn)
- scenario: Render a two-pane strip in a store with delayed publication, then call setLock on one pane with resize: true. Before publication, the strip's layout still advertises a movable gutter while dispatch refuses it. The lock check deliberately switches to truth for descendants but never copies a direct pane's live resize lock into the item.
- evidence: read
- severity: medium
- fix: src/container-host.placement-control.test.ts
- size: function
- cause: direct pane resize lock read from the published record
- confidence: sure

## A zoomed nested strip can freeze an outer gutter for a pane that stays out of view
- where: src/layout-node-adapter.ts:574 (hasLockedStripDescendant)
- scenario: An outer horizontal strip contains a horizontal strip with crossAlign: 'start' that zooms a square-aspect child. The zoomed child is a mounted vertical strip with overflowMode: 'unplaced' and a resize-locked second pane that does not fit. Dragging the outer gutter changes only width because zoom fills the inner box and ignores the aspect for its reserved extent. The lock walk nevertheless treats the aspect as coupling width to height, skips the vertical fit check, and freezes the outer gutter.
- evidence: read
- severity: medium
- fix: src/container-host.placement-control.test.ts
- size: function
- cause: cross-axis shape applied to a zoomed slot
- confidence: sure

## Files read

src/guide/Draft.tsx
src/guide/demos.css
src/guide/demos.tsx
src/guide/draft.css
src/history.ts
src/index.ts
src/internal-snapshot-registration.ts
src/layout-node-adapter.ts

<!-- done: 3 findings, files read: 8 -->
