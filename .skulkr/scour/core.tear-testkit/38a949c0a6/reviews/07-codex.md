## A source-state change can make release throw after the node has moved
- where: src/tear.ts:109 (prepareRelease)
- scenario: A custom float hook validates its state and throws on incompatible state, as in the existing release-error test. Let its first release succeed, then have a node.moved observer publish a different, incompatible source state. Dock or transfer invokes release again on that state after the move and metadata writes. The call throws with those writes still committed, defeating the preflight.
- evidence: read
- severity: medium
- size: design
- cause: second fallible hook invocation after the move
- confidence: sure

## An arrange lock on the source leaves departed floats in saved state
- where: src/tear.ts:89 (prepareRelease)
- scenario: Float a tab into floating-strip, set arrange on that container, then dock into a stack with from supplied. The move and placement cleanup succeed, while the old floating state still contains the departed tab's position. Repeating with new tabs retains their entries as well. Successful departure should release the position or refuse the operation before moving if the lock prevents cleanup.
- evidence: read
- severity: medium
- size: function
- cause: source cleanup skipped under arrange lock
- confidence: sure

## The float hook sees a state seed built from a different item list than the one supplied by the caller
- where: src/tear.ts:189 (floatPlacementFor)
- scenario: Float into a container with no persisted state and supply FloatInput.items with measured incumbents. A custom strategy whose initialState uses those measurements to reserve space receives plain store items for the seed. Its place hook then gets the measured items alongside a seed computed without their measurements and can place the newcomer over a reserved area.
- evidence: read
- severity: low
- size: function
- cause: explicit layout items omitted from state seeding
- confidence: sure

## A caller's placement field named sizeRecord can abort a float or dock
- where: src/tear.ts:212 (floatPlacementFor)
- where: src/tear.ts:318 (sameSize)
- scenario: A panel has preferredSize and stores its own JSON-safe sizeRecord such as { unit: 'px' } in its free-form placement. Floating it reads that field as a tear record and sameSize dereferences its missing wrote field. Docking from a float-capable strategy can do the same or erase the caller's placement field. A caller-owned value should be preserved or rejected at the placement boundary if the library reserves that key.
- evidence: read
- severity: medium
- size: design
- cause: unchecked use of a key in the public placement bag
- confidence: sure

## Concurrent tests collect each other's traces
- where: src/test-utils/capture-trace.ts:34 (captureLog)
- where: src/test-utils/capture-trace.ts:47 (refreshCapture)
- scenario: Two Vitest concurrent async cases each start a capture. The first resumes while the second is waiting. Its traces are sent to the second collector when the categories overlap, or suppressed when the second configured a different category. Each test should see its own emissions.
- evidence: read
- severity: low
- size: design
- cause: module-global filter and latest-capture routing
- confidence: sure

## A move lock added at transaction begin leaves an unfloated tab with float metadata
- where: src/tear.ts:164 (floatNode)
- scenario: A synchronous transaction.begin observer sets lock.move on the tab, a pattern exercised for structural operations in src/store.structural-observers.test.ts. The float preflight has already passed. The callback writes the tab's hints and placement and the destination's state before moveNode rechecks the lock and throws. The tab stays in its stack with float metadata, and the destination may retain a position for a child it never received.
- evidence: read
- severity: medium
- size: design
- cause: fallible move checks run after metadata writes
- confidence: sure

## Float can write metadata from a structural observer before its move is rejected
- where: src/tear.ts:164 (floatNode)
- scenario: A synchronous node.moved listener calls floatNode on another tab. The store prohibits reentrant structural moves during that listener, but the float has already written hints, placement and any destination state by the time moveNode raises structural-reentrancy. A rejected nested operation should leave both nodes and the destination state intact.
- evidence: read
- severity: medium
- fix: src/store/store.ts
- size: design
- cause: structural guard entered after float metadata writes
- confidence: sure

## An explicit tear size silently discards a custom float hook's size placement
- where: src/tear.ts:228 (floatPlacementFor)
- scenario: A custom float strategy declares size among its keys and returns placement.size from place, as in src/tear.test.ts. A tab with a configured tearSize supplies FloatInput.size, and the final patch overwrites the hook's size with undefined. A strategy that positions and sizes from its own placement then loses the very value its hook supplied. The hook and input types allow this combination without specifying who owns size.
- evidence: read
- severity: low
- fix: src/layout-types.ts
- size: design
- cause: generic tear sizing overwrites a strategy-owned key
- confidence: sure

## Fixed-size packing checks reject the fractional edge drift that packing permits
- where: src/test-utils/pack-contract.ts:28 (apart)
- where: src/test-utils/pack-contract.ts:92 (describePackContract)
- scenario: The contract already exercises a row of six tiles sized 100/6 pixels. As its own comment notes, adding their widths produces 100.00000000000001, which the packer's tolerance accepts as a fit. A correct layout with the same kind of fractional edge in the width or separation fixtures would fail the strict width or gap checks. The helper should use the packing tolerance consistently.
- evidence: read
- severity: low
- size: function
- cause: exact comparisons for geometry with a pixel tolerance
- confidence: sure

## Repeated-layout assertions miss changes in placement iteration order
- where: src/test-utils/pack-contract.ts:133 (describePackContract)
- scenario: A packer returns the same ID-to-rect pairs on both runs but rebuilds the placement map in a different insertion order on the second run. Vitest's Map equality compares entries by key, so all three repeated-layout checks pass even though callers enumerating placements see a different order and the packing contract requires input order.
- evidence: read
- severity: low
- size: function
- cause: unordered Map equality for an order-sensitive result
- confidence: sure

## The sort-none contract checks only the first item's position
- where: src/test-utils/pack-contract.ts:183 (describePackContract)
- scenario: A packer always lays down the first input item, then reverses the remaining queue in both default and explicit sort none. For short, tall, mid, short still lands at the origin and the two runs agree, so the order test passes with mid packed ahead of tall. Comparing the geometry of the full fixture would catch the regression.
- evidence: read
- severity: low
- size: function
- cause: first-item check and comparison against the same faulty path
- confidence: sure

## The stable-sort assertion uses the unchecked default layout as its oracle
- where: src/test-utils/pack-contract.ts:352 (describePackContract)
- scenario: A packer reverses the equal-size squares after leaving the first item in place in both default mode and each explicit sort. The equal-key case passes because both layouts are wrong the same way, and the separate default-order case checks only the first item. Expected positions for several tied IDs should be based on input order.
- evidence: read
- severity: low
- size: function
- cause: differential comparison without an independent order check
- confidence: sure

## An ordered packer cannot opt into the bounded-placement contract independently
- where: src/test-utils/pack-contract.ts:190 (describePackContract)
- scenario: justifiedStrategy supports overflowMode unplaced and keeps stream order. Its existing call supplies rearranges false, which skips even the bounded clauses that apply to ordered packers, such as staying inside the bin and preserving the placed/unplaced partition. Setting rearranges true runs unrelated rotation, sorting and skip-ahead requirements that justified intentionally does not meet.
- evidence: read
- severity: low
- fix: src/layout/justified.test.ts
- size: design
- cause: independent packing capabilities share one test switch
- confidence: sure

## Files read

src/tear.ts
src/test-utils/capture-trace.ts
src/test-utils/fake-clock.ts
src/test-utils/pack-contract.ts

<!-- done: 13 findings, files read: 4 -->
