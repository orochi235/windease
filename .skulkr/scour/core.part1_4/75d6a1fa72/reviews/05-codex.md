## A grid drop descriptor can be reused as a stored cell and reverse its placement behavior

- where: src/layout-types.ts:88 (LayoutPlacement)
- scenario: Use the result of gridStrategy.cellAt when targeting a flowed pane in a compact grid. The result can be { col: 0, row: 1, flowBefore: 'b' }. Assigning it to a LayoutItem's placement.cell typechecks, but grid layout treats it as an explicit reservation at (0, 1). The same descriptor in a preview inserts before b in child order without reserving a cell. The stored-cell type should refuse the insertion descriptor.
- evidence: read
- severity: medium
- fix: src/layout/grid/cells.ts, src/layout/grid/drop.ts, src/layout/grid/strategy.ts, src/layout/preview-items.ts, src/dnd/DragEngine/commit/plan.ts
- size: design
- cause: shared type for persisted cells and drop instructions
- confidence: sure

## The affordance contract misidentifies which handles write a child's size

- where: src/layout-types.ts:291 (Affordance.childId)
- scenario: A custom host uses the documented presence of childId to identify a resize that writes one pane's stored size. A desktop title-band drag carries childId but writes x/y. A strip neighbor gutter carries childId but can resize both neighbors. The field identifies an associated pane and cannot tell the host which sizes the gesture writes.
- evidence: read
- severity: low
- fix: none
- size: line
- cause: outdated description of affordance ownership
- confidence: sure

## The layout preview contract omits that hosted cross-container arrivals are already in items

- where: src/layout-types.ts:677 (LayoutStrategyHooks.layout)
- scenario: A custom strategy inserts a ghost into items when preview is present and reorder is false, following the documented distinction that the host pre-splices reorders. On an accepted cross-container drag, ContainerHost instead lays out the trial's destination children, with the incoming pane already in items and reorder false. The strategy can allocate a slot twice for that pane even though the committed layout allocates one. Hosted previews need to document the already-applied order, including for arrivals.
- evidence: read
- severity: medium
- fix: none
- size: line
- cause: preview documentation predates trial-backed layout
- confidence: sure

## Files read

src/layout-types.ts
src/lock.ts
src/machines/focus.ts
src/machines/lifecycle.ts
src/machines/transit.ts

<!-- done: 3 findings, files read: 5 -->
