## A collapse policy sees the arriving pane's old grid cell
- where: src/collapse.ts:134 (liveCollapseProjection)
- scenario: Drag an empty container with a saved grid cell into a strip whose policy keeps cell-assigned containers open and collapses other empty containers → the admission pass changes the pane's parent in the record shown to the policy but still exposes its old cell. The prospective layout item and the committed move both clear that cell, so the admission check can use a different extent from the landed layout.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/accept/prospective.ts, src/layout-node-adapter.ts
- size: function
- cause: projected arrival records precede placement projection
- confidence: sure

## A promoted floating pane is measured with its pre-promotion preferred size
- where: src/drop-departure.ts:74 (projectPromotion)
- scenario: Float an auto-unsplitting two-tab group on a desktop at a size different from its remaining tab's preferred size, then drag the other tab out → the projected survivor inherits the group's placement but retains its own preferred size. Unsplit transfers the floating group's size to the survivor's hints when the group carries a float size record. Admission or preview using that projected survivor can measure the old size.
- evidence: read
- severity: medium
- fix: src/tear.ts, src/split.ts
- size: function
- cause: promotion projection omits float sizing transfer
- confidence: sure

## A split preview gives the collapse policy two different parent strategies
- where: src/collapse.ts:212 (resolveCollapseFor)
- scenario: Preview splitting an empty container onto a child of a grid. A policy checking the prospective parent's axis through `getNode(parentId)` sees the existing grid, while the same call's `parent` describes the new strip. After commit both reads describe the strip, so a policy keyed to the parent record can give the pane a different extent during preview.
- evidence: read
- severity: medium
- fix: src/layout-node-adapter.ts
- size: function
- cause: parent override does not project the parent record
- confidence: sure

## Strict cell fit can be configured with cell selection disabled
- where: src/container-config.ts:43 (DropConfig)
- scenario: Set `drop: { cell: false, fit: 'refuse' }` on a grid, or leave `cell` out while setting `fit`. Both configurations typecheck, but the React bindings only install the required-cell guard when cell selection is enabled. A drop can proceed as a normal insertion even though the declared fit option says it requires a valid cell and room for the requested span.
- evidence: read
- severity: low
- size: design
- cause: fit option independent of cell selection
- confidence: sure

## Files read

src/child-sort.ts
src/close.ts
src/collapse.ts
src/constructors.ts
src/container-config.ts
src/drop-departure.ts

<!-- done: 4 findings, files read: 6 -->
