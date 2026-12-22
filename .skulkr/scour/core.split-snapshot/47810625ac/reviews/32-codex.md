## Strict flatten counts panes the host excludes against strip capacity
- where: src/split.ts:720 (flattenShortfall)
- scenario: A mounted horizontal strip has maxItems 2 and two visible children, one of which the host excludes with includeChild. Split the included child along x with a strict size sufficient for two panes and an ID the host includes. The real row would tile the original and new pane, but admission counts all three and throws NoSpaceError.
- evidence: read
- severity: medium
- fix: src/focus/arrangement.ts
- size: function
- cause: uses the arrangement's tiling predicate without the host's child filter
- confidence: sure

## Strict flatten can accept a new pane that the host excludes
- where: src/split.ts:724 (flattenShortfall)
- scenario: A horizontal strip host uses includeChild to show only nodes in the application's current selection. Split a selected pane with a strict size large enough for both panes and a new ID outside the selection. Admission lays out the new pane and succeeds, but the host only places the original pane. Strict admission should detect that it cannot place both panes in the current row.
- evidence: read
- severity: medium
- fix: src/focus/arrangement.ts
- size: function
- cause: admission omits the host's child filter when checking requested pane IDs
- confidence: sure

## A measured width can make a split wrapper disappear in a vertical strip
- where: src/split-fit.ts:46 (replacementSizingHints)
- scenario: A filled vertical strip has a child with sizing: { w: 'content' }, no preferredSize and no explicit height. The child takes a flexible share of the height. Wrap it with a strict horizontal split and pass its current measurement in naturalSizes. The wrapper gets preferredSize.h = 0 even though the child never requested a preferred height, and the outer strip uses that zero instead of giving the wrapper a flexible share.
- evidence: read
- severity: medium
- fix: src/layout/strip/extent.ts
- size: function
- cause: substitutes zero for an unspecified preferred extent on the unmeasured axis
- confidence: sure

## Strict root reconfiguration tests geometry the flow host never uses
- where: src/split.ts:688 (assertSplitFits)
- scenario: A root with hints.render set to 'flow' is split along x with positive strict floors and enough supplied room for a strip. Admission simulates a filled strip and succeeds, but reconfiguration leaves the root in flow mode, where ContainerHost ignores the installed strip and its floors. A strict split should either produce the checked strip geometry or refuse the operation on a flow root.
- evidence: read
- severity: medium
- size: function
- cause: strict admission dispatches by requested direction without checking effective render mode
- confidence: sure

## The documented store benchmark command selects a nonexistent project
- where: src/store.bench.ts:8 (benchmark run instructions)
- scenario: A reviewer running the documented transaction baseline command selects the project named 'node (bench)'. The frozen Vitest config has no project by that name. The store benchmarks use test callbacks with a bench fixture, and the repo's other benchmarks of that form run with vitest run and an explicitly included project.
- evidence: read
- severity: low
- fix: vitest.config.ts
- size: function
- cause: benchmark command and project configuration drifted
- confidence: sure

## Files read

src/split-fit.ts
src/split-types.ts
src/split.ts
src/store-structure.ts
src/store.bench.ts
src/strategy-state.ts

<!-- done: 5 findings, files read: 6 -->
