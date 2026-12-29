## Refused fixture drops still run landing hooks
- where: src/test-utils/drop-outcome.ts:35 (checksAt)
- scenario: Hide the destination in an ordinary cross-container insertion fixture and attach a destination ContainerHost whose strategy has a `land` hook that records its calls. The helper finds no valid drop site but supplies a check that rejects only after `applyDrop` runs the move and calls the hook. Rollback restores the store but cannot erase the recorded call. A controller release refuses the missing site before running the move or hook. Both `commitDrop` and `withDropOutcome` take the late-refusal path.
- evidence: read
- severity: medium
- size: function
- cause: preflight refusal deferred to post-write admission
- confidence: sure

## A direct affordance can use different state for geometry and dispatch
- where: src/test-utils/dispatch-strategy-affordance.ts:48 (dispatch)
- scenario: Use a stateful strategy wrapped in `warp` with a real fixture store, omit the optional context state, and put a non-default state on the container. This helper lays out the initial state for its locked-pane hold check, then passes the omitted state to the hook. The wrapper's forwarding code in `src/layout/forward.ts` reads the stored state for that hook. A hold of the pane's actual size can be refused because the helper compares it with the initial size. `ContainerHost` resolves one state for both calls.
- evidence: read
- severity: medium
- size: function
- cause: layout-only state resolution
- confidence: sure

## Copying dictionary-valued config gives it inherited keys
- where: src/test-utils/copy-plain.ts:13 (copyPlain)
- scenario: Use a nested null-prototype options object like the accepted fixture in `src/layout/config-check.test.ts` and inspect it in a recorded `container.configChanged` payload or captured store node. A missing dictionary key such as `constructor` reads as undefined on the live value but resolves to `Object` in the captured value. The snapshot should preserve the dictionary's lookup behavior.
- evidence: read
- severity: low
- size: line
- cause: spreading a null-prototype dictionary into a standard object
- confidence: sure

## Recorded previous placements can change after an event
- where: src/test-utils/record-events.ts:34 (recordEvents)
- scenario: Record `node.placementChanged` for a pane whose previous placement contains a caller-owned nested size object. Update the placement, then reuse that original size object by editing its width. The payload was copied, but `placementBefore(rec.of('node.placementChanged')[0])` still exposes the edited width through the shared context. The previous placement in the recording should describe the size at emission.
- evidence: read
- severity: low
- fix: src/store/events.ts
- size: function
- cause: copied payload shares original event context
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

<!-- done: 4 findings, files read: 9 -->
