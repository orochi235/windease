## History skips transactions that change the enumeration order of snapshot records
- where: src/history.ts:130 (sameSnapshotProperties)
- scenario: A caller stores a menu as an ordinary record and renders it with Object.keys. The current snapshot is { File: 1, Edit: 2 } and a transaction's closing snapshot is { Edit: 2, File: 1 }. The comparator finds identical values by key and skips the commit, so history keeps the old menu order and cannot undo the reorder. The keys enumerate in different orders and the transaction should be recorded.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: own keys compared as an unordered set
- confidence: sure

## A nested desktop can lose a visible minimized icon's resize lock when checking overflow
- where: src/layout-node-adapter.ts:581 (hasLockedStripDescendant)
- scenario: A horizontal outer strip contains a mounted desktop wrapping a vertical strip with overflowMode 'unplaced'. The desktop has minimize 'icon' and a 150px-high viewport. A 50px-high explicit icon comes first, then a resize-locked minimized window with a 500px placement height and 48px icon height. The desktop projects the minimized window as a 48px icon and both fit. The ancestor's lock check replaces that projected item with the original 500px window item before running strip capacity, treats it as unplaced, and leaves the outer seam usable even though it can resize the locked icon's cross axis.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: re-projection discards the wrapper's transformed item
- confidence: sure

## Drag admission walks a destination's descendant tree even for a count-only strategy
- where: src/layout-node-adapter.ts:461 (derivedLimits)
- scenario: Drag a pane into a bounded grid whose one existing child is a split layout with many nested panes. The grid's canAccept only checks the direct items' grid capacity, but building those items in DragEngine's itemsIn runs layoutRow, which recursively builds the descendants and calls each nested strip's limits hook. The admission sample's work grows with the nested workspace while the number of prospective grid items stays at two. This exceeds the O(items) pointermove budget.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/accept/check.ts
- size: design
- cause: full recursive layout projection in the admission path
- confidence: sure

## Files read

src/history.ts
src/index.ts
src/internal-snapshot-registration.ts
src/layout-node-adapter.ts

<!-- done: 3 findings, files read: 4 -->
