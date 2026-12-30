## Hosted split previews never supply the documented split descriptor to strategies
- where: src/layout-types.ts:754 (LayoutStrategyHooks.layout)
- scenario: Register a custom layout strategy and follow the strategy-writing guide by branching on `preview.split` to recognize the preview of a drop that replaces a child with a split group. Hover a valid split or set a valid split through `ContainerHost.setPreview`. The host runs the split trial and lays out its resulting tree, but calls the strategy with a landed preview carrying only the dragged pane ID and cursor, with no split descriptor. The branch never runs. The strategy contract and guide should describe the trial tree and distinguish it from the preview payload a direct caller can construct.
- evidence: read
- severity: low
- fix: src/guide/07-09-writing-a-strategy.stories.mdx
- size: line
- cause: strategy documentation still describes pre-trial split previews
- confidence: sure

## Files read
src/layout-types.ts
src/lock.ts
src/machines/focus.ts
src/machines/lifecycle.ts
src/machines/transit.ts

<!-- done: 1 findings, files read: 5 -->
