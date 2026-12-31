## Strict wrap admits panes against the old slot even when the replacement receives a smaller slot
- where: src/split/fit.ts:281 (assertReplacementDrawn)
- scenario: A registered parent layout gives ordinary panels a 400px slot and groups a 200px slot. Strictly split a visible panel horizontally with two 150px floors and pass its actual 400px width. The parent still draws the replacement, so the presence check passes and the inner fit is measured at 400px. The real 200px wrapper cannot fit both floors. Admission should use its actual slot when the holder can lay it out.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: replacement geometry reduced to presence
- confidence: sure

## Headless strict flatten substitutes strip geometry for a registered row
- where: src/split/fit.ts:491 (flattenShortfall)
- scenario: Register a row strategy whose layout gives its single pane a 40px slot and caps each pane at 15px once there are two. Compute the first extent with the strategy directly, then split with strict.size set to that extent and a 20px minimum. With no host or noted viewport and no optional rowSize, the split admits the pair using the built-in strip's two 20px placements. The registered row will draw both below the requested floor. Admission should check the registered strategy at the supplied slot budget.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: unconditional strip simulation when renderer viewport is absent
- confidence: sure

## Wrapping clears a fresh pin set by a departure hook
- where: src/split/group.ts:128 (moveIntoSplit)
- scenario: Split an unpinned panel under a parent with a mounted strategy whose depart hook pins the panel in its new group by calling store.setPinned(id). The move has already inserted the panel in the group when the hook runs, so the pin succeeds. After the hook returns, moveIntoSplit forcibly clears that pin, even though there was no old pin to transfer. Clear the inherited pin before the hooks can set a new one.
- evidence: read
- severity: low
- fix: src/store/move/move-node.ts, src/store/options.ts
- size: function
- cause: inherited pin cleanup runs after hooks
- confidence: sure

## A non-strict wrap commits after a departure hook moves the pane out of the split
- where: src/split/apply.ts:40 (splitNode)
- scenario: Use the departure hook from the strict split rollback test in src/split.strict.test.ts, which moves pane b to another container when b leaves z. Call the same wrapping split without strict. The call succeeds, b is elsewhere, and its replacement group holds only the newly created pane. The split should roll back when its target never settles in the group.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: structural validation is conditional on strict geometry
- confidence: sure

## Two-axis strict split ignores supplied nested measurements when sizing its columns
- where: src/split/fit.ts:155 (columnsPlacementShortfall)
- scenario: The target is a container whose limits hook uses a content-sized child's measured width as its minimum. That child is still measured at 350px in its host, and strict.naturalSizes supplies 100px for it. Split into two columns in 400px with a 100px minimum per pane. The outer strip derives the first column's floor from the mounted 350px and needs another 100px for the second, so it rejects. The supplied measurements give both columns 100px floors. The inner pane projection already uses the supplied measurements and the outer column projection should use them too.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: column projection omits the strict measurement reader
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

<!-- done: 5 findings, files read: 8 -->
