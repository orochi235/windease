## Transaction history drops changes to a resizable buffer's capacity
- where: src/history.ts:87 (sameSnapshotData)
- scenario: A caller snapshots a growable byte workspace before and after replacing its buffer with a new resizable ArrayBuffer that contains the same bytes and has the same current length but a larger maxByteLength. This changes how far the workspace can grow. endTransaction treats the buffers as equal and discards the undo step, so current() still returns the snapshot with the smaller capacity.
- evidence: read
- severity: low
- fix: 
- size: function
- cause: buffer comparison checks current bytes and length only
- confidence: sure

## Transaction history can drop a change in the values attached to stable Map keys
- where: src/history.ts:99 (sameSnapshotData)
- scenario: Two distinct but structurally equal objects identify two open views. Save an immutable Map with entries `[[left, 'red'], [right, 'blue']]`, then end a transaction with a new Map whose entries are `[[right, 'red'], [left, 'blue']]`, reusing the two key objects. A lookup by `left` now returns blue. The comparison pairs left with right and right with left without violating its one-partner rule, so the transaction is dropped and history still holds the old assignments.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: graph matching permits swapping retained lookup identities
- confidence: sure

## A pending turn makes the outer seam advertise travel that live dispatch refuses
- where: src/layout-node-adapter.ts:390 (itemIn)
- scenario: A throttled store shows a horizontal outer strip with a vertical nested strip. The nested strip uses overflowMode 'unplaced', and its measured height only fits the first child, so the second child's resize lock leaves the outer seam free. Call setHints to turn the nested strip by 90 degrees and ask the outer host to lay out again before publication. The lock walk uses the live nested node but tests axis coupling with the unturned published item, so the displayed seam still offers travel. Dispatch uses the turned truth item, considers the withheld locked child reachable, and refuses that travel.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: resize-lock coupling reads the published projection while traversing truth
- confidence: sure

## A mounted view's filter can collapse a populated container in an explicit headless layout
- where: src/layout-node-adapter.ts:379 (itemIn)
- scenario: With the store's collapse() policy enabled, mount a view of a nested strip that filters out its only visible child. Then call layoutTree with an explicit registry that includes both that strip and the outer strip. The headless path admits the nested child without the mounted filter, but the outer strip's collapse query still uses reachesLayout against the mounted view. It treats the nested strip as empty and allocates zero main-axis extent even though the headless pass admits its visible child.
- evidence: read
- severity: low
- fix: src/collapse.ts
- size: design
- cause: collapse occupancy resolves admission outside the explicit headless context
- confidence: sure

## History drops changes to the iteration order of plain snapshot records
- where: src/history.ts:130 (sameSnapshotProperties)
- scenario: A custom history snapshot stores two named panels in a plain record and restores their display order with Object.keys. The caller pushes `{ first: 1, second: 2 }` and ends a reorder transaction with `{ second: 2, first: 1 }`. Both records have the same key-value pairs, but their iteration order differs. The transaction comparison finds each key in the other record regardless of its position and drops the reorder.
- evidence: read
- severity: low
- fix:
- size: function
- cause: own keys are compared as an unordered set
- confidence: sure

## Files read
src/history.ts
src/index.ts
src/internal-snapshot-registration.ts
src/layout-node-adapter.ts
<!-- done: 5 findings, files read: 4 -->
