## Strict strip splits reject an overridden fixed size
- where: src/split.ts:604 (assertSplitFits)
- scenario: An existing empty child has placement.size.w of 0 and a minimum width of 40px. Its store uses collapse({ to: 50 }), so strip already renders it at 50px. Reconfigure the root into an x strip with one new pane in a 200×100 slot. Strict validation reports that the child has only 0px available even though its 50px collapse extent still takes precedence after the split. The same raw-placement check also affects flattening and two-axis root splits.
- evidence: read
- severity: medium
- fix: src/split.ts
- size: function
- cause: fixed-size precheck ignores collapse precedence
- confidence: sure

## Strict grid splits assume equal tracks when collapse makes them unequal
- where: src/split.ts:533 (assertSplitFits)
- scenario: A root has one visible empty container with no minimum, and the store uses collapse({ to: 24 }). Reconfigure the root into a two-column grid with one new pane, zero spacing, a 150×100 slot and an 80px strict width minimum for the new pane. The nominal grid check requires 160px. Grid layout holds the first column at 24px and gives the new pane the remaining 126px.
- evidence: read
- severity: medium
- fix: src/split.ts, src/split-fit.ts
- size: function
- cause: uniform-track precheck ignores collapse-held tracks
- confidence: sure

## Strict split rejects a row that fits with configured overlap
- where: src/split.ts:609 (assertSplitFits)
- scenario: Wrap a pane in a 150×100 slot with overflowMode 'overlap', zero spacing, and an 80px width floor for both panes. The floor sum rejects the split at 160px. Strip can draw both panes at 80px with 10px of overlap, keep more than the default peek visible, and stay inside the 150px slot. The same precheck also rejects splitInto in this configuration.
- evidence: read
- severity: medium
- fix: src/split.ts
- size: function
- cause: nominal row check assumes disjoint panes
- confidence: sure

## Strict grid rejects a spanning pane that fits after justification
- where: src/split-fit.ts:139 (gridShortfall)
- scenario: A root grid has a visible two-column-spanning child with a 100px minimum width. Strictly add a second child with cols: 2, cell: { w: 40, h: 40 }, justify: 'between' and a 140×100 slot. The nominal check compares a 50px per-track requirement with the 40px cell. Actual grid geometry inserts 60px between the two tracks, giving the spanning pane 140px and fitting the second pane below it.
- evidence: read
- severity: medium
- fix: src/split.ts, src/split-fit.ts
- size: function
- cause: fixed-cell check omits justified space inside spans
- confidence: sure

## Strict splitInto misses a target that collapses when its child moves out
- where: src/split.ts:636 (assertSplitIntoFits)
- scenario: Under collapse({ to: 24 }), split a container's only visible child alongside that container using splitInto, a 240×100 slot, and an 80px minimum width. The target has a visible child during validation, so the proposed panes fit. The move empties the target, which then renders at 24px inside the new horizontal split, below the 80px floor.
- evidence: read
- severity: medium
- fix: src/split.ts, src/layout-node-adapter.ts
- size: function
- cause: collapse policy sees the source before departure
- confidence: sure

## Wrapping a selected pane overwrites selection made by a departure listener
- where: src/split.ts:803 (selectReplacement)
- scenario: Split the active, zoomed tab of a stack. In a node.moved listener for that tab, select a sibling and clear zoom with setActiveChild and updateContainerConfig. Once the move returns, split writes the wrapper ID to both selectors, undoing the listener's choice. The same listener sequence is covered for splitInto, which preserves the new selection.
- evidence: read
- severity: medium
- fix: src/split.ts
- size: function
- cause: unconditional selection replay after synchronous move listeners
- confidence: sure

## Strict wrap counts a hidden or mounted target as a visible pane
- where: src/split.ts:462 (assertSplitFits)
- scenario: An app hides a pane with minSize.w of 160px, then uses split to wrap it and create a visible neighbor in a 120×100 slot with an 80px minimum for the new pane. The check demands 240px even though wrapping preserves the old pane's hidden lifecycle and the neighbor alone fits.
- evidence: read
- severity: low
- fix: src/split.ts
- size: function
- cause: proposed wrap includes a child excluded by layout
- confidence: sure

## Files read

src/split-fit.ts
src/split-types.ts
src/split.ts

The frozen commit does not contain the listed path `src/snapshot.ts`.

<!-- done: 7 findings, files read: 3 -->
