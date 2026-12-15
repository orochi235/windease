## Auto-unsplit projections keep placement keys the committed lift clears
- where: src/drop-departure.ts:33 (projectDeparture)
- scenario: A floating pane with placement `{ x: 120, y: 80 }` is the survivor of a two-child auto-unsplit group. Drag its sibling out and the projected survivor keeps those coordinates if the group has no coordinates of its own. The committed unsplit clears every survivor placement key except the pin handled by slot replacement, then applies the group's placement. The preview or destination policy can therefore evaluate a different position from the committed layout.
- evidence: read
- severity: medium
- fix: src/split.ts
- size: function
- cause: projected placement clears a fixed subset of the inner slot's keys
- confidence: sure

## Moving into an ancestor can bypass control of its parent's child order
- where: src/drop-departure.ts:9 (projectDeparture)
- scenario: A root with controlled child order contains an uncontrolled auto-unsplit strip whose only child is an auto-prune group. Drag the group's sole pane into the strip. The projection removes the empty inner group and stops at the destination, so `controlsDeparture` sees only a change inside the strip. The actual move prunes the inner group, then unsplits the destination strip and replaces it with the pane in the controlled root without calling the root's order callback.
- evidence: read
- severity: medium
- fix: src/dnd/controlledOrder.ts, src/layout-node-adapter.ts
- size: function
- cause: projection stops before settling a destination that also loses a child
- confidence: sure

## Hover projection scans unrelated source siblings on every acceptance check
- where: src/drop-departure.ts:18 (projectDeparture)
- scenario: Drag one pane out of a large auto-prune group over a small destination with `accepts.max` or `canAccept`. Every prospective acceptance check filters and allocates an array of all the source siblings, even though finding two survivors proves the source group stays. Hover cost grows with the source group even when the destination's prospective items are constant.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: full source-order filtering to distinguish zero, one, or multiple survivors
- confidence: sure

## Suspended locks make the projection remove groups the store keeps
- where: src/drop-departure.ts:15 (projectDeparture)
- scenario: A host runs a headless drag inside `store.withLocksSuspended` to bypass the source's move lock. The source is the only pane in a destroy-locked auto-prune group inside a controlled parent, and the destination is elsewhere. The projection treats the group as prunable and the controlled-order guard refuses the move. Store settlement checks the group's actual destroy lock even under suspension, so the move would leave the controlled parent's order intact. The automatic unsplit checks have the same mismatch for destroy, dragOut, and arrange locks.
- evidence: read
- severity: low
- fix:
- size: function
- cause: suspension-aware permission checks for automatic side effects
- confidence: sure

## Collapse policies can still see departing children in a prospective layout
- where: src/collapse.ts:120 (resolveCollapseFor)
- scenario: A policy reads `getNode(id)?.container?.childOrder` to keep a narrow rail for a container holding hidden panes and shut it entirely when it has no children. Drag the last visible pane from a non-pruning sidebar into the sidebar's parent. The preview skips the departing pane for the emptiness check, but the policy reads a child order still holding that pane and keeps a rail. The committed layout runs the same policy with an empty child order and shuts the sidebar.
- evidence: read
- severity: medium
- fix: src/layout-node-adapter.ts, src/dnd/DragEngine/accept/prospective.ts, src/split.ts
- size: design
- cause: departing ids affect the emptiness test but not the policy's node reader
- confidence: sure

## The custom child sort contract omits the pinned-child exception
- where: src/child-sort.ts:10 (ChildSort)
- scenario: A custom JSX sort uses the observed entries' declared order values to position an imperative child next to a pinned JSX child. The callback receives the pinned id in the full store order but receives no observed entry or declared order for it, and returning a different pin position has no effect. The public type and README promise the observed children and a final order. They should describe the callback's actual inputs and the slots reconciliation holds fixed.
- evidence: read
- severity: low
- fix: README.md
- size: line
- cause: public callback documentation omits the pin filtering and fixed slots
- confidence: sure

## Strict cell fit accepts a span clipped to the whole destination grid
- where: src/container-config.ts:43 (DropConfig.fit)
- scenario: Drag a pane with `placement.span.cols: 3` from a three-column grid to the vacant first cell of a grid with `cols: 2`, `rows: 2`, and `drop: { cell: true, fit: 'refuse' }`. Grid hit-testing compares the span available at the hovered cell with the span already clamped to the destination's full width. Both are two columns, so the drop succeeds and draws a clipped pane despite the strict fit setting.
- evidence: read
- severity: medium
- fix: src/layout/grid/strategy.ts
- size: function
- cause: strict fit compares two clamped spans
- confidence: sure

## Files read

src/child-sort.ts
src/close.ts
src/collapse.ts
src/constructors.ts
src/container-config.ts
src/drop-departure.ts

<!-- done: 7 findings, files read: 6 -->
