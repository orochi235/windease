## Fractional affordance depths collapse and can reverse which control receives a pointer
- where: src/paint-rank.ts:35 (placedPaint)
- scenario: A custom strategy renders two overlapping click affordances at z=0.25 and z=0.75, in higher-first array order, over a pane at z=0. The generic Container passes both to presetAffordances, which uses the returned affordanceDepth and gives both z-index 0. The later, lower control paints on top and receives the click. The higher control should paint on top regardless of array order. The fractional-pane branch also collapses distinct control depths when they lie between the same two panes.
- evidence: read
- severity: medium
- size: function
- cause: depth mapping reserves layers only for panes
- confidence: sure

## Flattening a wrapper can let a live nested option override a newly active declaration
- where: src/reconcile.ts:294 (scopedConfigPatch)
- scenario: A desktop wrapping grid has the declaration { cols: 2, inner: {} }. While nested options are active, the host updates the live config to { cols: 2, inner: { cols: 3 } }. The next declaration removes inner and keeps cols: 2, making the previously dormant declaration active. The flattening patch first copies cols: 3 out of live inner, then considers the declared cols: 2 unchanged against beforeOuter and emits no correction. The grid still has three columns.
- evidence: read
- severity: medium
- size: function
- cause: flattening diffs against previously dormant outer declarations
- confidence: sure

## A split preview loses the starting offset of a stateful regex option
- where: src/same-config.ts:40 (snapshotConfig)
- scenario: A host sets a split preview with a custom strip config containing a sticky regex whose lastIndex points to the start of a selected token. The strategy uses the pattern and offset as read-only inputs to its own matcher. ContainerHost.setPreview snapshots that config using new RegExp(value), which resets the offset to zero, so the preview matches a different token than the supplied config. Changing just the offset on a later preview is also ignored by sameConfig.
- evidence: read
- severity: low
- size: line
- cause: regex cloning and equality omit lastIndex
- confidence: sure

## Headless keyboard navigation drops the collapse inputs used to draw the layout
- where: src/run-strategy.ts:61 (runStrategyForContainer)
- scenario: A headless host supplies drag to runStrategyForContainer with a collapse policy that opens an empty focusable container while a compatible pane is dragged over it. The layout receives the drag-aware item and draws the open container. The helper records the viewport, measurements and pointer for keyboard navigation but omits drag. The visibility query in src/focus/strategy-visibility.ts gets drag only from an attached ContainerHost when navigation supplies no explicit override. A headless navigator using geometry from the drawn layout can therefore reject the open container as collapsed.
- evidence: read
- severity: low
- fix: src/focus/strategy-visibility.ts
- size: function
- cause: recorded headless layout inputs omit drag
- confidence: sure

## Files read

src/layout-types.ts
src/lock.ts
src/machines/focus.ts
src/machines/lifecycle.ts
src/machines/transit.ts
src/move.ts
src/node.ts
src/paint-rank.ts
src/pinning.ts
src/pixel-ratio.ts
src/policies.ts
src/preview-outcome.ts
src/reconcile.ts
src/run-strategy.ts
src/same-config.ts
src/space.ts

<!-- done: 4 findings, files read: 16 -->
