## History drops changes to enumerable Error fields
- where: src/history.ts:199 (sameErrorValue)
- scenario: Push a snapshot containing an Error with a non-enumerable own message, then end a transaction with a separate Error with the same message and stack but with message made enumerable using Object.defineProperty. Object.keys and JSON serialization now expose the message, but history compares only the values and skips the undo entry.
- evidence: read
- severity: low
- size: function
- cause: Special Error keys bypass own-property checks
- confidence: sure

## History throws when a transaction compares out-of-bounds DataViews
- where: src/history.ts:142 (sameSnapshotSlots)
- scenario: Create a DataView over the upper half of a resizable ArrayBuffer and shrink the buffer below the view's offset. Push a snapshot containing that view, then end a transaction that changes an unrelated field while retaining the view. The native DataView byteOffset getter throws during comparison, so the transaction's history entry is lost.
- evidence: read
- severity: low
- size: function
- cause: Unconditional reads of DataView accessors that throw
- confidence: sure

## History cannot compare separate detached buffers
- where: src/history.ts:182 (sameBufferBytes)
- scenario: A host transfers a buffer to a worker and captures its now-detached handle in a snapshot. A later transaction captures a different detached handle with the same reported lengths. Constructing Uint8Array over either detached buffer throws, so ending the transaction fails instead of recording or comparing the snapshot.
- evidence: read
- severity: low
- size: function
- cause: Byte comparison assumes buffers always have readable backing storage
- confidence: sure

## An outer seam is held by a locked pane on a flowed page it cannot reach
- where: src/layout-node-adapter.ts:616 (hasLockedStripDescendant)
- scenario: Put a vertical strip inside a flowed pager with inner maxItems set to 1. Show page 0 with an unlocked pane and put a resize-locked pane on page 1. A horizontal seam outside the pager only changes the pager's width. The fixed one-pane page partition cannot change, but the lock walk discards both the capacity and the page selection, sees the locked pane, and holds the outer slot.
- evidence: read
- severity: medium
- size: function
- cause: Flowed lock traversal assumes every resize can change page membership
- confidence: sure

## The public item adapter can miss a live descendant lock during throttled publication
- where: src/layout-node-adapter.ts:413 (itemIn)
- scenario: With collapse-to-zero and throttling enabled, draw a strip containing another strip with an empty resize-locked group. Then show a child inside the locked group while publication is held. Dispatch projects the now-open locked group from truth and holds the seam. A custom renderer calling childToLayoutItem with the published view and no departure still supplies a collapse callback bound to published, so its otherwise-live lock walk treats the group as collapsed and reports the outer pane as resizable.
- evidence: read
- severity: medium
- size: function
- cause: Default public collapse callback prevents the truth override
- confidence: sure

## History treats fixed-length and length-tracking views as equivalent
- where: src/history.ts:141 (sameSnapshotSlots)
- scenario: Capture a Uint8Array spanning a resizable buffer with an explicit length of 8. End a transaction with a Uint8Array over an equivalent buffer using the omitted-length constructor. Both views initially expose the same offset, byte length and bytes, so history skips the entry. After restoring and growing the buffer, the saved view stays at length 8 where the replacement would grow with it.
- evidence: read
- severity: low
- size: design
- cause: Equal current view extents do not describe resize behavior
- confidence: sure

## Files read

src/history.ts
src/index.ts
src/internal-snapshot-registration.ts
src/layout-node-adapter.ts

<!-- done: 6 findings, files read: 4 -->
