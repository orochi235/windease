## A drop outcome can show a move the matching commit refuses
- where: src/test-utils/drop-outcome.ts:68 (withDropOutcome)
- scenario: Register and show two containers and a child of the first, then hide the child and request an ordinary insert of it into the second. The trial calls moveNode and returns an outcome with the child reparented, while commitDrop with the same request fails siteFor because the source is hidden. The outcome helper promises a release outcome and should refuse the same request.
- evidence: read
- severity: medium
- size: function
- cause: trial omits the commit-time site check
- confidence: sure

## Direct affordance dispatch validates size holds in warped coordinates
- where: src/test-utils/dispatch-strategy-affordance.ts:70 (dispatch)
- scenario: Use the direct-dispatch suite's fixture that holds a resize-locked pane at its current width of 100 px by adding a fixed size, and wrap its strategy in a Warp pass that changes that pane's displayed width. The helper compares the 100 px proposal to the warped width and throws LockedError. ContainerHost checks the unwarped width and admits the hold.
- evidence: read
- severity: medium
- size: function
- cause: placement validation uses warped layout rectangles
- confidence: sure

## Direct affordance dispatch writes placements after the strategy locks arrangement
- where: src/test-utils/dispatch-strategy-affordance.ts:62 (dispatch)
- scenario: A fixture strategy's dispatchAffordance calls store.setLock(parentId, { arrange: true }) and returns a child size proposal, using the same synchronous store access as the existing config-write fixture. The helper's initial lock check has already run, so it commits both the lock and the proposal. ContainerHost checks the parent again after the strategy returns and refuses the placement.
- evidence: read
- severity: low
- size: line
- cause: arrange permission is checked only before the strategy hook
- confidence: sure

## The packing contract accepts a sort list that discards its primary key
- where: src/test-utils/pack-contract.ts:479 (describePackContract)
- scenario: A shelf candidate uses the last recognized key for array sorts and handles scalar sorts correctly. The height-then-width fixture gives every item the same height, so sorting by width alone passes. Every other tested list has at most one recognized key, so the contract misses the incorrect order when a narrower box is taller than a wider one.
- evidence: read
- severity: low
- size: function
- cause: the sort-list fixture contains ties only
- confidence: sure

## The direct affordance helper requires a full Store for supported spy fixtures
- where: src/test-utils/dispatch-strategy-affordance.ts:16 (dispatchStrategyAffordance)
- scenario: The strip resize test passes a spy with getNode and patchPlacement. The helper explicitly supports that runtime path, but the full Store parameter rejects the fixture unless it is cast to never. As a result, TypeScript also accepts a broken version of that fixture with patchPlacement missing, which throws when the helper applies the proposal.
- evidence: read
- severity: low
- size: design
- cause: public parameter type omits the supported spy contract
- confidence: sure

## Concurrent tests can steal one another's trace capture
- where: src/test-utils/capture-trace.ts:36 (refreshCapture)
- scenario: Two Vitest concurrent tests in one file capture different categories and await work before asserting. If the store test resumes while the layout test's capture is active, its store trace is filtered out by the layout capture. The store test then falsely sees an empty capture even though its own test and capture are still running.
- evidence: read
- severity: low
- size: design
- cause: a module-global capture stack treats overlapping tests as nested scopes
- confidence: likely

## Files read

src/test-utils/capture-trace.ts
src/test-utils/dispatch-strategy-affordance.ts
src/test-utils/drop-outcome.ts
src/test-utils/fake-clock.ts
src/test-utils/pack-contract.ts
src/test-utils/record-events.ts
src/test-utils/store-state.ts

<!-- done: 6 findings, files read: 7 -->
