## History drops changes to snapshot property mutability
- where: src/history.ts:235 (sameSnapshotProperties)
- scenario: Push a plain snapshot such as `{ enabled: true }`, then end a transaction with a frozen copy of that snapshot after making those settings read-only. The descriptor values and enumerability match, so history keeps the old, mutable object as current and records no undo step. A caller restoring the snapshot can observe the difference through `Object.isFrozen` or a write.
- evidence: read
- severity: low
- size: function
- cause: descriptor comparison omits writable, configurable and extensibility state
- confidence: sure

## A throttled strip can advertise resize travel that live dispatch has already locked
- where: src/layout-node-adapter.ts:349 (stripOver)
- scenario: In a horizontal outer strip with publication throttled, give a child container `hints.aspect: 2` and a vertical inner strip with `overflowMode: 'unplaced'`. Measure the inner strip so a second, resize-locked pane has no room. With the outer strip's default stretch alignment its seam can move. Update the outer config to `crossAlign: 'center'` and lay out again before publication. The drawn seam still advertises travel because the resize-lock projection uses the old stretch options supplied by `runStrategyWithOptions`, even though it is walking the truth tree. Dispatch reads the new alignment, treats the inner height as movable along with width, and blocks that seam. The drawn lock projection should use the same alignment as dispatch while publication is held.
- evidence: read
- severity: medium
- size: function
- cause: published strategy options override truth config in the live lock projection
- confidence: sure

## Files read
src/history.ts
src/index.ts
src/internal-snapshot-registration.ts
src/layout-node-adapter.ts

<!-- done: 2 findings, files read: 4 -->
