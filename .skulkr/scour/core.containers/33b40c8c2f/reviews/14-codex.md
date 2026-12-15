## Projected unsplit carries placement keys the commit clears
- where: src/drop-departure.ts:33 (projectDeparture)
- scenario: In an auto-unsplitting group, give the surviving pane a placement such as `{ floating: true, x: 40, y: 60 }` and leave those keys unset on the group. Drag its sibling out so the survivor is promoted into a parent running the floating strategy. The drop projection promotes a floating pane, while the committed unsplit clears the survivor's old placement and gives it the group's slot placement, so the pane actually tiles.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: projected merge preserves child keys instead of replacing slot placement
- confidence: sure

## A drop can rewrite a controlled grandparent through an unprojected unsplit
- where: src/drop-departure.ts:9 (projectDeparture)
- scenario: A controlled root contains an uncontrolled auto-unsplitting group G whose only child is an auto-pruning group P containing pane A. Drop A directly into G. The projection stops at G, so controlsDeparture only sees P removed from the destination and permits the drop. The store inserts A, prunes P, then unsplits G because A is its sole remaining child. The controlled root's child order changes from G to A without its order callback.
- evidence: read
- severity: medium
- fix: src/dnd/controlledOrder.ts
- size: function
- cause: departure projection stops at the destination before accounting for its arrival and child removal
- confidence: sure

## Departure projection ignores locks that still block automatic coalescing
- where: src/drop-departure.ts:15 (projectDeparture)
- scenario: A root configured with `accepts: { max: 2 }` contains a visible sibling and a visible auto-pruning group G. G has a destroy lock and holds pane A. An imperative host runs the drag engine's drop into the root with locks suspended. The projection removes G and predicts two visible children, so the capacity check passes. The committed move keeps G because automatic pruning checks the raw destroy lock, leaving three visible children. The same lookup masks the locks that prevent automatic unsplit.
- evidence: read
- severity: low
- fix: src/store/move/settle.ts
- size: function
- cause: suspendable permission lookup for an unsuspendable side effect
- confidence: sure

## A collapse policy sees a departing visible child through its projected reader
- where: src/collapse.ts:120 (resolveCollapseFor)
- scenario: A policy returns a 24px reopen rail for an empty group with any remaining child and zero for a group with no children. Drag the group's sole visible pane away. Preview resolution ignores that pane when deciding to consult the policy, but getNode still yields the original childOrder. The policy returns 24px in preview and zero after commit. The reader should expose the same projected children that made the group eligible for the policy.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: departure filter used for eligibility only
- confidence: sure

## Grid cell fit refusal can be declared without enabling cell drops
- where: src/container-config.ts:41 (DropConfig)
- scenario: A host configures a grid with the typed option `drop: { fit: 'refuse' }`, or combines it with `cell: false`. Both React container paths skip cell resolution and accept ordinary index drops, leaving the fit rule unused. The type can require an enabled cell mode wherever fit is specified.
- evidence: read
- severity: low
- fix:
- size: design
- cause: independent fields describe a dependent option
- confidence: sure

## Files read

src/child-sort.ts
src/close.ts
src/collapse.ts
src/constructors.ts
src/container-config.ts
src/drop-departure.ts

<!-- done: 5 findings, files read: 6 -->
