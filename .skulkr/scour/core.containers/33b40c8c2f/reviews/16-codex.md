## Departure projection carries survivor placement that automatic unsplit clears
- where: src/drop-departure.ts:47 (projectDeparture)
- scenario: An auto-unsplitting group contains two panes. Its survivor has placement `sticky: true` inside the group, and the group occupies a normal slot in a scrolling strip. Drag the other pane out. The projected survivor inherits the group's placement but also keeps its own `sticky`, so prospective layout treats it as a sticky pane. The committed unsplit clears the survivor's previous placement and gives it only the group's slot placement, so the pane scrolls with the strip.
- evidence: read
- severity: medium
- size: function
- cause: partial clearing of placement in the projection
- confidence: sure

## Departure projection ignores locks that still prevent automatic coalescing
- where: src/drop-departure.ts:15 (projectDeparture)
- scenario: A host applies a keyboard reparent using `applyMove` inside `withLocksSuspended`. The source is the last child of an auto-pruning group with `lock.destroy`, and the group's parent has an order control. The move is refused as a rewrite of that controlled parent because the projection marks the empty group as removed. The actual store move would leave the empty group in its slot because settlement checks the raw destroy lock. Automatic unsplit has the same mismatch for the group's destroy and dragOut locks and its parent's arrange lock.
- evidence: read
- severity: low
- size: function
- cause: projection reads suspendable lock checks for automatic side effects
- confidence: sure

## A drop can dissolve its own destination and bypass the outer order control
- where: src/drop-departure.ts:9 (projectDeparture)
- scenario: A controlled outer strip contains an auto-unsplitting group whose sole child is an auto-pruning inner group with one pane. Drag that pane into the auto-unsplitting group using its ordinary insert target. The projection prunes the inner group and stops at the destination, so the drag's departure guard allows the drop without notifying the outer order owner. The real move inserts the pane before settlement. Pruning the inner group then leaves the destination with exactly one child, so the destination unsplits and replaces itself with that pane in the controlled strip.
- evidence: read
- severity: medium
- fix: src/dnd/controlledOrder.ts, src/layout-node-adapter.ts
- size: function
- cause: departure walk stops before settling the destination's net child count
- confidence: sure

## DropConfig permits a cell fit rule without enabling cell drops
- where: src/container-config.ts:43 (DropConfig)
- scenario: A caller configures a grid with `drop: { cell: false, fit: 'refuse' }` to disable cell placement while retaining a refusal rule, or sets `fit: 'refuse'` alone assuming it enables strict cell drops. Both typecheck, but the bindings only pass the refusal rule with `cell: true` or `cell: 'displace'`, so a drop over an invalid cell can insert normally. The type should require active cell selection when a fit rule is present.
- evidence: read
- severity: low
- size: design
- cause: cell-dependent option modeled as an independent field
- confidence: sure

## Files read

src/child-sort.ts
src/close.ts
src/collapse.ts
src/constructors.ts
src/container-config.ts
src/drop-departure.ts

<!-- done: 4 findings, files read: 6 -->
