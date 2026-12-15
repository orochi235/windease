## A sized float can fail after changing the tab's preferred size
- where: src/tear.ts:189 (floatNode)
- scenario: A host listens to node.hintsChanged and locks the destination against accepting when the tab's new preferred size exceeds its limit. A sized float writes that hint and emits the event synchronously. moveNode then throws on the new lock, leaving the tab in its old parent with the float size and, for floatingStrategy, an orphan position in the destination. A refused float should leave its own metadata unapplied.
- evidence: read
- severity: medium
- fix: src/store/move/move-node.ts
- size: design
- cause: metadata notifications precede the guarded move
- confidence: sure

## A release hook can throw after the child has already moved
- where: src/tear.ts:108 (prepareRelease)
- scenario: A source strategy's pure release accepts the original state and rejects a state with an incompatible schema. A synchronous node.moved listener replaces the source state with that schema during a dock. The preflight release succeeds, but cleanup invokes the hook again on the replacement and throws after the parent links and dock metadata have changed. The caller receives a failure for a move already committed, with source cleanup incomplete.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: fallible release replay after mutation
- confidence: sure

## Dock release can miss a position installed at transaction start
- where: src/tear.ts:92 (prepareRelease)
- scenario: On a headless store with no ContainerHost, dock a child of floatingStrategy whose persisted state contains positions for siblings only. A transaction.begin listener persists a newly computed position for the departing child on the source container. That write leaves the child's record unchanged, so prepareDock reuses the plan, whose release was discarded because the child had no position when first checked. The child moves away and its position stays behind in the source state.
- evidence: read
- severity: low
- fix:
- size: function
- cause: discarded no-op release and unchecked source state
- confidence: sure

## A dock can run the outgoing strategy's release against its replacement's state
- where: src/tear.ts:377 (prepareDock.recheck)
- scenario: A transaction.begin listener switches the floating parent to strip and installs strip state before a dock proceeds. The child still has the same lifecycle and parent, so recheck accepts the old floatingStrategy supplied in from. If the child record is unchanged, the old release plan skips cleanup for the replaced strategy, yet the cached dock patch still runs. If the listener also updates the child's hints, recheck rebuilds the plan and floatingStrategy.release receives the strip state, whose missing at map makes it throw. Recheck should handle the change in source strategy consistently before moving.
- evidence: read
- severity: low
- fix:
- size: function
- cause: recheck tracks parent ID and child identity but ignores source strategy
- confidence: sure

## Float hooks seed state from different layout inputs than the host
- where: src/tear.ts:212 (floatPlacementFor)
- scenario: A host lays out an uninitialized custom float strategy whose initialState uses the measured natural widths of content-sized children to make a column map. The host passes those widths in its layout items. The caller supplies the same measured siblings via FloatInput.items when floating a tab, but floatPlacementFor seeds state before reading those items, using nodeToLayoutItem without measurements. The float hook receives the measured items alongside a state seeded from different widths and can persist the wrong column map.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: supplied layout items bypassed during state seeding
- confidence: sure

## Concurrent tests can capture each other's traces
- where: src/test-utils/capture-trace.ts:42 (refreshCapture)
- scenario: Two Vitest it.concurrent cases start captures for store traces and await their respective operations. If the first operation emits while the second capture is active, its trace goes into the second case's lines and is absent from the first. With different categories the first trace can be filtered out entirely. Each capture should observe its own test's emissions.
- evidence: read
- severity: medium
- fix: src/trace.ts
- size: design
- cause: shared sink and filter across concurrent tests
- confidence: sure

## A reused placement map can make the height-independence check compare a layout with itself
- where: src/test-utils/pack-contract.ts:188 (describePackContract)
- scenario: A packer reuses a scratch Map for placements and accidentally uses container.h to choose rows in scroll mode. The tall layout produces valid placements, then the short layout replaces the entries of the same Map. The tall overflow check has already run, and the placement equality assertion now compares the short map to itself. The test can pass despite the height changing every row.
- evidence: read
- severity: low
- fix:
- size: line
- cause: expected placements retained by reference across calls
- confidence: sure

## Docking from an arrange-locked container leaves float positions in a headless store
- where: src/tear.ts:86 (prepareRelease)
- scenario: Float a tab into floatingStrategy from host code, lock the floating parent with arrange, then dock the tab back into its stack with from set. The move is allowed and clears the child's floating placement, but prepareRelease skips its saved corner. A ContainerHost would force the equivalent structural departure cleanup. Headless use retains the departed tab's position in persisted state and can accumulate positions as different tabs leave.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: structural departure cleanup treated as rearrangement
- confidence: sure

## Files read

src/tear.ts
src/test-utils/capture-trace.ts
src/test-utils/fake-clock.ts
src/test-utils/pack-contract.ts

<!-- done: 8 findings, files read: 4 -->
