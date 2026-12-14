## Strict grid splits ignore explicit track widths and heights
- where: src/split.ts:422 (assertSplitFits)
- scenario: Wrap a pane in a two-column grid with tracks.cols [40, 160], a 200px slot, and strict.minSize.w = 80. The admission check budgets two 80px uniform cells and accepts, but grid layout assigns the first pane a 40px fixed track. The split should refuse before wrapping.
- evidence: read
- severity: medium
- fix: src/split.ts, src/split-fit.ts
- size: function
- cause: uniform-cell admission ignores the grid's actual track geometry
- confidence: sure

## Strict grid splits can accept a pane the grid immediately drops
- where: src/split.ts:410 (assertSplitFits)
- scenario: Reconfigure a 200×200 root into a two-column, two-row grid with overflowMode 'unplaced'. Its retained pane spans two rows and has minSize.h 150, and the split adds one default pane beside it. Admission spreads the 150px floor across the span and accepts. Grid geometry then applies 150px as a floor to each row, trims to one row, and drops the spanning pane.
- evidence: read
- severity: medium
- fix: src/split.ts, src/layout/grid/geometry.ts
- size: function
- cause: strict admission checks tiling before pixel-overflow filtering
- confidence: sure

## Strict two-axis root splits underbudget space used by existing flexible panes
- where: src/split-fit.ts:68 (columnsShortfall)
- scenario: Split a 200px-wide root with one existing visible, unsized child into [2, 2] with strict.minSize.w 80. Admission reserves 0px for the existing child and 160px for the columns. The outer strip has three unconstrained children and gives each about 67px, so both columns are narrower than the admitted floor.
- evidence: read
- severity: medium
- fix: src/split-fit.ts, src/split.ts
- size: function
- cause: retained strip children are budgeted at their floors while the layout gives them a share
- confidence: sure

## Strict strip splits can succeed while the new pane is withheld by overflow
- where: src/split.ts:466 (assertSplitFits)
- scenario: Wrap a pane with preferredSize.w 160 in a 200px-wide x strip using config.overflowMode 'unplaced' and strict.minSize.w 80. Admission checks 80 + 80 and accepts. Strip placement admits the original at its 160px preferred width and sends the new 80px pane to unplaced.
- evidence: read
- severity: medium
- fix: src/split.ts
- size: function
- cause: floor-only admission ignores preferred sizes consumed by the unplaced strategy
- confidence: sure

## A strict split can set a minimum above the original pane's existing maximum
- where: src/split.ts:507 (splitNode)
- scenario: Strict-wrap a pane whose maxSize.w is 120 with strict.minSize.w 200 and a 500px-wide x slot. The split accepts and persists a 200px minimum, but strip's sizing still caps that original pane at 120px. The operation should refuse if the required floor cannot be honored.
- evidence: read
- severity: medium
- fix: src/split.ts
- size: function
- cause: admission raises the minimum without checking the existing ceiling
- confidence: sure

## Flattening a strict split into a zoomed strip creates a pane that stays unplaced
- where: src/split.ts:450 (assertSplitFits)
- scenario: Split the zoomed visible child of an x strip along x, with room for both floors. The same-axis branch accepts and adds a sibling, but leaves the original child zoomed. Strip layout bypasses the row and puts the new pane in unplaced even though its strict floor is positive.
- evidence: read
- severity: medium
- fix: src/split.ts
- size: function
- cause: strict admission assumes a row despite the active zoom override
- confidence: sure

## Replacing a zoomed stack child loses its zoom
- where: src/split.ts:627 (selectedSlot)
- scenario: In a stack with activeId A and zoom B, wrap B with split. The original zoom id remains B after B becomes a grandchild, so the stack falls back to ordinary tab layout and displays A. The replacement should retain B's zoomed slot, as it does in a strip.
- evidence: read
- severity: medium
- fix: src/split.ts
- size: function
- cause: replacement selection tracks stack activeId but only recognizes zoom under strip
- confidence: sure

## Splitting can automatically dissolve a group out of an arrange-locked grandparent
- where: src/split.ts:506 (splitNode)
- scenario: An arrange-locked root contains an autoUnsplit group with one child. Split the child across the group's strip axis to wrap it. The child moves out of the group, leaving its replacement as the sole child. Automatic unsplit then removes the group and lifts the wrapper directly into the locked root because split has suspended all locks, including the arrange guard that would reject automatic unsplit.
- evidence: read
- severity: medium
- fix: src/split.ts, src/store/move/settle.ts
- size: function
- cause: global lock suspension extends to automatic restructuring of an ancestor
- confidence: sure

## Strict two-axis splits can build zero-width columns with fill disabled
- where: src/split.ts:391 (assertSplitFits)
- scenario: Wrap a pane with direction 'both', into [2, 2], config.fill false and strict.minSize 40×40 in a 300×200 slot. Admission checks that both columns have room for 40px, but buildColumns gives the column groups no hints. With fill false and no defaultItemSize the outer strip gives both columns zero width, so every pane renders below its width floor.
- evidence: read
- severity: medium
- fix: src/split.ts
- size: function
- cause: nested fit assumes column widths the outer strip is configured not to allocate
- confidence: sure

<!-- src/snapshot.ts is absent at the frozen commit. Commit 9b241cb moved it into src/snapshot/. -->

## Files read

src/split-fit.ts
src/split-types.ts
src/split.ts

<!-- done: 9 findings, files read: 3 -->
