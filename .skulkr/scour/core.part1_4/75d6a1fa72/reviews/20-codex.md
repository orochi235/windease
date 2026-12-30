## A transaction that changes object key order is discarded as unchanged
- where: src/history.ts:130 (sameSnapshotProperties)
- scenario: Push an immutable snapshot whose pane dictionary is `{ inbox: 1, calendar: 2 }`. End a transaction with a fresh dictionary `{ calendar: 2, inbox: 1 }` after reordering the panes. A restore that renders `Object.keys(snapshot)` would display a different order, but the comparison checks only key membership and values, so there is no new undo step.
- evidence: read
- severity: medium
- fix: none
- size: function
- cause: own keys compared as an unordered set
- confidence: sure

## Nested resize-lock checks use stale pane geometry before publication
- where: src/layout-node-adapter.ts:391 (itemIn)
- scenario: On a throttled store, place a 200px-tall vertical strip inside a horizontal strip. Give the inner strip `overflowMode: 'unplaced'` and two 150px-tall children, with a resize lock on the second. The outer seam can move while the locked child is unplaced. Set the inner strip's `hints.turn` to 90° and read the outer layout before publication. The drawn seam still offers movement because the lock walk uses the published item's turn, but dispatch checks the truth item, sees that rotating the group couples the axes, and refuses the move.
- evidence: read
- severity: medium
- fix: none
- size: function
- cause: truth lock walk seeded with published item geometry
- confidence: sure

## History discards changes to a buffer's resize limit
- where: src/history.ts:87 (sameSnapshotData)
- scenario: In a headless editor with a resizable binary document buffer, push a snapshot with a 256-byte buffer whose maximum is 1024 bytes. End a transaction that replaces it with a fresh 256-byte buffer containing the same bytes but supporting up to 4096 bytes. History skips the entry because it only compares the current length and bytes. Restoring the supposed current snapshot still gives the old resize limit.
- evidence: read
- severity: low
- fix: none
- size: function
- cause: buffer comparison ignores resize capability and maximum length
- confidence: sure

## Files read

src/history.ts
src/index.ts
src/internal-snapshot-registration.ts
src/layout-node-adapter.ts

<!-- done: 3 findings, files read: 4 -->
