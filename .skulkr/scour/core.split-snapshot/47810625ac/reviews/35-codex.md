## Wrapping a turned pane can change the aspect of its parent slot
- where: src/split-fit.ts:60 (replacementSizingHints)
- scenario: Put a pane with `aspect: 2`, `turn: 45`, no intrinsic dimensions, and a fixed width of 200 in a horizontal strip with `crossAlign: 'center'` and at least 200 pixels of height. The strip reserves a 200×100 slot for it. Split it vertically so the wrapper takes the slot. The replacement helper turns a synthetic 2×1 aspect box into a square, so the same fixed width now reserves a 200×200 slot. The wrapper should preserve the slot the parent actually allocated.
- evidence: read
- severity: medium
- fix: src/split-fit.ts, src/layout/strip/shape.ts
- size: function
- cause: aspect fallback disagrees with strip cross sizing
- confidence: sure

## Strict flatten counts children excluded by the mounted host against strip capacity
- where: src/split.ts:720 (flattenShortfall)
- scenario: Mount a horizontal strip with `maxItems: 2` and two visible children, with the host's `includeChild` excluding one of them by ID. Strict-split the included child horizontally with ample space and an eligible new ID. The admission check counts the excluded child and throws with three panes needed. The host would pass only the target and the new pane to the strategy, both within its cap.
- evidence: read
- severity: medium
- fix: src/focus/arrangement.ts
- size: function
- cause: capacity checked against unfiltered children
- confidence: sure

## The documented store benchmark command selects an unconfigured project
- where: src/store.bench.ts:8 (benchmark run instructions)
- scenario: Run the command from the file header to measure the transaction baseline. The configured headless Vitest project is named `node`, while the command filters for `node (bench)`. The project filter should select the project that discovers the store benchmark.
- evidence: read
- severity: low
- fix: src/store.bench.ts
- size: line
- cause: stale project selector
- confidence: likely

## Files read

src/split-fit.ts
src/split-types.ts
src/split.ts
src/store-structure.ts
src/store.bench.ts
src/strategy-state.ts

<!-- done: 3 findings, files read: 6 -->
