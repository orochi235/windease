## A fixed-length binary view and a length-tracking view collapse into the same undo entry
- where: src/history.ts:140 (sameSnapshotSlots)
- scenario: With an 8-byte resizable ArrayBuffer whose maximum is 16, push a DataView created as `new DataView(buffer, 0, 8)`. In a transaction replace it with `new DataView(buffer, 0)` over an independently created equivalent buffer. The offsets, current lengths, and bytes match, so history skips the edit. A caller that grows the restored buffer to 16 bytes sees 8 bytes through the first view and 16 through the second. The two snapshots should be separate undo states. The existing history tests exercise resizable buffers and DataView snapshots.
- evidence: read
- severity: low
- fix:
- size: function
- cause: view comparison ignores whether its length tracks the buffer
- confidence: sure

## Ending a transaction throws when a saved DataView falls outside its resized buffer
- where: src/history.ts:140 (sameSnapshotSlots)
- scenario: The history tests use both resizable buffers and DataView snapshots. Create an 8-byte resizable buffer, make a DataView over bytes 4 through 7, then shrink the buffer to 4 bytes before capturing the snapshot. Push that view and end a transaction with an independently captured equivalent view. The comparator reads DataView.byteOffset first, which throws for the out-of-bounds view. Ending the transaction should handle the snapshot and keep the redo step when the two snapshots are unchanged.
- evidence: read
- severity: low
- fix:
- size: function
- cause: DataView bounds accessors are called without handling out-of-bounds views
- confidence: sure

## The public child adapter drops a previously drawn headless parent's strategy registry
- where: src/layout-node-adapter.ts:264 (insideOf)
- scenario: Use the public runStrategyForContainer helper to render a parent containing a group whose strategy ID is a custom alias for stripStrategy. Supply the alias only in that call's registry and give the group's visible child a minimum width. The headless layout receives that derived minimum on the group and records the parent's registry. Calling childToLayoutItem(store.published, group) afterward ignores the recorded registry because insideOf only falls back to a mounted host. Without the alias, derivedLimits finds no group strategy and drops the minimum. Both projections should reflect the group's child-derived minimum.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: registry fallback ignores the parent's headless layout
- confidence: sure

## History ignores a change to whether an error name is enumerable
- where: src/history.ts:199 (sameErrorValue)
- scenario: A caller snapshots an Error and replaces it during a transaction with an equivalent Error whose `name` was assigned to `'Error'` as an own property, as custom error wrappers do when normalizing an error's name. Keep the same stack text, as in the existing Error history tests. The value comparison sees the same name, message, and stack, and the property comparison excludes all three keys. History drops the edit even though `{ ...error }` now produces `{ name: 'Error' }` instead of an empty object.
- evidence: read
- severity: low
- fix:
- size: function
- cause: special Error field comparison ignores own enumerable properties
- confidence: sure

## A rolled-up drag dependency invalidates a trial even when it cannot affect any child
- where: src/layout-node-adapter.ts:622 (hasLockedStripDescendant)
- scenario: Hover over a target containing an attached nested strip of ordinary leaf panes in a store with no collapse policy and no extent-based withholding. The resize-lock projection reads the nested host's drag when it starts building the row. That read records a trial dependency, so publishing the drag to the nested host makes the next acceptance check rerun the drop trial even though the projection only reads the leaves' resize locks. This drag input should only be recorded when a child's projection can consult it.
- evidence: read
- severity: low
- fix:
- size: line
- cause: drag read precedes the collapse policy and child checks
- confidence: sure

## Files read

src/history.ts
src/index.ts
src/internal-snapshot-registration.ts
src/layout-node-adapter.ts

<!-- done: 5 findings, files read: 4 -->
