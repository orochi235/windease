## The destroy-lock helper accepts a store whose reads describe different trees
- where: src/lock.ts:73 (destroyBlockedBy)
- scenario: A host passes its throttled Store directly to destroyBlockedBy before enabling a group’s Close action. A locked pane has just moved into the group while publication is held. The call typechecks, but getNode walks the group's published child order and isLocked checks truth. The helper returns null even though unregisterNode rejects the same close because of that pane.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: structural parameter omits the view discriminator
- confidence: sure

## The documented preview order has no effect in direct layouts
- where: src/layout-types.ts:386 (LayoutPreview.insertOrder)
- scenario: A headless caller previews an incoming pane in a grid and supplies the full order produced by pin preservation, with existing panes rearranged around a pinned slot. Grid's preview inserts the missing pane at insertIndex and keeps every existing pane in its old relative order. Supplying insertOrder produces the same placements as omitting it, so the preview can show different cells from the settled order.
- evidence: read
- severity: low
- fix: src/layout/preview-items.ts
- size: function
- cause: preview order is never consumed
- confidence: sure

## The strategy contract describes a second insertion after the host has inserted the arrival
- where: src/layout-types.ts:681 (LayoutStrategyHooks.layout)
- scenario: A custom strategy follows the layout hook's preview instructions by inserting an incoming pane at preview.insertIndex. ContainerHost first runs the drop trial, then hands the strategy the trial's items, including that pane, along with a landed preview that still has insertIndex. Following the hook's insertion instructions gives the pane two slots and shifts the following panes. Host previews need to document that the row is settled for arrivals as well as reorders.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: insertion contract omits the settled host path
- confidence: sure

## Files read
src/layout-types.ts
src/lock.ts
src/machines/focus.ts
src/machines/lifecycle.ts
src/machines/transit.ts

<!-- done: 3 findings, files read: 5 -->
