## A floating drop can fail after committing the tab's size or destination state
- where: src/tear.ts:189 (floatNode)
- scenario: A host listens for `node.hintsChanged` and locks the destination's accept axis when a tab receives its floated preferred size. The hint write emits synchronously, and a floating strategy can then write the tab into the destination's state before `moveNode` throws on the new lock. The tab stays docked with its changed size and the destination retains an entry for a child it never received. A failed float should leave neither change behind.
- evidence: read
- severity: medium
- fix: src/store/move/move-node.ts
- size: design
- cause: observable writes precede move validation
- confidence: sure

## Floating a tab can run the former source strategy after the source switches strategies
- where: src/tear.ts:184 (floatNode)
- scenario: While transferring a child between floating containers, a `transaction.begin` listener switches the original parent's strategy. The source record changes, so floatNode replans, but still uses the old `input.from` hook against the replacement strategy's state. A hook with incompatible state can refuse an otherwise valid transfer, or seed and write old-strategy state into the replacement container. The stale source hook should be rejected or discarded.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: replanning reuses an unchecked source strategy
- confidence: sure

## Docking can release a child against a stale source strategy or skip a newly possible release
- where: src/tear.ts:388 (prepareDock)
- scenario: A `transaction.begin` listener changes the source parent without replacing the moving child's record. For example, it removes the source parent's arrange lock so departing floating children can be cleaned up. The initial prepare skipped release under the old lock. Recheck sees the same child and reuses that plan, so the dock succeeds and leaves the child's float state behind. Swapping the source strategy in the same listener also leaves the metadata plan tied to the outgoing strategy. Recheck should account for the source parent's current record.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: cached dock plan tracks only the child and destination
- confidence: sure

## Docking can report failure after the child already moved
- where: src/tear.ts:108 (prepareRelease)
- scenario: A custom floating strategy's release hook accepts the current source state. A destination's land handler or a `node.moved` listener then clears or replaces part of that source state during docking. If the hook throws when called on the replacement, dockNode throws after the move and metadata cleanup took effect. The transaction cannot roll those changes back. A release failure should be resolved before committing the move.
- evidence: read
- severity: medium
- fix: src/store/move/move-node.ts
- size: design
- cause: fallible release hook reruns after the move
- confidence: sure

## Concurrent tests can collect one another's trace lines
- where: src/test-utils/capture-trace.ts:42 (refreshCapture)
- scenario: Two Vitest `it.concurrent` tests start captures for `store` and both await work. When the first resumes and emits its trace while the second capture is still active, only the second capture receives the line. Each capture should collect the trace for its own test, or the helper should reject overlapping captures from different tests.
- evidence: read
- severity: medium
- fix: src/trace.ts
- size: design
- cause: one global capture stack for overlapping tests
- confidence: sure

## A float can use a stale page count after a sibling changes placement
- where: src/tear.ts:180 (floatNode)
- scenario: A headless assigned `pageStrategy(desktopStrategy())` has selected page 2 and one existing child assigned there. A `transaction.begin` listener reassigns that child to page 0 with `patchPlacement`. The source tab, its parent and the destination records can all retain their identities, so floatNode reuses a patch assigning the tab to page 2. The float recreates that page even though the hook would clamp to page 0 using the current children.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: float plan cache omits sibling records
- confidence: sure

## A headless dock leaves the old float position behind under an arrange lock
- where: src/tear.ts:86 (prepareRelease)
- scenario: Float a tab with `floatingStrategy` in a headless store, set arrange lock on its floating parent, then dock the tab into a stack. Arrange still allows the child to leave, but release is skipped and the parent's state retains `at[tabId]` indefinitely. With a ContainerHost the same departure invokes the strategy's structural cleanup with force. Headless docking should clean the old state too.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: structural cleanup is gated by the arrangement lock
- confidence: sure

## Unseeded float hooks receive different child inputs from layout
- where: src/tear.ts:34 (containerStateFor)
- scenario: A custom float strategy uses `initialState` to seed locations from a content-sized child's measured width or an empty group's collapsed extent. ContainerHost supplies those values when rendering, but floatNode seeds the same strategy from bare node projections, even when its caller supplies measured `FloatInput.items`. The hook can persist different initial locations for children that the float never moved.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/commit/tear.ts
- size: function
- cause: float state seeding bypasses the layout item projection
- confidence: sure

## Changing trace configuration during a capture changes what that capture collects
- where: src/test-utils/capture-trace.ts:49 (refreshCapture)
- scenario: A test calls `captureTrace('store')` and then exercises code that calls `configureTrace('layout')`, the documented runtime configuration API. Subsequent store lines disappear and layout lines enter the store capture until it stops. The capture's requested filter should remain in effect for its lifetime.
- evidence: read
- severity: low
- fix: src/trace.ts
- size: design
- cause: capture uses the mutable application trace filter
- confidence: sure

## Packing equality clauses can pass when a mode changes placement order
- where: src/test-utils/pack-contract.ts:247 (describePackContract)
- scenario: A packer emits the same rectangles for a roomy bin in default and bounded mode, but its bounded branch returns the placement map in packing order while the default returns input order. Vitest's Map equality ignores iteration order, so the equivalence assertion passes. The separate bounded order test uses a different, tight bin and would miss a regression limited to the all-fit path. The explicit scroll comparison has the same gap.
- evidence: read
- severity: low
- fix: —
- size: line
- cause: equivalence clauses bypass the order-aware assertion
- confidence: sure

## Files read

src/tear.ts
src/test-utils/capture-trace.ts
src/test-utils/fake-clock.ts
src/test-utils/pack-contract.ts

<!-- done: 10 findings, files read: 4 -->
