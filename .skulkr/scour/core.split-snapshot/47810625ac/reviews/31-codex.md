## The documented store benchmark command cannot select the benchmark
- where: src/store.bench.ts:8 (benchmark invocation)
- scenario: Run the supplied Vitest command through onto → no project matches 'node (bench)', and bench mode expects bench declarations while this file uses test callbacks with the bench fixture.
- evidence: read
- severity: low
- fix: vitest.config.ts
- size: line
- cause: stale benchmark invocation
- confidence: sure

## Wrapping a turned pane with an aspect but no intrinsic size changes its outer slot
- where: src/split-fit.ts:57 (replacementSizingHints)
- scenario: In an x strip with crossAlign center, give a pane aspect 2, turn 45, a fixed width of 200, and no preferred size or natural measurement. The original strip uses the aspect fallback and reserves 100px on the cross axis. Split it along y → the replacement uses the AABB aspect of a rotated 2:1 box, which is 1 at 45 degrees, and reserves 200px in a tall enough row. The replacement should preserve the original slot geometry.
- evidence: read
- severity: medium
- fix: src/layout/strip/shape.ts
- size: function
- cause: different aspect fallback from strip layout
- confidence: sure

## A turned pane's replacement can lose cross-axis space when the fixed width is capped
- where: src/split-fit.ts:73 (replacementSizingHints)
- scenario: In an x strip with crossAlign center, give a pane a 50×100 preferred size, a 90-degree turn, a fixed width of 200, and maxSize.w of 100. The strip caps the width to 100 and reserves 50px of height. Split along y → the wrapper infers aspect 200/50 from the raw fixed request, although that same request is capped at 100 in layout, so it reserves only 25px of height.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: aspect derived from unclamped fixed extent
- confidence: sure

## Strict flatten counts panes the mounted host excludes
- where: src/split.ts:720 (flattenShortfall)
- scenario: Mount an x strip with maxItems 2, two visible children, and an includeChild predicate that excludes one by ID. Strictly split the included child along x with enough space for two panes → admission counts both old children and the new pane and throws NoSpaceError. The mounted strip receives only the included child and the new pane, so its capacity permits the split.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: tiling eligibility used in place of host filtering
- confidence: sure

## Files read

src/split-fit.ts
src/split-types.ts
src/split.ts
src/store-structure.ts
src/store.bench.ts
src/strategy-state.ts

<!-- done: 4 findings, files read: 6 -->
