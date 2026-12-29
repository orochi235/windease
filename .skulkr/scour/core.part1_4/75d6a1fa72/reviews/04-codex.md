## The layout hook tells custom strategies to splice arrivals the host already inserted
- where: src/layout-types.ts:677 (LayoutStrategyHooks.layout)
- scenario: A custom row follows the hook's instructions and splices the incoming pane into its local layout list at the specified index, or appends it when no index is present. In a ContainerHost preview of a cross-parent drop, outcome-preview.ts supplies the post-drop items with that pane already in its final slot and passes only insertId and cursor as the preview hint. The custom row lays out an extra pane or moves the existing pane to the end, so the preview differs from the commit. The hook needs to document that host previews supply the post-drop items, including arrivals.
- evidence: read
- severity: medium
- size: line
- cause: pre-trial preview instructions on the post-trial layout hook
- confidence: sure

## A persisted grid cell accepts a flow insertion directive it cannot honor
- where: src/layout-types.ts:88 (LayoutPlacement)
- scenario: A caller constructing a grid LayoutItem sets placement.cell to { col: 1, row: 0, flowBefore: 'other' } to put it before a flowed pane without reserving a cell, as LayoutCell describes. Grid packing reserves column 1 because it reads the coordinate and never consumes flowBefore on stored placement. The drag commit interprets the same shape as an ordinary order insertion with no reserved cell. The placement type should reject a drop-only directive.
- evidence: read
- severity: low
- size: design
- cause: stored coordinates and drop instructions share a type
- confidence: sure

## Registering a strategy can bypass its required initial state
- where: src/layout-types.ts:177 (StrategyRegistry)
- scenario: A caller writes a custom strategy with a layout method that takes the usual layout fields and a concrete state such as { widths: number[] }, and registers the object directly without explicitly annotating it as LayoutStrategy for that state. Method parameter bivariance lets it satisfy LayoutStrategy<unknown, string, unknown>, where SeedsState requires no hook. In a fresh container strategyStateFor returns undefined, and the first layout throws when it reads state.widths. The registration boundary should enforce the seed requirement before erasing the concrete state type.
- evidence: read
- severity: medium
- fix: src/react/strategies.tsx, src/throttle/policy.ts
- size: design
- cause: seed requirement is checked after state type erasure
- confidence: likely

## The float placement hook accepts a screen point where it needs a layout point
- where: src/layout-types.ts:852 (FloatHook.place)
- scenario: A host implementing its own desktop drop calls desktopStrategy().float.place with the result of screenPoint(event) and persists the returned placement. The call typechecks because at only asks for x and y. A drop at screen x=300 over a container starting at screen x=200 and scaled to 2 should write local x=50. The desktop hook copies 300 into placement.x. The hook should use LayoutPoint so a branded screen point requires conversion first.
- evidence: read
- severity: low
- size: design
- cause: float target coordinates lack the layout space brand
- confidence: sure

## The childId contract identifies grid span handles as pixel-size writers
- where: src/layout-types.ts:291 (Affordance.childId)
- scenario: A headless grid host reads childId on a resizable grid cell and watches that child's placement.size to persist the result, following the field documentation. Grid's single-child affordance identifies the child but adjusts placement.span, so the host misses the resize. The field needs to document the associated child independently of which placement keys the strategy writes.
- evidence: read
- severity: low
- size: line
- cause: child association documented as a specific placement write
- confidence: sure

## Files read

src/layout-types.ts
src/lock.ts
src/machines/focus.ts
src/machines/lifecycle.ts
src/machines/transit.ts

<!-- done: 5 findings, files read: 5 -->
