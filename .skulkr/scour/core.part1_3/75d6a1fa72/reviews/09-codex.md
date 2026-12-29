## History skips changes to object sharing in transaction snapshots
- where: src/history.ts:55 (sameTransactionSnapshot)
- scenario: Push a snapshot containing `{ selected: row, rows: new Map([[row, 'selected']]) }`. End a transaction with a snapshot whose `selected` is a new object with the same fields while the map still uses `row`. The comparator skips the undo step even though `rows.has(selected)` changed from true to false. Structured cloning preserves the key relationship, so independently captured snapshots can reproduce this.
- evidence: read
- severity: medium
- fix: src/history.ts
- size: function
- cause: pair visitation does not preserve one-to-one object identity
- confidence: sure

## History skips changes to a typed array's view into its buffer
- where: src/history.ts:42 (sameTransactionSnapshot)
- scenario: Push a snapshot carrying `pixels.subarray(0, 2)`, then end a transaction with `pixels.subarray(2, 4)` over a four-byte pixel buffer initialized to zero. Both views contain the same bytes, so history discards the new snapshot even though its `byteOffset` changed. Structured cloning keeps the offset and the full backing buffer.
- evidence: read
- severity: low
- fix: src/history.ts
- size: function
- cause: view comparison checks only visible bytes
- confidence: sure

## An outer seam can reveal a locked pane in an aspect-sized inner strip
- where: src/layout-node-adapter.ts:484 (hasLockedStripDescendant)
- scenario: In a 400×300 horizontal strip using `crossAlign: 'start'`, give its nested vertical strip pane `aspect: 1` and half the width. Give the inner strip `overflowMode: 'unplaced'` and two children requesting heights of 110 px each, with the second locked against resize. At 200×200 the second child is withheld. The outer seam treats that inner height as fixed because the axes differ, so dragging it to 235 px wide also makes the inner strip 235 px tall and admits and resizes the locked child.
- evidence: read
- severity: medium
- fix: src/layout-node-adapter.ts, src/layout/strip/shape.ts
- size: design
- cause: axis comparison ignores aspect-driven cross extents
- confidence: sure

## Combining filtered views before applying capacity can miss a drawn resize lock
- where: src/layout-node-adapter.ts:467 (hasLockedStripDescendant)
- scenario: Draw the same nested vertical strip in two hosts with `maxItems: 1`. One admits only the first, unlocked child and the other admits only the second, locked child. Each draws its admitted child. The outer horizontal strip combines the admissions and applies capacity to that combined list, dropping the locked child from its check and allowing the seam to change the locked child's width in the second view.
- evidence: read
- severity: medium
- fix: src/layout-node-adapter.ts, src/focus/arrangement.ts
- size: design
- cause: capacity is applied across a union of host filters
- confidence: sure

## A second renderer can disable descendant lock checks in the first renderer
- where: src/layout-node-adapter.ts:306 (stripOver)
- scenario: Mount two ContainerHosts for one parent. The first host registers the parent's strategy ID as a horizontal strip, and the newer host registers that ID as a grid. A nested strip in the first view contains a locked child. The first host still draws and dispatches strip seams, but the lock projection resolves the parent through the newest host, sees a grid, and leaves its descendant lock off the strip items.
- evidence: read
- severity: medium
- fix: src/layout-node-adapter.ts, src/container-host/state.ts
- size: function
- cause: parent lock projection uses the newest host's strategy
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

<!-- done: 5 findings, files read: 8 -->
