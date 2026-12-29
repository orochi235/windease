## Canceling a resize overwrites an intervening host resize
- where: src/drag-log.ts:44 (note)
- scenario: A seam drag writes an uncontrolled pane's size from 100 to 120. A placement-change listener or another host action sets it to 150 while the drag is active. Another pointer sample writes 160. Escape sees the current value match 160 and restores 100, discarding the host's 150. Cancel should roll back the drag's latest write to 150, the last value owned by the host.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: coalescing writes without checking continuity
- confidence: sure

## Canceling a grid column resize leaves the resized columns in place after a host row update
- where: src/drag-log.ts:159 (undoDrag)
- scenario: Drag a grid column track seam, then update only the row sizes through `updateContainerConfig(id, { tracks: { ...currentTracks, rows: newRows } })` before canceling. The log compares the entire tracks object, sees the separate row edit and restores neither axis. The canceled column widths remain in the store even though only the rows were edited by the host.
- evidence: read
- severity: medium
- fix: src/layout/grid/resize.ts
- size: design
- cause: rollback tracks a compound config key as one write
- confidence: sure

## Departure projection renames a child against the wrong strategy state
- where: src/collapse.ts:267 (replacementRename)
- scenario: A headless parent is drawn through `runStrategyForContainer` with caller-held state and no persisted state. Its custom `renameChild` publishes a config patch when the departing group's ID appears in that state. Moving a pane out of an auto-unsplit group calls the hook with the drawn state via `captureRow`, so the patch applies. A collapse policy consulting that parent's projected config sees the hook run against freshly seeded state instead and can choose a different extent.
- evidence: read
- severity: low
- fix: src/store/replace-slot.ts
- size: function
- cause: projected rename bypasses the drawn state lookup
- confidence: sure

## The measured client clip and layout content origin disagree at fractional borders
- where: src/element-frame.ts:85 (clientBox)
- scenario: Give a drop target a fractional computed left border, for example a 1.5px border on a 2x display, and put a child flush against the inside edge. `toLayout` and `toScreen` use the actual fractional inset, while the client clip used by `DragController` starts at the rounded integer `clientLeft`. The hit region starts on a different edge from the rendered content, with an ancestor scale magnifying the difference.
- evidence: read
- severity: low
- fix:
- size: function
- cause: inconsistent client inset measurements
- confidence: sure

## Split flow previews can overstate fragmented child bounds at a 45-degree turn
- where: src/element-frame.ts:174 (elementFrame.rectOf)
- scenario: Put a block child across multiple columns inside a flow container rotated by 45 degrees and start a split preview on the child. Each fragment's screen bounding rectangle has lost the individual width and height, and `fragmentBoxSizes` cannot use the wrapped-inline fallback for a block. Inverting each screen bounding rectangle treats its empty corners as part of the fragment. The split shade uses the resulting oversized union in `FlowSplitPreview`.
- evidence: read
- severity: low
- fix: src/view-dom.ts
- size: function
- cause: inverse transform applied to flattened fragment bounds
- confidence: sure

## Canceling a controlled resize overwrites a newer size chosen by the owner
- where: src/drag-log.ts:149 (undoDrag)
- scenario: A panel's placement owner applies a seam proposal of 120px, then sets the pane to 150px from another UI action before pointer cancellation. The controlled pane's log sets `handedOff`, so cancellation sends the original 100px back even though the live value no longer matches the drag's 120px. An owner that applies the cancellation callback loses its newer size.
- evidence: read
- severity: medium
- fix: src/container-host/placement.ts
- size: design
- cause: controlled rollback skips the live value check
- confidence: sure

## The documented visible-child limit excludes host-filtered children
- where: src/container-config.ts:22 (AcceptsConfig)
- scenario: Register a visible pane that the destination host's `includeChild` filters out, set `accepts: { max: 1 }`, then drag a visible pane into it. The acceptance check counts only the filtered layout items plus the arrival, so two children with visible lifecycle state can sit in a container whose public config says it refuses that drop.
- evidence: read
- severity: low
- fix: docs/concepts.md, src/dnd/DragEngine/accept/check.ts
- size: function
- cause: documented child count differs from layout item count
- confidence: sure

## Promotion projection omits placement written by a float hook
- where: src/drop-departure.ts:100 (projectPromotion)
- scenario: An attached floating strategy stores the coordinates returned by its `float.place` hook in placement, supplies a `release` hook, and has no `renameChild` hook. Its hook can use the incoming ID to snap the replacement to that pane's allowed position. Moving one child out of an auto-unsplit group commits that placement for the survivor via `captureSlot.transfer`. The projected survivor only gets the group's original placement, so a collapse policy reading the promoted empty survivor's coordinate through `getNode` can choose a different extent.
- evidence: read
- severity: low
- fix: src/store/replace-slot.ts, src/tear/wrap.ts
- size: design
- cause: promotion projection omits the float slot transfer
- confidence: sure

## Files read

src/child-sort.ts
src/close.ts
src/collapse.ts
src/constructors.ts
src/container-config.ts
src/drag-log.ts
src/drop-departure.ts
src/element-frame.ts

<!-- done: 8 findings, files read: 8 -->
