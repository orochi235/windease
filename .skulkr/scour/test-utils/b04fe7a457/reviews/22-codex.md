## A refused fixture drop can run landing hooks or throw an unrelated store error
- where: src/test-utils/drop-outcome.ts:37 (checksAt)
- scenario: Use the fixture drop helpers to move a shown pane into a hidden container with a registered landing hook. siteFor refuses the hidden destination, but checksAt supplies only an after-write verdict. applyDrop still attempts the move and calls the hook before it rolls back. A hook that records its calls in a spy leaves a call behind, and any store error before the verdict can replace the refusal. The drag path refuses before applying the plan.
- evidence: read
- severity: medium
- fix: src/test-utils/drop-outcome.ts
- size: line
- cause: preflight refusal deferred to post-write admission
- confidence: sure

## Copies turn supported null-prototype records into ordinary objects
- where: src/test-utils/copy-plain.ts:13 (copyPlain)
- scenario: Put the null-prototype inner options used in src/layout/config-check.test.ts into a container config and capture the store. The copied inner bag now inherits Object.prototype, so reading its previously absent constructor returns Object. A comparison intended to detect a rollback that changed the bag's prototype sees the same ordinary bag before and after.
- evidence: read
- severity: low
- fix: src/test-utils/copy-plain.ts
- size: line
- cause: object spread discards the source prototype
- confidence: sure

## Recorded events still expose mutable prior placements through their context
- where: src/test-utils/record-events.ts:34 (recordEvents)
- scenario: Set a pane's placement to a caller-owned size object, record node.placementChanged, replace its size, and then update the old size object. The recorded event's placementBefore value reports the updated width rather than the width at emission. The recorder copies the payload but carries over the original prior-placement bag. The size-object reuse is exercised in src/test-utils/store-state.test.ts and the recorded context accessor in src/test-utils/record-events.test.ts.
- evidence: read
- severity: low
- fix: src/test-utils/record-events.ts, src/store/events.ts
- size: function
- cause: event context is transferred by reference
- confidence: sure

## Direct dispatch computes initial state for layout but omits it from the hook
- where: src/test-utils/dispatch-strategy-affordance.ts:54 (dispatch)
- scenario: Extend the real-store fixture in src/test-utils/dispatch-strategy-affordance.test.ts with a stateful strategy whose initialState returns a default width and whose hook uses that width to compute a resize. Omitting context.state draws the initialized geometry, but the hook sees undefined and can skip the proposal or throw on a state read. ContainerHost passes the same resolved state to layout and the hook on first dispatch.
- evidence: read
- severity: low
- fix: src/test-utils/dispatch-strategy-affordance.ts
- size: function
- cause: initialized state only used for the layout call
- confidence: sure

## Bounded packing measures spacing with the production gap resolver
- where: src/test-utils/pack-contract.ts:143 (describePackContract)
- scenario: With the bounded rotation fixtures and gap 8, a regression in packGap that resolves the gap to zero only for rotated bounded layouts lets the packer place boxes edge to edge. The bounded spacing assertion resolves the same zero through packGap and passes, and the rotation comparison allows the turned layout to place more boxes. The assertion should measure against the explicit gap supplied by these fixtures.
- evidence: read
- severity: low
- fix: src/test-utils/pack-contract.ts
- size: line
- cause: the spacing oracle shares the packer's option parsing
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

<!-- done: 5 findings, files read: 9 -->
