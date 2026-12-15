## Auto-unsplit projection retains placement keys that the committed unsplit clears
- where: src/drop-departure.ts:33 (projectDeparture)
- scenario: Put two children in an auto-unsplit group inside a desktop, give the group no `x` or `y`, and give the survivor `placement: { x: 120, y: 80 }` from its old parent. Drag the other child onto the desktop. The prospective desktop items retain the survivor's old coordinates, so a custom accept policy inspecting those items sees a positioned window. The committed single-child unsplit clears all survivor placement keys absent from the group's placement, so desktop applies its default position.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: projection clears a fixed list of placement keys while unsplit replaces the entire bag
- confidence: sure

## A drop can dissolve its destination and rewrite a controlled ancestor
- where: src/drop-departure.ts:8 (projectDeparture)
- scenario: A controlled root contains an auto-unsplit destination whose only child is an auto-prune group holding one visible panel. Drop the panel directly into the destination. The projection stops at the destination, so `controlsDeparture` sees only a change inside it and allows the drop. The move adds the panel, prunes the emptied group, and then unsplits the destination with the panel as its sole survivor. The controlled root's child ID changes without a callback.
- evidence: read
- severity: medium
- fix: src/dnd/controlledOrder.ts, src/dnd/DragEngine/accept/prospective.ts
- size: design
- cause: destination excluded from coalescing projection even when pruning removes one of its children
- confidence: sure

## Cell fit can be enabled in config while cell selection is disabled
- where: src/container-config.ts:43 (DropConfig)
- scenario: Set `drop: { cell: false, fit: 'refuse' }` on a grid. The type accepts the conflicting options and both React container paths silently omit the fit guard. Dropping a pane whose span exceeds the grid can still take the ordinary insert path and get its span clipped. Constrain `fit` to the cell-enabled variants so the conflict is caught when the config is written.
- evidence: read
- severity: low
- fix:
- size: design
- cause: fit option independent of the cell selection mode in the type
- confidence: sure

## Files read

src/child-sort.ts
src/close.ts
src/collapse.ts
src/constructors.ts
src/container-config.ts
src/drop-departure.ts

<!-- done: 3 findings, files read: 6 -->
