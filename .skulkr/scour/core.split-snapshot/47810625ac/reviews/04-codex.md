## Splitting the sole pane of an auto-unsplit group dissolves its parent
- where: src/split.ts:543 (applyWrap)
- scenario: Enable autoUnsplit on a parented group with one child, then split that child on an axis that requires wrapping. Registering the wrapper temporarily gives the group two children. Moving the target into the wrapper leaves one child and triggers auto-unsplit. The old group lifts its wrapper out, and the wrapper still survives, but the old parent and its layout are destroyed even though the split was replacing one slot with another. If the old group lived in a stack, the later slot and active-tab updates still refer to the destroyed parent.
- evidence: read
- severity: medium
- fix: src/store/move/settle.ts
- size: design
- cause: intermediate removal settles a slot replacement
- confidence: sure

## Strict split accepts grids that drop newly created panes at their capacity limit
- where: src/split.ts:371 (assertSplitFits)
- scenario: Split into three grid panes with config { cols: 2, maxItems: 2 }, 100×100 available, and a 20×20 minimum. Tiling reports two columns and one row, and gridShortfall passes, even though the third pane has no cell. The strict operation should refuse before registering panes.
- evidence: read
- severity: medium
- fix: src/layout/grid/tiling.ts
- size: function
- cause: fit checks dimensions but ignores failed cell reservations
- confidence: sure

## Strict grid fit ignores fixed track lists
- where: src/split.ts:371 (assertSplitFits)
- scenario: Split into two grid panes at 200×100 with config { tracks: { cols: [20, 180] } } and a 50×30 minimum. The uniform-cell arithmetic accepts both panes, but grid layout gives the first pane a 20px column. The strict check should reject this geometry.
- evidence: read
- severity: medium
- fix: src/split-fit.ts
- size: function
- cause: strict fit models tracked axes as uniform
- confidence: sure

## Splitting an active tab can switch the stack to its neighbor
- where: src/split.ts:560 (applyWrap)
- scenario: In a stack with activeId A and fallback 'next', have A followed by B and split A. Moving A into its new wrapper activates B immediately. replaceActiveTab then compares the already changed activeId against A, leaving the wrapper hidden. A slot replacement should keep the active slot selected.
- evidence: read
- severity: medium
- size: function
- cause: active tab tested after departure fallback
- confidence: sure

## Dissolving an active one-child tab can switch the stack to its neighbor
- where: src/split.ts:679 (unsplitNode)
- scenario: In a stack with fallback 'next', dissolve selected group G with one surviving pane, with a visible tab B after G. Removing G activates B before replaceActiveTab checks whether G was active. Its surviving pane should inherit G's active slot.
- evidence: read
- severity: medium
- size: function
- cause: active tab tested after departure fallback
- confidence: sure

## Strict root column split charges an old outer gap inside the new columns
- where: src/split.ts:335 (assertSplitFits)
- scenario: Reconfigure an empty root with a retained 20px gap using a 2×2 'both' split, no input config, a 200×90 available box and 40×40 minimums. The outer strip retains the old gap, but the new vertical columns have zero gap and the taller column needs just 80px. Strict incorrectly charges 20px inside it and throws NoSpaceError.
- evidence: read
- severity: medium
- fix: src/split-fit.ts
- size: function
- cause: one spacing bag represents both levels
- confidence: sure

## Strict grid reconfiguration treats a spanning pane's floor as a single-cell floor
- where: src/split-fit.ts:84 (gridShortfall)
- scenario: A 200×200 root has a visible child with placement.span.cols=2 and hints.minSize.w=150. Split the root into a two-column grid with one new 30px-minimum pane. The existing child spans the entire 200px first row and the new pane fits a 100px cell on the next row. Strict requires 300px because it charges the existing child's 150px floor to every column.
- evidence: read
- severity: medium
- fix: src/split.ts
- size: function
- cause: floor check discards each pane's reserved span
- confidence: sure

## Files read

src/split-fit.ts
src/split-types.ts
src/split.ts

`src/snapshot.ts` is absent at the frozen commit.

<!-- done: 7 findings, files read: 3 -->
