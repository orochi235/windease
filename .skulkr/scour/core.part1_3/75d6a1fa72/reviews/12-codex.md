## Transactions discard changes to application error fields
- where: src/history.ts:94 (sameSnapshotData)
- scenario: A typed application snapshot stores a request error made with Object.assign(new Error('Request failed'), { status: 404 }). If a transaction replaces it with a copy carrying status 503 and the same stack, message and cause, endTransaction skips the new snapshot. current() keeps the 404 and undo has no step for the status change.
- evidence: read
- severity: medium
- size: function
- cause: Error comparison ignores own data fields beyond the standard message, stack and cause
- confidence: sure

## Transactions discard changes to plain-record iteration order
- where: src/history.ts:112 (sameSnapshotData)
- scenario: A host snapshots a keyed list and renders it with Object.keys. A transaction rebuilds { left: 'Left', right: 'Right' } in right-then-left order with the same labels. The comparison finds every old key and value in the new record and skips the change, even though restoring it would display a different list order.
- evidence: read
- severity: low
- size: function
- cause: compares key membership and values while ignoring key order
- confidence: sure

## A released resize lock can still clamp a published strip seam
- where: src/layout-node-adapter.ts:351 (itemIn)
- scenario: On a throttled store, publish a horizontal strip with one directly resize-locked pane. Clear that lock before the next publication. A mounted host can redraw immediately after the lock-change event, but the drawn seam still has the locked pane's old range while dispatch recomputes from truth and allows resizing. The lock should stop clamping the rendered seam when dispatch starts honoring the unlock.
- evidence: read
- severity: medium
- size: function
- cause: truth substitution covers the descendant walk but preserves the item's published resize bit
- confidence: sure

## A zoomed strip can freeze an outer seam based on an aspect it ignores
- where: src/layout-node-adapter.ts:573 (hasLockedStripDescendant)
- scenario: A horizontal outer strip resizes a horizontal middle strip. The middle strip has crossAlign 'start' and zooms an unturned child with aspect 1. That child is a vertical strip with overflowMode 'unplaced', a measured height of 100, and two panes preferring height 75, the second resize-locked and unplaced. The middle strip's zoom fills the child at the middle strip's height regardless of its aspect, so resizing the outer width cannot bring in the locked pane. The lock walk still applies shapedCross to the zoomed child, treats height as coupled to width, and clamps the outer seam.
- evidence: read
- severity: medium
- size: line
- cause: cross-axis shape coupling is inferred after zoom bypassed normal cross-axis sizing
- confidence: sure

## Headless tree layout clamps a seam for a pane it leaves unplaced
- where: src/layout-node-adapter.ts:278 (entering)
- scenario: Arrange a horizontal strip containing a vertical strip with overflowMode 'unplaced' and 200px of height. Its two children each prefer 150px of height, and only the second is resize-locked. A mounted host with the inner viewport measured at 200px leaves the horizontal seam free because width changes cannot bring in the second child. The headless layout-tree pass leaves that child unplaced too, but clamps the outer seam because its lock walk never receives the nested viewport.
- evidence: read
- severity: low
- fix: src/nuts/tree-scenarios/layout-tree.ts
- size: design
- cause: the explicit headless context drops nested viewport information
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
