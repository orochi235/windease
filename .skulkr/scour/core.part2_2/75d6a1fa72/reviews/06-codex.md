## Config equality discards changes to shared option objects
- where: src/same-config.ts:150 (configComparator)
- scenario: A custom strategy groups panes by shared group descriptor objects using a Map keyed by the descriptors. Updating its config from two entries sharing one descriptor to two independent descriptors with the same fields should split the group. The comparator checks each pair's fields separately and reports equality, so updateContainerConfig retains the old grouping. The configuration itself needs only ordinary JSON-safe objects and arrays.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: no consistent correspondence between compared object references
- confidence: sure

## Split preview snapshots leave mutable option values live when also used as collection keys
- where: src/same-config.ts:73 (snapshotConfig)
- scenario: A hand-set split preview supplies a custom strategy's options with a shared descriptor such as `{ width: 120 }` and a Map keyed by that descriptor. After the preview renders, the caller changes the width to 180 and sets the preview again at the same cursor. The saved config still points to the original descriptor, so sameHandDrop reports equality and skips invalidating the already rendered preview. An ordinary descriptor with the same width field is snapshotted correctly when it is absent from the Map.
- evidence: read
- severity: low
- fix: src/container-host/inputs.ts
- size: design
- cause: identity preservation skips sampling observable key contents
- confidence: sure

## Headless layout accepts a branded screen point as a layout pointer
- where: src/run-strategy.ts:48 (runStrategyForContainer)
- scenario: A canvas host uses screenPoint(event) and passes it as the pointer to a headless strip with the swell pass. With the strip drawn away from the viewport origin or at a different scale, the pass swells the wrong panes. The argument type drops the coordinate brand that the layout input otherwise uses to catch this error.
- evidence: read
- severity: low
- fix:
- size: design
- cause: unbranded pointer parameter
- confidence: sure

## Page-coordinate conversion reads the browser window from core
- where: src/space.ts:118 (toPage)
- scenario: When React publishes a root pane's focus box, usePublishGeometry passes the owning browser window directly to toPage. The core helper reads Window.scrollX and Window.scrollY from that DOM object. The adapter can supply sampled offsets so the core performs only coordinate arithmetic.
- evidence: read
- severity: low
- fix: src/react/focus/usePublishGeometry.ts
- size: line
- cause: browser scroll sampling lives in the coordinate converter
- confidence: sure

## Undrawn strips can report a capacity-excluded zoom target as collapsed and droppable
- where: src/showing.ts:432 (askHost)
- scenario: A headless strip has an ordinary first pane, a collapsed second pane, and config `{ maxItems: 1, zoom: secondId }`. The strip ignores zoom on a collapsed target and its capacity excludes the second pane. Visibility probing removes collapse from that pane and thereby activates its zoom, classifying it as collapsed and droppable. With a viewport, the same branch correctly reports it unplaced.
- evidence: read
- severity: medium
- fix: src/layout/strip/strategy.ts
- size: function
- cause: probing capacity changes whether zoom is active
- confidence: sure

## Headless drag hit-testing rescans the entire strip for every collapsed pane
- where: src/showing.ts:432 (askHost)
- scenario: A headless drag host registers bounds for a pane in a strip containing many empty docks held at zero by the collapse policy. Each pointer sample that checks the pane's branch builds one replacement array and reruns shownChildren across the entire strip per collapsed sibling. The resulting quadratic work recurs even when the policy gives an unchanged answer, since a collapse policy disables the memo.
- evidence: read
- severity: medium
- fix: src/layout/strip/strategy.ts
- size: design
- cause: one full-row probe per collapsed child
- confidence: sure

## Wrapping a turned pane expands its slot past its old cross-axis cap
- where: src/split-fit.ts:94 (replacementSizingHints)
- scenario: In a horizontal strip with centered cross alignment and at least 120px of cross space, a pane with preferred size 120×60, turn 90°, fixed width 60, and max height 70 occupies a 60×70 slot. Splitting it vertically adds an uncapped pane. Its wrapper keeps the 60px width and derives an aspect from the uncapped 60×120 footprint, so the same slot becomes 60×120 and shifts vertically. The new column has no aggregate height cap because the new pane is uncapped. The wrapper should carry the existing slot shape.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: aspect uses uncapped cross extent even when the slot was measured
- confidence: sure

## Splitting a turned pane under Warp applies the deformation twice to its slot proportions
- where: src/split-fit.ts:94 (replacementSizingHints)
- scenario: A centered strip is wrapped in a Warp pass that doubles horizontal coordinates and widths. A turned pane with a 60×120 intrinsic footprint and a fixed flat width of 100 draws at 200×120 after the pass. Splitting it vertically captures the drawn width of 200 and uses it to set the new wrapper's aspect. The base strip still assigns 100px of flat width, so the new wrapper is 60px high, and the Warp pass still doubles its width. The old slot was 120px high.
- evidence: read
- severity: medium
- fix: src/store/replace-slot.ts
- size: function
- cause: post-Warp width used to derive a pre-Warp aspect
- confidence: sure

## Wrapping a turned pane on an inactive page loses its slot footprint
- where: src/split-fit.ts:23 (rowOf)
- scenario: An assigned pager wraps a horizontal strip with fill off. A pane on page 1 has preferred size 120×60 and a 90° turn. Split it vertically while page 0 is shown, then switch to page 1. The replacement takes a 120px preferred width because rowOf only recognizes membership in the current page's row. The same pane would have reserved 60px on page 1 before the split.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: current page admission used to infer the slot's sizing strategy
- confidence: sure

## Visibility can use another host's strategy to project nested resize locks
- where: src/showing.ts:228 (askHost)
- scenario: Two views draw the same parent. One draws a custom row that leaves panes with inherited resize locks out of its layout. The newer view uses a stack and filters the pane in question out. For a pane containing a locked descendant along the row's resize axis, the row host's actual layout gets the inherited lock and withholds it. askHost builds that host's items without supplying its strategy, so layoutRow resolves the parent through the default stack view, omits the inherited lock and reports the pane open.
- evidence: read
- severity: low
- fix:
- size: function
- cause: row adapter receives no strategy for the host being queried
- confidence: sure

## Files read

src/response-limit.ts
src/run-strategy.ts
src/same-config.ts
src/showing.ts
src/space.ts
src/split-fit.ts
src/split-types.ts

<!-- done: 10 findings, files read: 7 -->
