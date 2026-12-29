## A drop rejected by preflight still runs the move and its hooks
- where: src/test-utils/drop-outcome.ts:37 (checksAt)
- scenario: Hide the source in the existing drop-outcome fixture, with a destination host whose land hook records arrivals. siteFor refuses the hidden source, but the fallback only fails admits, which applyDrop asks after writing the move and calling land. Truth rolls back, so the existing state assertion can pass even though the hook ran. A release would refuse the drop before invoking the hook. If the invalid move itself throws, the helper can also surface that write error instead of its refusal.
- evidence: read
- severity: medium
- fix: src/test-utils/drop-outcome.test.ts
- size: line
- cause: preflight failure treated as a post-write admission failure
- confidence: sure

## Direct dispatch lays out with initialized state but sends the hook undefined
- where: src/test-utils/dispatch-strategy-affordance.ts:54 (dispatch)
- scenario: Drive a wrapper with an inner strategy whose initialState returns a seed, as in src/layout/wrapper-forwarding.test.ts, and omit context.state on the first dispatch. The helper uses the seed to compute rendered geometry but gives the hook the raw context, so the hook receives undefined. A host passes the initialized state to both calls. A hook reading the initialized fields can fail or propose patches for a different state from the layout.
- evidence: read
- severity: low
- fix: src/test-utils/dispatch-strategy-affordance.test.ts
- size: function
- cause: normalized state used only for layout
- confidence: sure

## Recorded events retain mutable historical placements by reference
- where: src/test-utils/record-events.ts:34 (recordEvents)
- scenario: In the existing recording test that sets a pane's size to a shared { w: 100 }, replaces it with { w: 50 }, then mutates the first object to w: 200, the second event's payload still correctly has changes.size.from.w equal to 100. Reading that same event through placementBefore gives 200 because carryEventContext attaches the original context bag to the copy. Both ways of reading the recorded old size should give 100.
- evidence: read
- severity: low
- fix: src/store/events.ts, src/test-utils/record-events.test.ts
- size: function
- cause: payload copied but sidecar context shared
- confidence: sure

## Copying null-prototype option bags adds inherited keys
- where: src/test-utils/copy-plain.ts:13 (copyPlain)
- scenario: The nested option fixture in src/layout/config-check.test.ts uses a null-prototype object with cols: 2. Capture such an inner config through captureStoreState or a config change through recordEvents. Its copy unexpectedly answers true for 'constructor' in inner and returns the Object constructor for inner.constructor, whereas the live config answers false and undefined. The copied bag should retain its original lookup behavior.
- evidence: read
- severity: low
- fix: src/test-utils/store-state.test.ts
- size: line
- cause: object spread replaces the prototype
- confidence: sure

## Store snapshots equate grouped and independent pending publications
- where: src/test-utils/store-state.ts:71 (captureStoreState)
- scenario: With a FakeClock, a shared notify window and stagger batch 1, flush initial registration and change metadata on two visible siblings. Take a snapshot and join their pending entries with Publisher.joinStructuralChanges, the same routine used on structural commits. Their individual pending values and scheduled time are unchanged because their gates already match, so the snapshot is identical. At the deadline the joined siblings publish in one wave, while independent siblings publish in separate waves. This comparison misses lost structural publication links in rollback checks.
- evidence: read
- severity: low
- fix: src/throttle/publisher/Publisher.ts, src/test-utils/store-state.test.ts
- size: function
- cause: pending snapshots omit structural group membership
- confidence: sure

## Bounded packing tests derive the required gap from the code under test
- where: src/test-utils/pack-contract.ts:143 (describePackContract)
- scenario: The ordinary bounded fixture requests gap 6. If the shared packGap reader starts returning zero for that setting, the bounded layouts can put boxes edge to edge and the helper validates them against zero. The roomy bounded comparison uses gap 6 on both sides, and the independent separation checks use gaps 0 and 8. A bounded fixture requesting six pixels should check that distance directly.
- evidence: read
- severity: low
- fix: src/test-utils/pack-contract.ts
- size: line
- cause: shared option parser in the test oracle
- confidence: sure

## Files read
src/test-utils/capture-trace.ts
src/test-utils/copy-plain.ts
src/test-utils/dispatch-strategy-affordance.ts
src/test-utils/drop-outcome.ts
src/test-utils/fake-clock.ts
src/test-utils/pack-contract.ts
src/test-utils/record-events.ts
src/test-utils/store-state.ts
src/test-utils/strip-rows.ts

<!-- done: 6 findings, files read: 9 -->
