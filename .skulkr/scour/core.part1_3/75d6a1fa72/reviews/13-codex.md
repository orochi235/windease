## History drops transactions that change an error's own data
- where: src/history.ts:91 (sameSnapshotData)
- scenario: Capture failed operations in immutable `AggregateError` snapshots. If the same call site creates two aggregates with the same message and stack but different entries in `errors`, ending the transaction skips the new snapshot. Undo and redo should retain the change to the recorded failures.
- evidence: read
- severity: low
- fix:
- size: function
- cause: Error comparison omits own properties
- confidence: sure

## A zero-width collapsed pane can freeze an outer strip seam
- where: src/layout-node-adapter.ts:563 (hasLockedStripDescendant)
- scenario: Nest a horizontal strip with two open panes and an empty group under another horizontal strip. Set `collapse()` on the store and `lock.resize` on the empty group. The inner strip leaves the group at zero width, but the outer strip projects its lock onto the entire inner strip and clamps the outer seam. Moving that seam should be allowed because the collapsed group's width stays zero.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: resize-lock walk counts panes that do not participate in the row
- confidence: sure

## History discards changes to a record's iteration order
- where: src/history.ts:110 (sameSnapshotData)
- scenario: A caller builds a pane menu from `Object.keys(snapshot.panes)` and records a transaction that rebuilds `{ inbox: true, calendar: true }` as `{ calendar: true, inbox: true }` to reorder the menu. The comparator finds the same value under each key and skips the snapshot, leaving the old order in history.
- evidence: read
- severity: low
- fix:
- size: function
- cause: own keys are matched by membership without comparing enumeration order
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
