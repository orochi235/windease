## History drops a transaction that changes a typed array's view
- where: src/history.ts:42 (sameTransactionSnapshot)
- scenario: Serialize metadata containing a Uint8Array view of the first two bytes of a four-byte buffer, then replace it in a tracked transaction with a view of the last two bytes with the same visible values. The view's byteOffset and its backing buffer are observable and retained by serialize, but the transaction is skipped because the selected bytes match. Undo cannot restore the original view.
- evidence: read
- severity: medium
- size: function
- cause: binary view comparison ignores view offset and backing buffer
- confidence: sure

## An unchanged serialized Blob creates a spurious history entry
- where: src/history.ts:53 (sameTransactionSnapshot)
- scenario: A browser workspace saves a Blob thumbnail in a node's metadata, which serialize copies with structuredClone. After undoing a title edit, run an empty store transaction with the documented transaction-end snapshot hookup and default HistoryController options. The new copy of the same Blob hits the unsupported-prototype branch and clears redo even though the store did not change.
- evidence: read
- severity: low
- size: design
- cause: synchronous comparison lacks an equality rule for cloneable Blob data
- confidence: sure

## A second view can disable nested resize protection in the view that draws the strip
- where: src/layout-node-adapter.ts:306 (stripOver)
- scenario: Attach two ContainerHosts to the same parent. The first registers a strip under the parent's strategy ID and draws a nested strip containing a resize-locked pane. The second uses a grid under the same ID. The first host still runs its strip, but stripOver resolves the newer host's grid, so the first host can offer and commit a seam drag that resizes the locked descendant.
- evidence: read
- severity: medium
- size: design
- cause: row lock projection looks up a different host's strategy instead of the one running the layout
- confidence: sure

## A strip seam can reveal a locked pane when an aspect ratio couples the axes
- where: src/layout-node-adapter.ts:483 (hasLockedStripDescendant)
- scenario: Place a vertical strip inside a horizontal strip with crossAlign: 'center'. Give the nested strip aspect: 1 and overflowMode: 'unplaced', with two 60px-tall children and the second child resize-locked. At a 100px width the square slot only fits the first child. The outer seam can widen the nested strip to 140px, which also makes it 140px tall and brings the locked child into the layout. The lock scan ignores it based on the old viewport even though this drag can change the nested main extent.
- evidence: read
- severity: medium
- size: function
- cause: perpendicular axes are treated as independent even when cross alignment derives height from width
- confidence: sure

## History drops changes to observable Map key identity
- where: src/history.ts:63 (sameTransactionSnapshot)
- scenario: A caller stores a palette in node metadata as { selected, colors }, where selected is a plain object used as a key in the colors Map. In one transaction it replaces selected with a separate object with the same fields, clearing the selection as seen by colors.get(selected). serialize preserves that distinction within the node, but history compares the two snapshots equal and records no undo step.
- evidence: read
- severity: medium
- size: design
- cause: recursive value comparisons ignore reference relationships used as map keys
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
