## Strict grid splits ignore the configured track widths and heights
- where: src/split.ts:462 (assertSplitFits)
- scenario: Split a pane into two columns in a 240px slot, with a 100px strict width floor and config `tracks: { cols: [60, 180] }`. The equal-cell check admits two 120px cells, but grid draws the pane in the first column at 60px. Admission should reject this before creating the group.
- evidence: read
- severity: medium
- fix: src/split-fit.ts
- size: function
- cause: admission substitutes uniform cells for resolved tracks
- confidence: sure

## Strict root splits can succeed under a zoom that hides every new pane
- where: src/split.ts:507 (assertSplitFits)
- scenario: Zoom a visible child in a root strip, then strictly split the root along x with enough width for every child. Reconfigure retains the root's zoom, and admission succeeds while strip puts every new pane in unplaced. A strict split should refuse as it does when flattening into the same zoomed strip.
- evidence: read
- severity: medium
- size: function
- cause: zoom admission check is restricted to flatten mode
- confidence: sure

## Wrapping or dissolving a zoomed stack tab loses its zoom
- where: src/split.ts:678 (selectedSlot)
- scenario: In a stack with tabs A and B, set both `activeId` and `zoom` to A and split A into a wrapper. The wrapper becomes active but zoom still names A, which is now a grandchild. The stack returns to its ordinary header/body layout. The wrapper should inherit zoom, and a sole survivor of a zoomed wrapper should receive it on unsplit. The existing `splitInto` path transfers both keys.
- evidence: read
- severity: medium
- size: function
- cause: stack slot transfer records only activeId
- confidence: sure

## Strict two-axis root splits can allocate columns narrower than their panes' floors
- where: src/split.ts:425 (assertSplitFits)
- scenario: Reconfigure a 300px-wide root with an existing child whose preferred width is 200px. Split it into two columns under strict with 100px width floors and no spacing. Admission counts zero for the existing child's width floor and 100px for each column, then skips actual layout because fill is true. The existing child asks for 200px, so the unhinted columns share the remaining 100px and their panes draw at 50px wide. The strict call should reject before creating the columns.
- evidence: read
- severity: medium
- size: function
- cause: estimated column allocation ignores retained preferred sizes
- confidence: sure

## Strict strip splits ignore extent-based unplacing
- where: src/split.ts:542 (assertSplitIntoFits), src/split.ts:516 (assertSplitFits)
- scenario: Split a 180px-wide slot in x with `overflowMode: 'unplaced'`, `fill: false`, `defaultItemSize: 100`, and 60px strict width floors. The check sees a 120px requirement and succeeds; strip admits the first 100px pane and unplaces the second. Both the wrapped split and splitInto should refuse before mutation.
- evidence: read
- severity: medium
- size: function
- cause: floor sums bypass the strip's extent admission rule
- confidence: sure

## Strict grid splits assume every tiled pane survives the pixel row cap
- where: src/split.ts:448 (assertSplitFits)
- scenario: A one-column root grid has a pane in row 0 spanning two rows, with a 100px minimum height. Split the root to append a new pane under `overflowMode: 'unplaced'` with a 150px-high slot and no gap. Tiling puts the new pane in row 2, and the split check divides the old pane's floor across its span, so 3 × 50px fits. Grid applies its 100px minimum to each row and prunes the rows, leaving the new pane unplaced. Strict admission should account for that second capacity pass.
- evidence: read
- severity: medium
- fix: src/split-fit.ts
- size: function
- cause: the fit check stops at tiling and uses a different row floor
- confidence: sure

## Strict root strip splits reject fixed panes that the strip can shrink to make room
- where: src/split.ts:349 (retainedFloors)
- scenario: A 200px-wide root strip contains a pane with `placement.size.w = 180` and `hints.minSize.w = 50`. Strictly add a pane with an 80px floor. Admission treats 180px as a hard floor and refuses a 260px requirement, but the strip's ordinary sizing compresses the existing pane to 120px and gives the new pane 80px. Both floors fit and the operation should succeed.
- evidence: read
- severity: medium
- size: function
- cause: requested pixel extent is counted as a hard minimum
- confidence: sure

## Strict strip splits can pass a cross-axis floor that aspect alignment violates
- where: src/split.ts:516 (assertSplitFits), src/split.ts:542 (assertSplitIntoFits)
- scenario: Split a 200×100px slot horizontally with `crossAlign: 'center'` and strict floors of 80×50px. The existing pane has `hints.aspect: 4`. Admission approves the 50px floor against the full 100px height, but the pane's 100px allocated width gives it a height of 25px after aspect alignment. Strict admission should reject the split before writing the new floor.
- evidence: read
- severity: medium
- size: function
- cause: cross-axis fit assumes stretch
- confidence: sure

## Unsplit can leave a sole survivor on the wrong page
- where: src/split.ts:794 (unsplitNode)
- scenario: In a headless assigned-page container, a nested group uses the default page 0. Its sole child has `placement.page: 1` in the nested group. Dissolve the group. The placement merge keeps the child's old page because the outer group had no explicit `page` key, and the survivor disappears from the page where the group was visible. The survivor should inherit the outer slot's default page 0.
- evidence: read
- severity: medium
- size: function
- cause: slot restoration clears only size, share and span
- confidence: sure

## Files read

<!-- src/snapshot.ts is absent from the frozen commit. -->

src/split-fit.ts
src/split-types.ts
src/split.ts

<!-- done: 9 findings, files read: 3 -->
