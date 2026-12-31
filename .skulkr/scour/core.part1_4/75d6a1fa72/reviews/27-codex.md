## History skips a change in which retained object is a Map key
- where: src/history.ts:45 (SnapshotPairs.keepIdentities)
- scenario: Keep two distinct pane objects A and B with identical fields. Start with { active: A, inactive: B, labels: new Map([[A, 'red']]) } and end the transaction with { active: B, inactive: A, labels: new Map([[B, 'red']]) }. A caller holding A now gets undefined from labels.get(A), but the comparison maps A to B and B to A and skips the undo step. Both objects are retained in both snapshots. The identity check only intersects objects that are keys in both snapshots, missing keys promoted from or demoted to ordinary properties.
- evidence: read
- severity: medium
- size: function
- cause: retained identity checked only in matching lookup roles
- confidence: sure

## History equates length-tracking and fixed-length views over resizable buffers
- where: src/history.ts:144 (sameSnapshotSlots)
- scenario: Over a resizable four-byte buffer, replace new Uint8Array(buffer) with new Uint8Array(buffer, 0, 4), and finish a history transaction. The current offset, length, buffer and bytes match, so history skips the change. A restored copy whose buffer is grown to eight bytes exposes eight elements in the first case and four in the second, so these views restore different behavior.
- evidence: read
- severity: low
- size: design
- cause: view length mode omitted from comparison
- confidence: sure

## A minimized window's old rotation can disable its icon-strip seam
- where: src/layout-node-adapter.ts:354 (stripOver)
- scenario: Use desktopStrategy(stripStrategy) with horizontal icons. Minimize a turned container window to an icon beside another icon. The minimized container hosts a vertical strip in unplaced mode, with a resize-locked second pane that does not fit the icon's height. Desktop projects the window to an unturned icon, so moving the horizontal icon seam cannot make room for the locked pane. The adapter keeps only the IDs from the wrapper projection and passes the original turned window to the coupling test. The test treats both axes as movable, skips the viewport check and lets the unplaced pane disable the seam.
- evidence: read
- severity: medium
- size: function
- cause: wrapper-projected item discarded before checking axis coupling
- confidence: sure

## History can throw while comparing an out-of-bounds DataView
- where: src/history.ts:143 (sameSnapshotSlots)
- scenario: Create a DataView over the latter half of a resizable buffer, then shrink the buffer before saving the view in a history entry. Finish a later transaction with that same view and changed data after it. The view's byteOffset and byteLength accessors throw while it is out of bounds, so endTransaction aborts without recording the changed data. The snapshot and its view can stay untouched throughout the transaction.
- evidence: read
- severity: low
- size: function
- cause: DataView extent accessors assumed to succeed
- confidence: sure

## History skips changes to an Error's enumerable fields
- where: src/history.ts:199 (sameErrorValue)
- scenario: Take two Errors with the same message and stack, and give the second an explicit own Error name, such as with Object.assign(error, { name: 'Error' }). Object.keys and JSON serialization now include name on the second snapshot. The Error-specific comparison sees the same name value from the prototype and the own property, and the property comparison ignores name, so the change creates no undo step.
- evidence: read
- severity: low
- size: function
- cause: Error slot comparison ignores property visibility
- confidence: sure

## Files read

src/history.ts
src/index.ts
src/internal-snapshot-registration.ts
src/layout-node-adapter.ts

<!-- done: 5 findings, files read: 4 -->
