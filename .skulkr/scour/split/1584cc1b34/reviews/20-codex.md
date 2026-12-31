## A non-strict wrap can succeed after a depart hook redirects the original pane
- where: src/split/apply.ts:123 (applyWrap)
- scenario: Use a parent strategy with a depart hook that moves the departing pane to another container, as in the strict hook regression in src/split.strict.test.ts. Call split on that pane with an orthogonal direction and omit strict. moveIntoSplit returns after the hook redirects the pane, and applyWrap registers the new pane and returns successfully with the wrapper containing only the new pane. A wrap should preserve the original pane in its first slot or roll back when the hook makes that impossible.
- evidence: read
- severity: medium
- size: function
- cause: wrapped pane identity and membership only checked in strict mode
- confidence: sure

## A strict wrap uses the old slot size even when its replacement is drawn smaller
- where: src/split/fit.ts:291 (assertReplacementDrawn)
- scenario: Register a parent strategy that grants a leaf a 300×300 slot and places a group in that same slot at 300×100, for example a layout with separate limits for panels and groups. With the parent hosted at its viewport, split the leaf vertically with strict.size 300×300 and minSize 50×80. The parent projection finds a rectangle for the group and admission discards its dimensions. The inner split fits at the old height of 300 and commits even though the displayed group has only 100px for two 80px floors. The parent places the group and no collapse policy is involved.
- evidence: read
- severity: medium
- size: function
- cause: replacement layout used as a boolean instead of a viewport
- confidence: sure

## Two-axis strict admission omits handed nested measurements when sizing columns
- where: src/split/fit.ts:155 (columnsPlacementShortfall)
- scenario: In a 300px-wide two-column wrap, the incumbent is a container with a content-sized child and a registered limits hook that reports the child's natural width as its own minimum. Hand in a 200px measurement for that child via strict.naturalSizes, with a 20px minimum for the new panes. The outer strip's column items are projected without the handed measurement. Without a mounted measurement the column floors are both 20px and each column gets 150px. The inner projection then reads the supplied map, sees the incumbent needs 200px, and rejects a split whose columns can fit at 200px and 100px.
- evidence: read
- severity: medium
- size: line
- cause: measurement override missing from outer column projection
- confidence: sure

## Slot-budget flattening ignores undersized panes in the known built-in row
- where: src/split/fit.ts:502 (flattenShortfall)
- scenario: Host a 400×200 horizontal strip with fill and centered cross alignment. The target has aspect 2 and fills the width while an empty sibling is held at 0px by a collapse policy. Let that same policy hold the empty sibling at 300px once the new pane exists. Split with the original 400×200 slot, a minimum height of 80px, and no rowSize. The isolated pair gives the target 200px width and 100px height. The actual settled row still places both split panes but gives the target 50px width and 25px height. The built-in path ignores that measured shortfall and commits.
- evidence: read
- severity: medium
- size: line
- cause: actual floor verification skipped for built-in renderer
- confidence: sure

## A strict two-axis split throws a TypeError when a hook hides a new column
- where: src/split/fit.ts:178 (columnsPlacementShortfall)
- scenario: Split a visible pane into a 2×2 wrap under a parent with a depart hook that hides the first new column after the incumbent moves into it. The column still belongs to the wrapper, and assertSplitPanes allows it through because assertDrawn checks visible nodes only. Its children are individually visible, but the outer layout has no rectangle for the hidden column. Admission passes an undefined slot to the inner fit check and throws on the size read. It should reject the missing column with NoSpaceError.
- evidence: read
- severity: medium
- size: function
- cause: a newly created column is treated as optional during the drawn check
- confidence: sure

## Unsplit picks the wrong previous tab in a stack
- where: src/split/apply.ts:231 (unsplitNode)
- scenario: A stack with fallback 'prev' and an active group has order [A, group, B]. The group has two visible panes X and Y. Unsplit moves X and Y into the group slot and temporarily appends the group, giving [A, X, Y, B, group]. Unregistering the group then activates B as the apparent previous tab. A was the previous tab at the group's actual slot and should be selected.
- evidence: read
- severity: medium
- fix: src/store/move/move-nodes.ts, src/store/move/settle.ts
- size: function
- cause: stack fallback reads the temporary order after vacating the group slot
- confidence: sure

## Unsplit can destroy an unrelated pane moved into the group by a depart hook
- where: src/split/apply.ts:234 (unsplitNode)
- scenario: A group's strategy has a depart hook that moves a pane from another container into the group when both original children leave. The group still has the same lifecycle object, so unsplit force-unregisters it and cascade-destroys the pane the hook just moved in, even if that pane has lock.destroy. The operation should preserve that pane or roll back when the group is no longer empty.
- evidence: read
- severity: high
- size: function
- cause: removal checks group identity but never checks that the group is empty
- confidence: sure

## Files read

src/split/apply.ts
src/split/config.ts
src/split/fit.ts
src/split/group.ts
src/split/limits.ts
src/split/locks.ts
src/split/mode.ts
src/split/row.ts

<!-- done: 7 findings, files read: 8 -->
