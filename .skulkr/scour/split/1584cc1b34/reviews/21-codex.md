## Strict wrapping measures panes against the old slot even when the renderer gives the wrapper less room
- where: src/split/fit.ts:281 (assertReplacementDrawn)
- scenario: Mount a parent strategy that assigns widths by item ID, giving the target a 400×200 rect and the replacement ID a 100×200 rect. Wrap horizontally with a 100px width floor for each pane and pass the measured 400×200 slot in strict.size. The holder check sees the wrapper ID and passes, and the inner check uses 400px, so the split commits even though the rendered 100px slot cannot hold both floors. The holder places the wrapper and no collapse policy is involved.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: settled holder check discards the replacement rect
- confidence: sure

## A strict slot-budget flatten can reject a registered row using strip rules it does not implement
- where: src/split/fit.ts:491 (flattenShortfall)
- scenario: Register a row under the strip ID that delegates to strip with gap forced to zero. The parent config still contains gap: 20 from a previous configuration. In a 100px target slot, split with two 50px floors and omit rowSize. The registered renderer places both panes at or above their floors in the mounted row, but the slot calculation uses the unused 20px gap and refuses before looking at those placements.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: unconditional built-in strip simulation for registered rows
- confidence: sure

## Unsplit can cascade-delete a pane that a departure hook puts in the group
- where: src/split/apply.ts:234 (unsplitNode)
- scenario: Unsplit a group with two children and no auto-prune. Its registered strategy's depart hook moves an existing pane from another container into the group as a replacement when the group becomes empty. The hook runs during moveNodes, after the original children have moved. The group still has the same lifecycle, so unsplit force-unregisters it together with the replacement, even if the replacement carries lock.destroy. Unsplit should avoid cascading into panes that were never in its promotion batch.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: wrapper identity checked without checking that it is still empty
- confidence: sure

## Strict admission runs built-in grid geometry for a registered grid when a pane is collapsed
- where: src/split/fit.ts:416 (assertSplitFits)
- scenario: Register a custom strategy under grid that supports both maxItems and maxRows by enforcing both independently. Reconfigure a root with that strategy, a visible empty child held by a collapse policy, and both caps in the split config. The custom layout can draw all panes within their floors, but strict admission calls the built-in gridGeometry to choose floor exemptions. Built-in readDims rejects the custom config with invalid-grid-config. The same strict split with the same renderer and caps can succeed as soon as the empty child is expanded.
- evidence: read
- severity: low
- fix:
- size: function
- cause: built-in geometry used to interpret a registered strategy's collapse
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
<!-- done: 4 findings, files read: 8 -->
