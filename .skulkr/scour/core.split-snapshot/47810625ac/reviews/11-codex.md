## Strict grid split admits panes on tracks smaller than their floors
- where: src/split-fit.ts:75 (gridShortfall)
- scenario: Strictly split a root into two grid panes in a 300px-wide box with two columns, `tracks: { cols: [50, { share: 1 }] }` and a 100px minimum width. The uniform calculation needs 200px and admits the split, but the first pane draws at 50px. Admission should check the actual tracks each pane spans.
- evidence: read
- severity: medium
- fix: src/split.ts, src/layout/grid/geometry.ts
- size: function
- cause: admission assumes uniform tracks
- confidence: sure

## Strict strip splits can succeed while overflow capacity withholds a pane
- where: src/split.ts:516 (assertSplitFits)
- scenario: Wrap a pane with a strict x split in a 150px slot using `fill: false`, `defaultItemSize: 100`, `overflowMode: 'unplaced'` and 60px pane floors. Admission budgets 120px, but strip admits panes using their 100px intrinsic extents and withholds the second. The same floor-only check in `assertSplitIntoFits` admits the equivalent two-pane split.
- evidence: read
- severity: medium
- size: function
- cause: admission omits strip's intrinsic size capacity pass
- confidence: sure

## Flatten silently discards the supplied split config
- where: src/split-types.ts:32 (SplitInput)
- scenario: Request an x split with `config: { gap: 12 }` under an x strip with zero gap. The new panel flattens into that strip and the gap stays zero. The same request under a y strip creates a wrapper and applies the gap. The declared options should express whether the caller requires a wrapper to apply its config.
- evidence: read
- severity: low
- fix: src/split.ts
- size: design
- cause: config applies only when the implicit mode writes a container
- confidence: sure

## Strict both-axis root split can leave new columns below their width floors
- where: src/split.ts:426 (assertSplitFits)
- scenario: A 300px root strip contains one pane with a preferred width of 240px but no minimum. Reconfigure it with a strict 2×2 split and an 80px minimum width for each new pane. Admission counts the retained pane as 0px and each new column as 80px. The actual filled strip honors the retained preference and gives each unhinted column 30px, so the new panes cannot draw at their 80px cross-axis floor.
- evidence: read
- severity: medium
- size: function
- cause: filled outer row does not reserve column floors or check its resulting column widths
- confidence: sure

## Strict root strip split can succeed with every new pane withheld by zoom
- where: src/split.ts:510 (assertSplitFits)
- scenario: Strictly split a root strip whose config zooms an existing visible pane. On a wide enough viewport the floor and count checks succeed. Reconfigure preserves zoom, so the layout keeps showing only the old pane. This should refuse before mutation, as strict flatten already does in the same situation.
- evidence: read
- severity: medium
- size: function
- cause: zoom admission check is confined to flatten mode
- confidence: sure

## Strict root strip split rejects fixed pixel requests that strip could shrink
- where: src/split.ts:349 (retainedFloors)
- scenario: In a 300px root strip, an existing pane requests 280px via placement.size with a 100px minimum. Strictly add a pane with a 100px minimum. Admission demands 380px; strip reserves 100px for the new pane and can shrink the old one to 200px, above its own floor.
- evidence: read
- severity: medium
- size: function
- cause: compressible pixel request counted as a minimum
- confidence: sure

## Wrapping a zoomed stack tab loses its zoom selection
- where: src/split.ts:678 (selectedSlot)
- scenario: In a stack with visible tabs A and B, set both activeId and zoom to B, then split B into a wrapper. The wrapper inherits activeId but zoom still names B, which is now a grandchild. Stack ignores the stale zoom and the wrapper loses the full-box view that B's slot previously held.
- evidence: read
- severity: medium
- size: function
- cause: stack active selection and zoom are independent, but replacement handles only one selection and only recognizes strip zoom
- confidence: sure

## A sole unsplit survivor can retain a page assignment from its old parent
- where: src/split.ts:796 (unsplitNode)
- scenario: A group on the default page of an assigned page container has no page placement key. Its sole remaining child has page 1 in the group's own assigned layout. Unsplit lifts the child and leaves its inner page key in place, so it appears on page 1 instead of inheriting the wrapper's default-page slot.
- evidence: read
- severity: medium
- size: function
- cause: slot transfer clears only size, share, and span before merging wrapper placement
- confidence: sure

## A registration listener can interrupt a wrap after the wrapper has been installed
- where: src/split.ts:636 (applyWrap)
- scenario: A host observes node.registered and synchronously removes the original pane when the replacement group is registered. On a plain grid parent, unregisterNode succeeds because the split has no structural guard spanning its own steps. The split then shows the wrapper and moveIntoSplit throws for the missing original pane. With no transaction rollback, the parent keeps the empty visible wrapper and the split never creates the new pane.
- evidence: read
- severity: medium
- fix: src/store/store.ts
- size: function
- cause: composite split exposes structural callbacks between validation and its last mutation
- confidence: sure

## Switching a capped root strip to a row-capped grid can install an invalid layout
- where: src/split.ts:195 (becomeContainer)
- scenario: Start with a root strip configured with `maxItems: 6`. Split it into a grid with `config: { maxRows: 2 }`. Each strategy's supplied config is valid on its own. The non-strict split changes the strategy and merges the old cap into the new config, so every subsequent grid layout throws invalid-grid-config. The strict path encounters the same incompatible combination before mutation.
- evidence: read
- severity: medium
- size: function
- cause: strategy-specific caps survive reconfiguration through config merge
- confidence: sure

## Strict split budgets full cross-axis extent for panes whose shape makes them narrower or shorter
- where: src/split.ts:516 (assertSplitFits)
- scenario: Wrap an existing pane with a 4:1 aspect and a 60px minimum height in a strict x split, using `crossAlign: 'center'` and a 200×100 slot. Both panes have 60px width and height floors. The fit check sees 100px cross-axis room and passes, but the two equal 100px widths make the original pane only 25px tall.
- evidence: read
- severity: medium
- size: function
- cause: fit budgets the strip cross extent before shape alignment
- confidence: sure

## A sole unsplit survivor becomes pinned in a formerly unpinned slot
- where: src/split.ts:795 (unsplitNode)
- scenario: A parent has order [A, B, group, C] with no pins. Inside the group, its sole child holds pin 0. Unsplit replaces the group at index 2, but the batch move carries the child's pin upstairs and settling retargets it to index 2. The survivor now holds the outer slot against reorder by siblings even though the wrapper's slot was unpinned.
- evidence: read
- severity: medium
- size: function
- cause: child pin from the dissolved group is retained during slot restoration
- confidence: sure

## Files read

src/split-fit.ts
src/split-types.ts
src/split.ts

The frozen commit has no `src/snapshot.ts`. The path was split into `src/snapshot/` in 9b241cb. Those files are outside the listed review scope.

<!-- done: 12 findings, files read: 3 -->
