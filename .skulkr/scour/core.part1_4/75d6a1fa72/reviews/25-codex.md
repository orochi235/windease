## History drops changes between fixed-length and length-tracking views of a resizable buffer
- where: src/history.ts:133 (sameSnapshotSlots)
- scenario: Give HistoryController two snapshots backed by separate resizable buffers of the same current length, maximum length, and bytes, as in the resizable-buffer coverage in src/history.test.ts. Use new Uint8Array(buffer, 0, 8) in the first and new Uint8Array(buffer) in the second, with both buffers initially eight bytes. Closing a transaction with the second snapshot skips it because both views currently have the same byte offset and length. A consumer that restores and grows the buffer to 16 bytes sees the second view grow to 16 elements while the first stays at eight. The transaction should preserve that change.
- evidence: read
- severity: low
- fix:
- size: function
- cause: current view extent omits length-tracking behavior
- confidence: sure

## History skips changes to a snapshot property's writable or configurable descriptor
- where: src/history.ts:237 (sameSnapshotProperties)
- scenario: Extend the property-descriptor example in src/history.test.ts with two pane records whose enumerable label has the same string value. Make the first label nonwritable and the second writable with Object.defineProperty. Both are valid immutable history entries when kept by reference as documented. Ending a transaction with the writable-label snapshot keeps the first, even though a restore can read the changed descriptor or apply it when defining the live label.
- evidence: read
- severity: low
- fix:
- size: line
- cause: descriptor comparison checks only enumerability and value
- confidence: sure

## Desktop resize handles stay hidden after the live pane is unlocked
- where: src/layout-node-adapter.ts:411 (itemIn)
- scenario: On a throttled store with a desktopStrategy() container and resizable enabled, publish a window with lock.resize set, then clear the lock while publication is delayed. ContainerHost invalidates on the lock change, but the desktop gets the old published item lock because the adapter only substitutes the truth lock inside the strip branch. Desktop resizeEdges emits no handles, even though dispatch and the host's permission filter already see the unlocked pane. The handles should return when the live resize permission changes.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: direct truth lock projection depends on strip selection
- confidence: sure

## Files read

src/history.ts
src/index.ts
src/internal-snapshot-registration.ts
src/layout-node-adapter.ts

<!-- done: 3 findings, files read: 4 -->
