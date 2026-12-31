## Split preview snapshots add inherited keys to null-prototype option dictionaries
- where: src/same-config.ts:90 (snapshotConfig)
- scenario: A custom strip receives a nested lookup made with Object.create(null) and tests whether a pane named "constructor" has an entry using `id in lookup`. It gets false from the supplied config, but a hand-set split preview copies the dictionary onto Object.prototype and gets true. Replacing that dictionary with an ordinary object of the same own entries is also treated as unchanged by compareContents, even though the strategy now answers differently.
- evidence: read
- severity: low
- fix: 
- size: function
- cause: plain records lose or ignore their prototype
- confidence: sure

## A first headless split preview can borrow the unrotated width of a turned pane
- where: src/split-fit.ts:31 (outerNaturalSize)
- scenario: Draw a row for the first time with runStrategyForContainer, passing stripStrategy for a custom strategy ID with no host or registry entry. Supply the built-in strip ID in the registry for the new wrapper, a y-split preview and a content-sized incumbent measured at 120×40 with turn 90. The temporary strategy note is available while applying the drop trial and is rolled back before previewLayout borrows the incumbent measurement. rowOf cannot resolve the supplied row then, so the wrapper receives a natural width of 120 instead of the 40px footprint its incumbent reserved. An otherwise identical resting draw first installs the note and changes the preview result.
- evidence: read
- severity: medium
- fix: src/run-strategy.ts, src/container-host/outcome-preview.ts
- size: function
- cause: footprint lookup loses the preview's supplied strategy after trial rollback
- confidence: sure

## A headless custom stack can predict the wrong tab after closing its active tab
- where: src/showing.ts:398 (askHost)
- scenario: Register a custom strategy with arranges set to stack that delegates layout to stackStrategy.layout and omits the optional shownChildren. With unmeasured tabs A, B, C, activeId B and fallback next, project B's closure for focus succession. askHost calculates C and patches options, but its stack fallback passes the earlier stack.options to shownChildren. With B gone that selects A, so succession can focus A while the committed stack shows C.
- evidence: read
- severity: medium
- fix: 
- size: line
- cause: inferred stack visibility reads options from before the fallback patch
- confidence: sure

## Stale geometry can refuse a pane whose new strategy has no visibility answer
- where: src/showing.ts:748 (withGeometry)
- scenario: A headless renderer switches a container from a stack where B was withheld to a custom strategy with no shownChildren, and has yet to publish the new geometry. The tree returns unknown for B and the geometry can explicitly report that its old unplaced record is stale. A keyboard move's visibility check still reads isPlaced false and refuses B. The old geometry should stop answering once isCurrent returns false, just as it does when the new tree already answers open.
- evidence: read
- severity: medium
- fix: 
- size: line
- cause: geometry freshness check excludes unknown tree answers
- confidence: sure

## Checking drop visibility in an unmeasured row reruns the strategy for every collapsed pane
- where: src/showing.ts:432 (askHost)
- scenario: A headless drag host supplies drop bounds for a row with many collapsed drawers and has no layout viewport. During pointer moves, dropBranchVisible asks about a drawer in that row. askHost rebuilds the entire items array and runs shownChildren once per collapsed drawer. The built-in strip scans the row each time, so one visibility check grows quadratically with the drawer count. A collapse policy also bypasses the memo, so subsequent pointer samples repeat the work.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: each collapsed child triggers a separate whole-row visibility probe
- confidence: sure

## Files read

src/response-limit.ts
src/run-strategy.ts
src/same-config.ts
src/showing.ts
src/space.ts
src/split-fit.ts
src/split-types.ts

<!-- done: 5 findings, files read: 7 -->
