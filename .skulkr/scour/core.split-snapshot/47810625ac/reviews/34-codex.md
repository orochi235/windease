## The store benchmark's documented command cannot select its project
- where: src/store.bench.ts:8 (benchmark invocation)
- scenario: Run the command in the file to check the transaction budget → it selects `node (bench)`, which the Vitest configuration does not define. The four cases use the test-context bench API, and need a test project that includes this file.
- evidence: read
- severity: medium
- fix: vitest.config.ts
- size: design
- cause: stale benchmark invocation and missing project inclusion
- confidence: sure

## A turned pane's replacement can grow taller than the slot it replaces
- where: src/split-fit.ts:73 (replacementSizingHints)
- scenario: A horizontal filled strip uses centered cross alignment. A pane with preferred size 120×60, turn 90°, and a share receives 150px of width in a 400px-tall host. The old pane's cross extent caps at its intrinsic footprint height of 120px. Split it vertically and the replacement inherits the share but represents the old shape as aspect 60/120, which draws a 300px-tall replacement at the same 150px width. The new wrapper should occupy the former slot.
- evidence: read
- severity: medium
- size: design
- cause: replacing a capped cross extent with an uncapped aspect
- confidence: sure

## Splitting a flow root leaves it in flow mode
- where: src/split.ts:925 (applyReconfigure)
- scenario: Call `split` with direction `x` on a root with `hints.render: 'flow'` → the call installs the strip strategy and adds a panel, but the host still bypasses strategy layout because the hint remains set. The requested horizontal split and its gutter never appear, even when strict admission succeeded using simulated strip geometry.
- evidence: read
- severity: medium
- size: function
- cause: reconfiguring the strategy while leaving the layout bypass enabled
- confidence: sure

## Strict flatten counts panes excluded by the mounted host
- where: src/split.ts:719 (flattenShortfall)
- scenario: A mounted strip has `maxItems: 2`, one drawn pane, and another visible store child that the host's child filter omits. Split the drawn pane into two along the same axis with enough room and a filter that admits the new pane → strict refuses because it counts three, although the host lays out only two. The check uses `row.tiles`, which deliberately ignores the host filter, rather than the displayed row.
- evidence: read
- severity: medium
- size: function
- cause: capacity check uses unfiltered children
- confidence: sure

## A strict split admits a rotated floor in different units from the floor it persists
- where: src/split.ts:398 (applyStrictFloor)
- scenario: Wrap a pane whose preferred box is 100×50 and whose turn is 90°, using a horizontal strict split with a 200×100 slot and a requested floor of 40×80. The old pane can draw at 100×50 and its 50×100 rotated footprint passes the requested floor. The operation persists 40×80 as the pane's ordinary minimum, though a subsequent strict check without an explicit floor compares that same minimum against the 100×50 drawn box and reports a shortfall. A successful split should persist the floor in the same coordinates used to admit it.
- evidence: read
- severity: medium
- size: design
- cause: mixing drawn and footprint coordinates in a single minimum hint
- confidence: sure

## Files read

src/split-fit.ts
src/split-types.ts
src/split.ts
src/store-structure.ts
src/store.bench.ts
src/strategy-state.ts

<!-- done: 5 findings, files read: 6 -->
