## History drops transactions that change the iteration order of a plain record
- where: src/history.ts:130 (sameSnapshotProperties)
- scenario: Push an immutable record whose string keys are inserted as Draft, Published, and close a transaction with a new record that inserts Published, Draft with the same values. A caller rendering the ordered list with Object.keys sees a different order, but history skips the transaction and keeps the old snapshot.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: own keys compared as an unordered set
- confidence: sure

## Reusing an immutable snapshot with a getter creates a spurious undo step
- where: src/history.ts:134 (sameSnapshotProperties)
- scenario: Push a snapshot with a pure computed getter such as `get label() { return this.title.toUpperCase(); }`, push a second entry, undo, and close an unchanged transaction with the exact same first snapshot. The descriptor check rejects even the same getter on the same object, recording a duplicate and discarding redo.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: identical accessor descriptors always compare unequal
- confidence: sure

## History drops changes to application data attached to a Map
- where: src/history.ts:98 (sameSnapshotData)
- scenario: Use immutable snapshots that hold a Map of panes with a `selectedId` field attached using Object.assign. Switch the selected pane by creating another Map with the same entries and a different selectedId. Closing the transaction drops that selection change because equality visits just the entries.
- evidence: read
- severity: low
- fix:
- size: function
- cause: built-in entry comparison skips own properties
- confidence: sure

## A paged strip can draw a movable seam beside a resize-locked subtree
- where: src/layout-node-adapter.ts:331 (stripOver)
- scenario: Keep a ContainerHost mounted on page 0 of an assigned pageStrategy(stripStrategy), then call runStrategyForContainer for the same container with caller-owned state selecting page 1. Put a nested strip containing a resize-locked child and a second pane on page 1. The layout draws page 1, but stripOver classifies tiled children using the mounted/store page, so it skips the nested lock and returns a movable seam on page 1.
- evidence: read
- severity: medium
- fix: src/focus/arrangement.ts
- size: function
- cause: wrapper membership uses a different state from the layout
- confidence: sure

## Files read

src/history.ts
src/index.ts
src/internal-snapshot-registration.ts
src/layout-node-adapter.ts

<!-- done: 4 findings, files read: 4 -->
