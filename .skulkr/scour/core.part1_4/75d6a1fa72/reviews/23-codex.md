## History drops transactions that change plain-object iteration order
- where: src/history.ts:115 (sameSnapshotProperties)
- scenario: A generic history client snapshots a keyed panel list as an object and renders it through Object.keys. Rebuilding { left: 1, right: 2 } as { right: 2, left: 1 } in a transaction reverses the rendered panels. The comparator matches keys by name in both objects and skips the entry, so undo cannot restore the original order.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: comparison discards key order
- confidence: sure

## History ignores changes to which properties are enumerable
- where: src/history.ts:130 (sameSnapshotProperties)
- scenario: A client stores columns in a plain object and hides a column by making its data property non-enumerable on a fresh snapshot. Object.keys and object spread omit it, but Reflect.ownKeys still finds it and the comparator only compares its value. Ending the transaction therefore leaves the hidden-column state out of history.
- evidence: read
- severity: low
- fix:
- size: line
- cause: descriptors reduced to values
- confidence: sure

## Wrapped strips omit descendant resize locks for projected arrivals
- where: src/layout-node-adapter.ts:344 (stripOver)
- scenario: Pass a visible strip group with a resize-locked child to childToLayoutItem with the parentId of a different container using floatingStrategy(stripStrategy). Leave floating unset so the destination tiles the group. The adapter screens the group against only the destination's current children, where the arrival cannot occur, and returns it without the inherited resize lock. The same projection after moving the group into the destination returns the lock. The float hook's prospective item in evaluateFloatPlacement also takes this path.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: wrapper admission reads current children instead of projected candidates
- confidence: sure

## Published strip layout mixes a live lock walk with stale axis coupling
- where: src/layout-node-adapter.ts:386 (itemIn)
- scenario: Use a horizontal outer strip around an upright vertical strip whose unplaced overflow withholds a resize-locked child. With publication held on the inner strip record, give that strip a quarter turn in truth. The published projection walks the live descendants but still passes the upright published item to couplesAxes, so it treats the nested main extent as fixed and excludes the locked child. The live dispatch projection uses the turn, treats both extents as movable, and includes the lock. The outer seam therefore offers resize travel that dispatch refuses.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: lock traversal starts with a root item from a different view
- confidence: likely

## Files read
src/history.ts
src/index.ts
src/internal-snapshot-registration.ts
src/layout-node-adapter.ts

<!-- done: 4 findings, files read: 4 -->
