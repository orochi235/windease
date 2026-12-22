## Wrapping a turned pane can change the height of its slot
- where: src/split-fit.ts:63 (replacementSizingHints)
- scenario: In a horizontal strip with crossAlign set to start, split a pane vertically when it has aspect 2, turn 45, a fixed width of 120px, and no intrinsic size. Before the split, strip's crossOf uses aspect 2 for a 45-degree turn without an intrinsic box, reserving 60px of height. The wrapper inherits the 120px width but gets aspect 1 from rotating the aspect box, and reserves 120px of height in a sufficiently tall strip.
- evidence: read
- severity: medium
- fix: src/layout/strip/shape.ts
- size: function
- cause: replacement computes an aspect differently from strip layout
- confidence: sure

## Strict flatten counts a host-filtered zoom target as visible
- where: src/split.ts:719 (flattenShortfall)
- scenario: Mount a filled horizontal strip with visible panes A and B, config zoom set to B, and a ContainerHost includeChild callback that excludes B. The host renders A unzoomed. Strictly split A with ample room for both panes. Admission feeds B to zoomedOf and refuses with NoSpaceError even though the host would lay out A and the new pane unzoomed.
- evidence: read
- severity: medium
- fix: src/layout-node-adapter.ts
- size: function
- cause: admission uses lifecycle visibility without the host's child filter
- confidence: sure

## The store benchmark's documented invocation does not select a configured project
- where: src/store.bench.ts:8 (file header)
- scenario: Follow the command above the transaction timing baseline. It selects a project named node (bench), whereas vitest.config.ts defines node and two separately gated benchmark projects with other names. The command cannot run the four measurements as documented.
- evidence: read
- severity: low
- fix: vitest.config.ts
- size: line
- cause: stale benchmark runner command
- confidence: sure

## A turned pane's capped pixel width is ignored when sizing its replacement
- where: src/split-fit.ts:73 (replacementSizingHints)
- scenario: In a horizontal strip with crossAlign set to start, give a pane preferredSize 50×100, turn 90, placement.size.w 200, and maxSize.w 100. The strip caps the pane's width at 100px and reserves its full 50px cross extent. Split it vertically. The wrapper inherits the same width request and cap, but computes its aspect from the uncapped 200px request, so its rendered height is 25px.
- evidence: read
- severity: medium
- fix: src/layout/strip/shape.ts
- size: line
- cause: raw pixel request used in place of capped extent
- confidence: sure

## Files read

src/split-fit.ts
src/split-types.ts
src/split.ts
src/store-structure.ts
src/store.bench.ts
src/strategy-state.ts

<!-- done: 4 findings, files read: 6 -->
